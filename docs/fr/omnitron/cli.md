---
sidebar_position: 3
id: "fr/omnitron/cli"
slug: "/fr/docs/omnitron/cli"
title: "Référence CLI"
description: "Recherchez les commandes par tâche, vérifiez ce qu'une révision autorise et trouvez le guide opérateur correspondant."
locale: "fr"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# Référence CLI {#cli-reference}

`omnitron <command>` est le binaire unique. Les commandes de gestion utilisent Netron RPC
via `~/.omnitron/daemon.sock`. Les commandes locales de build, de configuration et de migration
s'exécutent dans le processus CLI ; les migrations applicatives peuvent s'exécuter sans qu'un
démon soit actif.

Utilisez `omnitron <group> <command> --help` pour vérifier les options disponibles dans votre installation. Cette page suit la [révision source dans l'index API](../reference/api-index.mdx). Certaines commandes nécessitent un contrôleur plus récent que celui inclus dans un paquet publié.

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
| Le nœud entier s'est-il mis à jour ? | Comparez le paquet et le commit Git dans chaque ligne backend, propriétaire et gardien. Un transfert de backend peut laisser les autres rôles sur une version précédente. |
| L'observation est-elle récente ? | Vérifiez **Owner RPC**, l'âge de l'observation et l'époque du propriétaire avant d'interpréter l'état des processus. |
| Pourquoi une application en cours d'exécution n'a-t-elle pas de PID ? | Un groupe peut comporter plusieurs processus. Agrandissez votre terminal et lisez les lignes de processus indentées pour connaître leurs noms, leurs états et leurs PID. Un tiret signifie qu'aucun PID n'a été fourni pour cette ligne. |
| L'application est-elle prête à servir des requêtes ? | Utilisez `omnitron stack status <project> <stack>` pour confirmer l'état de santé et la release. Un processus en ligne peut encore être en attente d'une dépendance. |

Les pairs plus anciens peuvent omettre une version ou des processus enfants. Considérez `not reported` comme une preuve manquante. Pour l'automatisation, demandez `omnitron --json remote status edge` et inspectez les rôles et générations d'applications retournés.

## Inspecter une stack {#inspect-one-stack}

Choisissez une question et saisissez les noms issus de `omnitron stack list`. Cet
assistant ne formate que des commandes en lecture seule. Les noms restent dans votre navigateur.
Exécutez vous-même la commande obtenue sur le contrôleur cible.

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

| Option / Env                              | Effet                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON lisible par machine ; supprime les indicateurs de progression et le style |
| `--version`                               | Affiche la version de la CLI                                                   |
| `--help`                                  | Aide par commande                                                              |

Les commandes qui prennent en charge `--json` retournent un seul résultat `{ "ok": true, "data": ... }`
sur stdout ; les erreurs utilisent `{ "ok": false, "error": ... }` sur stderr. La sortie machine
est un contrat d'action explicite. Les commandes non prises en charge rejettent l'option **avant
de charger ou d'exécuter leur action**, avec le code de sortie `2`, le code
`JSON_OUTPUT_UNSUPPORTED` et `outcome: "not-started"` ; elles n'exécutent pas l'opération
pour ensuite se plaindre de sa sortie. Cela s'applique également à
`OMNITRON_OUTPUT=json`, aux commandes imbriquées et aux alias.

Une commande JSON déclarée qui retourne sans résultat signale
`JSON_OUTPUT_CONTRACT_VIOLATION` et `outcome: "unknown"`. Son opération a peut-être
abouti : inspectez l'état avant de réessayer. Les commandes finies valident leur sortie
et vident stdout et stderr avant de quitter, afin que les exports de journaux volumineux restent complets
lorsqu'ils sont redirigés vers un autre processus. Vérifiez à la fois le résultat JSON et le code de sortie.

## Index des commandes {#command-index}

| Groupe | Commandes |
| ------ | --------- |
| **Cycle de vie du démon** | `up`, `down`, `ping`, `kill` |
| **Installation et remplacement du backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Mises à jour locales du runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervision OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Builds et releases du contrôleur** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admission des releases** | `stack check-release <project> <stack> <id>` |
| **SDK de développement** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projet** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologie** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Cycle de vie et surveillance des applications** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informations et système** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Supervision** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Mise à l'échelle** | `scale` |
| **Diagnostics et stockage** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schéma de base de données** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Distant** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flotte** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [livraison système Linux](./cluster.md#linux-system-delivery), [préparation de la passerelle](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Déploiement** | `deploy [project]`, `deploy build` |
| **Infrastructure et ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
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
de dépendances d'amorçage dans SQLite privé sans démarrer les applications. Cette commande
nécessite les droits d'administrateur, utilise des processus lecteurs distincts et bornés,
et retourne les échecs par application tout en conservant les dernières métadonnées réussies.
Les lectures de graphe restent accessibles aux lecteurs (rôle viewer). Relancez le rafraîchissement
après la reconstruction d'une application ou d'une dépendance ; inspectez les horodatages de source/capture
et les avertissements de couverture avec `project topology` ou `topology show`.

Utilisez `omnitron topology refresh <project> <stack> --release <id>` pour lire les
déclarations d'un candidat préparé pour une stack locale gérée de manière indépendante.
L'administrateur peut les capturer pendant que la release précédente est en cours d'exécution. Consultez la section
[préparation des releases locales](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compare la politique
`capacity` déclarée de la stack aux réplicas configurés, prêts et planifiés, et
prépare éventuellement les ajouts éligibles dans le brouillon de topologie.

`omnitron topology show <project> <stack>` lit le placement configuré, souhaité et observé.
`export` écrit un JSON portable ; `draft <project> <stack> <file>` enregistre un brouillon
protégé par révision ; `plan` le valide ; `apply <project> <stack> <plan-id>` accepte
cette cible. L'acceptation ne modifie pas la configuration exécutable et n'exécute pas de
migration. Consultez [révision de la topologie, permissions et limites](./topology.md).

## Migrations de base de données {#database-migrations}

`omnitron migrate [status|verify|up|down]` utilise `omnitron.migrations.ts` par
défaut. `--config` sélectionne une configuration ; `--daemon` sélectionne explicitement la
base de données du démon. `up --dry-run` prévisualise, `up --to NAME` sélectionne un préfixe et
`down --steps N` annule un suffixe. `verify` quitte avec le code 2 lorsque l'intégrité est
inconnue ou discordante. Les commandes directes `up` et `down` nécessitent une installation autonome. Pour une modification de schéma d'un contrôleur en cluster, utilisez le workflow de schéma backend révisé. Consultez [configuration et reprise des migrations](./migrations.md).

## Remplacement du backend {#backend-replacement}

`backend status --json` indique si le démon en cours d'exécution prend en charge l'exécution résidente. `backend upgrade <sealed-dist> [--from-check <file>] --check` valide un candidat et un artefact de retour arrière. Sans `--check`, la commande ne remplace qu'un backend en mode résident.
`backend abort <checkpoint>` annule la préparation avant le retrait ;
`backend recover <checkpoint>` refuse de préempter un backend actif sans lien ; elle peut réconcilier un successeur vérifié lorsque la publication de la sélection de démarrage a été interrompue.
Passez `--check` (`omnitron --json backend recover <checkpoint> --check`) pour effectuer une inspection en lecture seule d'une activation interrompue tant que l'API publique du backend est indisponible ; `--check` n'accorde jamais le contrôle, n'écrit aucun reçu et ne démarre pas de backend.
L'exécution d'une récupération examinée (`--review <sha256>`) exige un mode explicite :
`--certified-source` (sans point de contrôle ; pour une installation utilisateur macOS gérée dont la source préparée restaurée a publié un certificat prêt puis s'est arrêtée sous un blocage `unconfirmed`), `--current-state` (sans point de contrôle), ou
`--certified-candidate` (qui requiert à la fois un `<checkpoint>` positionnel et soit `--check`, soit `--review <sha256>`). Passer `--review` avec un simple `<checkpoint>` positionnel sans `--certified-candidate` est rejeté afin qu'une inspection ne puisse pas déclencher accidentellement une récupération.

`omnitron backend install <sealed-runtime>` copie une version vérifiée dans le stockage permanent sans l'activer. `omnitron backend installation [--recovery] --json` rapporte sa sélection de démarrage, toute activation inachevée et (avec `--recovery`) les enregistrements de récupération. `omnitron backend select <sha256>` ne sélectionne une version installée que lorsque le backend et le propriétaire d'exécution sont arrêtés. Les installations en cours d'exécution utilisent `backend upgrade` ; cette commande valide la sélection après l'état prêt et conserve le retour arrière. Le lanceur stable est `$OMNITRON_HOME/runtime/bin/omnitron`.

Le lanceur suit la CLI sélectionnée tout en conservant le programme d'amorçage de gestion distinct pour la récupération. Si une mise à jour précédente a laissé le lanceur sur une version antérieure, exécutez `omnitron backend launcher --json` avec la CLI actuelle. Cela vérifie le runtime installé sélectionné et actualise atomiquement le lanceur sous le verrou d'installation. Cela ne sélectionne pas un autre backend, ne redémarre ni les services ni les applications, et refuse toute activation inachevée. Les appels de routine d'aide et de version lisent la sélection privée sans répéter l'admission complète de l'artefact backend ; les démarrages et transitions du backend continuent de vérifier l'intégralité du runtime scellé.

Avant de planifier un redémarrage du propriétaire, installez le candidat, puis exécutez sa CLI sur l'instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Le résultat identifie la version actuelle, la version proposée et la portée de la migration ;
son JSON signale également `directPairRestartProtocol: 1` lorsqu'un remplacement à froid direct A→C est pris en charge, ainsi que `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) pour les applications gérées par un contrôleur en service utilisateur qui nécessitent une nouvelle livraison ou une vérification de reçu avant un changement de propriétaire. Vous pouvez exécuter cette vérification pendant que les applications sont en ligne. La sélection répète les vérifications sous le verrou d'installation une fois le backend et le propriétaire arrêtés. Un worker supervisé de manière indépendante avec la coordination de cluster désactivée compare son registre complet de migrations SQLite dans les deux versions. Les contrôleurs, les workers inscrits et les installations sans rôle géré prouvé comparent les deux registres. Les migrations de worker modifiées nécessitent une transition de données distincte. La réussite d'une vérification de sélection à froid n'établit pas la compatibilité avec le propriétaire actif. Utilisez `backend upgrade --check` pour prendre cette décision.

L'examen d'un backend à chaud nécessite `backendHandoffReviewProtocol: 1` sur le contrôleur
et le gardien. `backend upgrade <sealed-dist> --check --json` signale le contrôleur examiné, le condensat de configuration et les tentatives de sauvegarde exactes. L'application ne peut annuler que ces tentatives détenues via leurs révisions de journal. Le candidat valide toujours le point de contrôle figé avant le retrait ; l'examen ne publie pas de certificat de récupération. Les issues inconnues et les nouvelles tentatives de sauvegarde bloquent la transition.
Une mise à niveau autonome obtient une nouvelle admission dans cette commande ; un `--check` séparé constitue une inspection et non une approbation persistante. Les plans de flotte et de `local-sync` conservent leur autorité examinée d'un appel à l'autre.

Pour les services indépendants pris en charge, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` enregistre un plan de transition privé. `omnitron backend guardian apply <plan> [--check]` le valide ou l'applique/le reprend tout en conservant le propriétaire d'exécution et les processus applicatifs. La version existante du backend est restaurée sous le gardien mis à jour.

`omnitron backend schema prepare <sealed-runtime>` lit la base de données maître et enregistre un plan pour des ajouts compatibles explicitement examinés. `omnitron backend schema apply <plan>` l'applique ou le reprend sous le verrou de migration partagé. Après un retour arrière, `prepare <sealed-runtime> --from-plan <applied-plan>` lie la même extension déjà appliquée à un candidat corrigé, en vérifiant les runtimes d'origine et l'historique exact de la base de données. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige ce plan exact déjà appliqué pour une mise à niveau ou un retour arrière entre ses deux versions scellées. Les ponts hérités, les définitions modifiées, les bases de données étrangères et les transitions de schéma de nœud local sont refusés.

**À partir d'Omnitron 0.4.13 :** `backend select <installed-sha256> --schema-plan <applied-plan>` admet une sélection à froid après une extension maître déjà appliquée. La commande vérifie le reçu privé publié, les versions scellées d'origine, la base de données réelle et l'historique complet des migrations. Un candidat ultérieur doit posséder exactement la même arborescence de migrations maître et nœud que la cible du plan. La commande inspecte uniquement la base de données ; elle n'applique aucune migration et n'approuve aucune nouvelle extension. La sélection effective exige toujours que le backend et le propriétaire soient arrêtés. `--check` effectue également l'examen d'infrastructure ordinaire et peut refuser tant qu'une autre opération reste non résolue.

Utilisez la CLI du candidat pour `backend upgrade --check`. Elle vérifie les contrats de cycle de vie déclarés par le propriétaire avant le drainage ou la délégation ; un propriétaire incompatible nécessite une transition planifiée du propriétaire. `backend status --json` inclut `execution.ownerCapabilities` lorsque le backend les signale.

### Récupération après un plantage du propriétaire d'exécution {#recover-after-an-execution-owner-crash}

Une sortie anormale du propriétaire peut laisser des processus applicatifs en vie. Un nouveau propriétaire ne peut pas adopter leurs descripteurs de processus natifs, et le démarrage ordinaire refuse un reçu anormal du même démarrage système. Préservez les preuves du plantage et préparez un drainage spécifique au nœud ainsi qu'un retour arrière avant d'arrêter les applications survivantes.

Sur macOS avec launchd, ou sur Linux avec les services système systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` scelle un plan de récupération privé. Fournissez chaque PID enregistré avant le plantage pour les applications, les workers et les descendants sous forme de liste séparée par des virgules, y compris les processus non-Node. Le plan lie la durée de vie des processus, le démarrage de l'hôte, les services configurés, le journal du contrôleur et le reçu anormal du propriétaire. Linux enregistre également les cgroups configurés ; macOS enregistre le domaine launchd, la session de démarrage native, les descendants observés et leurs groupes de processus conservés. La commande écrit uniquement des enregistrements privés de plan/sceau ; elle n'ouvre pas SQLite, n'arrête aucun service et n'envoie aucun signal aux applications. Les plans modifiés ou les anciens plans non scellés nécessitent une nouvelle préparation.

Après le drainage approuvé séparément, `omnitron backend owner-reconcile acknowledge <absolute-plan>` exige que les anciennes identités du propriétaire soient arrêtées, les deux services configurés stoppés, les groupes de propriété observés vides, chaque durée de vie enregistrée terminée et les sockets d'exécution absents du noyau. Des observations inconnues ou incomplètes, une configuration modifiée, un journal modifié, une session de démarrage ou un plan modifiés refusent la récupération. Seul un socket de propriétaire manifestement obsolète peut être supprimé. Le reçu anormal d'origine est archivé ; il n'est jamais modifié pour prétendre à un arrêt propre.

Sur macOS, cette preuve couvre les identités fournies, les descendants observés et les groupes de processus conservés. Les utilisateurs launchd ordinaires ne disposent pas d'un confinement équivalent aux cgroups : un processus déjà détaché et reparenté qui n'a jamais été enregistré dans cette cohorte ne peut pas être découvert de manière fiable. Incluez les descendants enregistrés indépendamment et auditez le drainage ; ne considérez pas une recherche vide par nom de processus comme une preuve. Les observations natives via `ps`, `launchctl`, `sysctl` et `lsof` doivent toutes réussir.

La barrière de démarrage macOS utilise `kern.bootsessionuuid`, partagé avec l'inspection de la durée de vie des processus. Le texte historique de `kern.boottime` peut dériver alors que le même noyau continue de tourner ; un horodatage modifié ne prouve jamais un redémarrage. Un reçu hérité sale nécessite une réconciliation explicite même lorsque son texte diffère. Un nouveau plan lie l'UUID actuel tout en préservant l'intégralité du reçu d'origine et son hachage. Les anciens plans basés sur le texte de l'heure de démarrage doivent être préparés à nouveau. Les reçus hérités véritablement propres restent éligibles au démarrage normal. Les identités d'enregistreur de journaux héritées ou malformées restent non confirmées tant que leur PID est en vie ; les diagnostics expliquent l'incertitude et la récupération ne se poursuit qu'une fois la mort native établie.

Un propriétaire de remplacement compatible consomme l'acquittement une seule fois sous un verrou noyau avant de démarrer les applications. Linux utilise `flock` ; macOS utilise son appel natif `lockf`. Node conserve le descripteur de fichier verrouillé après la sortie de l'utilitaire ; la mort du processus le libère sans supprimer de fichier verrou ni se fier à un PID obsolète. Un enregistrement de consommation durable empêche également toute relecture lorsque la publication finale de l'acquittement échoue. Ces enregistrements privés protègent contre les accès concurrents accidentels et les récupérations interrompues ; ils ne constituent pas des attestations contre un autre processus disposant du même UID de système de fichiers.

Un échec de démarrage nécessite un nouveau plan et de nouvelles preuves natives. Un runtime plus ancien dépourvu de ce contrat de récupération ne peut être restauré qu'après qu'un remplaçant a effectué un arrêt véritablement propre. Ne promettez pas un retour arrière inconditionnel vers un ancien binaire après un autre plantage du propriétaire. L'adoption automatique des processus orphelins n'est pas implémentée.

Voir [prérequis, première transition et récupération](./backend-handoff.md).

## Mises à jour du runtime local {#local-runtime-updates}

`omnitron runtime` gère la vérification des artefacts natifs. `omnitron runtime update`
gère une transition examinée de la supervision locale, de la Console et des stacks enregistrées.

| Commande | Résultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Vérifier les fichiers scellés, les liens, les bits exécutables et la compatibilité de l'hôte sans exécuter le candidat |
| `omnitron runtime update prepare <runtime>` | Installer le candidat vérifié et enregistrer l'installation actuelle, les sélections de stacks, l'infrastructure et le plan de récupération |
| `omnitron runtime update apply <digest>` | Revérifier et appliquer ce plan SHA-256 exact une seule fois |
| `omnitron runtime update status [digest]` | Lire le reçu durable hors ligne. Fournir un digest vérifie également le candidat installé. |
| `omnitron runtime update reconcile <digest>` | Accepter un candidat actif pleinement observé sans arrêter, démarrer ni rejouer une opération |
| `omnitron runtime update recover <digest>` | Libérer une admission interrompue avant l'arrêt, ou restaurer et inspecter l'installation précédente après une transition de processus |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Prévisualiser ou reprendre les applications différées après une mise à jour du runtime par rapport au digest de son plan enregistré |
| `omnitron runtime update reserve` | Préallouer le conteneur Console candidat sans arrêter les services en cours d'exécution |
| `omnitron runtime update discard` | Libérer une réservation inutilisée de conteneur Console enregistrée par cette instance |

Définissez `OMNITRON_UPDATE_PROGRESS=1` pour émettre des événements de progression délimités par des sauts de ligne sur
stderr pendant `omnitron --json runtime update`. Pour un périmètre de développement inchangé
dans un checkout Omnitron propre, `pnpm exec xec update local-auto --status`
inspecte le reçu actuel et `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
prévisualise ou applique le prochain commit qualifié via `local-sync` (en réutilisant le
runtime installé vérifié et le plan préparé correspondant issu d'un
`--dry-run` précédent lorsque rien n'a changé). Définissez `OMNITRON_DEV_BUILD_ENV` pour autoriser
des variables d'environnement de compilateur supplémentaires dans les builds locaux réutilisables.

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

Examinez le périmètre renvoyé, les conditions de disponibilité et les limitations de récupération avant
de l'appliquer. `pnpm exec xec update local-sync --review <digest>` effectue la
transition et peut redémarrer les applications listées. Inspectez
`pnpm exec xec update local-sync --status` après une réponse interrompue ; ne
répétez pas une opération incertaine. Si le candidat sert déjà l'état examiné,
utilisez `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauration utilise `pnpm exec xec update local-sync --review <digest> --rollback`.
Le répertoire de cache doit être privé pour l'utilisateur courant. Xec réutilise un runtime
vérifié pour le même commit et le même producteur Node natif ; un checkout modifié nécessite
une nouvelle préparation. Dans le checkout de développement, il découvre également le build de
release local terminé pour ce commit, cette plateforme, cette architecture et cette version de Node exacts.
Les octets sont vérifiés localement avant utilisation, sans autre build, copie d'archive ni
requête CI. Un artefact sélectionné invalide échoue à la vérification au lieu de se rabattre silencieusement
sur un autre build. La préparation n'active pas le runtime.

**À partir d'Omnitron 0.4.13 :** la préparation sur l'hôte conserve la preuve du système de fichiers
locale au processus de sa cible vérifiée. La réutilisation vérifie l'identité, les permissions,
le propriétaire et l'horodatage de modification de chaque entrée sans relire le même contenu. Un fichier,
un lien ou un manifeste modifié invalide cette preuve ; restaurer les anciens octets ne peut pas la rétablir.
Un nouveau processus ou une copie distincte effectue une vérification indépendante. Un chemin sérialisé et un
SHA-256 n'autorisent jamais à ignorer la vérification.

L'empaquetage copie jusqu'à quatre paquets indépendants simultanément. L'installation vide sur disque
jusqu'à 16 fichiers réguliers simultanément, puis les répertoires après leurs descendants. Chaque
phase attend ses E/S admises avant de renvoyer une erreur, et l'installation ne publie
qu'après la réussite de la vérification et de la durabilité. Ces limites réduisent le
travail séquentiel sans modifier la sauvegarde, l'état actif ni l'admission de retour arrière.

Dans les builds du dépôt Omnitron contenant `1ffcb13c`, `local-stage` renvoie le
reçu d'installation dès que le runtime scellé est installé. `local-sync`
renvoie le plan préparé pour examen. Un processus distinct récupère l'espace du répertoire de
build temporaire. Conservez la même variable `OMNITRON_DEV_CACHE` lors de l'inspection du nettoyage.

Exécutez `pnpm exec xec update local-cleanup --status` pour voir chaque espace de travail
enregistré, sa dernière tentative de suppression et toute erreur, ou
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
pour inspecter et retirer les runtimes installés non référencés sous
`$OMNITRON_HOME/runtime/releases/` (en protégeant les 5 versions les plus récentes, les arborescences récemment
modifiées et les références actives, de retour arrière ou Docker). Après une interruption, exécutez
`pnpm exec xec update local-cleanup` pour reprendre. Les commits locaux propres réutilisent une
arborescence `node_modules` figée et vérifiée sous `.runtime-build.lock`, et les vérifications d'espace de build
détectent automatiquement les volumes de sauvegarde d'images disque macOS (relevez le seuil de capacité
de 1/64, borné entre 1 et 8 Gio, avec `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Les sous-commandes de mise à jour Xec complémentaires incluent également `xec update revalidate`,
`xec update reattest`, `xec update deploy` (prenant en charge à la fois systemd sous Linux et
les politiques de gestionnaire utilisateur `kind: 'user'`), `xec update host-auto`,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]`
(retire une entrée de journal obsolète `pending: 'prepare'` après une installation directe
acceptée ; jamais une application incertaine), `xec update fetch <commit> ... --baseline-catalog <file>`
(sépare les téléchargements d'archives des verrous de lecteur), et `xec host-operator <commit> ... --user-pair`
(enregistre une archive de gestionnaire utilisateur vérifiée sous `$OMNITRON_HOME/user-pair-operators/<review>`).
Le worker vérifie l'identité du répertoire et le verrou de build avant la suppression. Le runtime installé et le reçu de mise à jour
restent disponibles pendant toute la durée du nettoyage.

La préparation est en lecture seule vis-à-vis du travail en cours d'exécution. Son plan nomme exactement
les tentatives de sauvegarde détenues localement que l'application de la mise à jour peut annuler. Les restaurations,
les résultats inconnus et les opérations sans propriété locale confirmée bloquent toujours
l'admission ; ils ne sont jamais traités comme une annulation réussie.

La santé de l'application préparée reste le seuil minimal d'acceptation jusqu'à la vérification
finale. Lors de `apply`, une santé dégradée est refusée avant toute admission ou modification de
processus ; le plan examiné n'est pas remplacé par une référence plus faible. Une amélioration
seule préserve le digest. D'autres changements, notamment la génération d'application, la
configuration, les rôles et l'infrastructure, nécessitent toujours les vérifications existantes.
Les prévisualisations d'infrastructure de démarrage à froid valident les générations de passerelle conservées issues du checkout du projet
et étiquettent les refus avec des codes `issue` typés
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), de sorte qu'un service pair défaillant ou non vérifié
soit signalé distinctement de la passerelle elle-même.
Cela ne rend pas une rotation de worker compatible avec un plan antérieur. Voir
[limites d'implémentation et d'activation](./backend-handoff.md#choose-the-update-mechanism).

L'instantané de redémarrage privé conserve l'intégralité de son digest d'intégrité. La comparaison de son
intention de redémarrage exclut uniquement les horodatages `loadedAt` du projet, de sorte que le rechargement de définitions identiques
n'invalide pas un plan. La configuration, l'ordre de lancement, l'environnement,
les sélections de release et les identités de propriétaire/inventaire restent liés.

L'acceptation finale observe les rôles, les applications, la santé, les surveillances de sources, les définitions de
lancement conservées, la Console et les conteneurs natifs sous un délai unique de 15 minutes.
Une observation de démarrage ou de disponibilité explicitement en attente peut se stabiliser dans ce
budget. Une intention modifiée ou une propriété étrangère provoque un refus immédiat. Une lecture perdue ou
une observation expirée enregistre `recovery-required` sans retirer automatiquement un
candidat potentiellement sain. Inspectez le reçu et réconciliez l'état de service complet,
ou demandez une récupération ; aucune des deux opérations ne répète un démarrage incertain.

Une CLI compilée avec `af43c7e3` signale le budget expiré dans `details.timeoutMs`.
Lorsqu'un sous-système a fourni une observation en attente, `details.lastObservation`
identifie son étape, sa raison et tout PID signalé. La même raison apparaît dans
`receipt.error` lorsque vous inspectez la mise à jour hors ligne. Une observation `console`
peut identifier une publication Console en attente. Une observation `applications`
peut nommer l'application en attente d'une nouvelle génération de processus.

L'application du digest examiné enregistre d'abord `draining`. Dans les builds contenant
`d52ccdde`, un plan avec `consolePublication` alloue le nouveau conteneur nginx
pendant que la Console actuelle et les applications assurent le service. Son ID natif, son port,
sa configuration et le build monté doivent correspondre au plan. Le reçu enregistre le début
et la fin de l'allocation dans `consoleAllocation.target`. Une fois que l'ancienne
Console libère son adresse, le contrôleur démarre ce même conteneur et lit
son marqueur de build via HTTP. Une réponse Docker perdue est réconciliée par rapport à l'ID enregistré.

Sur une instance macOS exécutant `d52ccdde`, launchd peut terminer l'arrêt du service
alors que son conteneur nginx d'origine possède toujours le nom et le port de la Console. Dans
ce cas, la mise à jour signale `The canonical Console belongs to another
allocation` et suspend le démarrage des applications. La même erreur peut bloquer la récupération
sur ce build. Inspectez l'ID d'origine dans `plan.consolePublication.containerId`,
le reçu d'allocation et le build servi via HTTP avant de planifier une
récupération assistée par l'opérateur. Conservez le conteneur existant et sa configuration
jusqu'à ce que l'identité de service soit établie.

Le coordinateur compilé avec `d1068168` vérifie quel conteneur détient le
nom public après l'arrêt supervisé. Il libère le prédécesseur examiné
par son identifiant Docker complet avant de démarrer le contrôleur sélectionné. Si Docker perd
la réponse, la récupération observe cet identifiant à l'aide du même reçu de retrait. Un
autre conteneur portant le nom public bloque l'opération. Une nouvelle vérification d'une allocation prête
conserve l'heure à laquelle elle est devenue prête pour la première fois.

Lors de l'admission, le contrôleur met en pause les nouvelles sauvegardes et peut annuler les tentatives
inachevées listées dans le plan. Une tentative déjà terminée est observée sans
être rejouée. Le contrôleur
exige ensuite un certificat de récupération récent et une intention de redémarrage inchangée
avant d'arrêter tout processus. Une nouvelle tentative de sauvegarde ou une révision active modifiée
nécessite un nouvel examen. Le contrôleur en service annonce
`runtimeRestartAdmissionProtocol: 1` pour ce contrat d'admission.

La pause survit au remplacement du backend : le nouveau contrôleur lit le même reçu
de mise à jour natif avant de restaurer les planifications et d'admettre les effets de sauvegarde. Les
planifications enregistrées reprennent une fois que `accepted`, `rolled-back` ou `aborted` est persisté, même
si la réponse CLI a été perdue. Pendant le maintien, un seul observateur ciblé revérifie le
reçu après une seconde. Il ne supprime jamais les revendications de sauvegarde inconnues ni ne réécrit les
planifications de l'opérateur. `omnitron backup schedules` signale la pause ; son champ JSON
`admission` inclut le condensat/la phase de mise à jour ou une raison `unconfirmed` si
la preuve est manquante ou invalide.

Si l'admission échoue avant l'arrêt, la mise à jour lève sa propre pause et enregistre
`aborted` ; les applications continuent sans redémarrage de retour arrière. Un accusé de libération
perdu laisse `draining` dans le reçu. La récupération de cette phase libère
uniquement l'admission du même plan, sans arrêter ni restaurer les applications.
`omnitron backend status` continue de signaler toute activité et tout élément bloquant la récupération.

Le backend de retour arrière doit également prendre en charge le démarrage examiné des piles, sauf si chaque pile
dispose déjà de l'examen exact enregistré de préservation de l'infrastructure. L'installation d'un nouveau
candidat n'ajoute pas cette capacité au runtime précédent. Pour une installation
plus ancienne, vérifiez d'abord une transition limitée au backend avec
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Une fois cette transition examinée et activée, préparez à nouveau `local-sync`.
L'étape limitée au backend préserve le propriétaire et les applications ; le plan local
suivant couvre leur redémarrage et conserve le backend mis à niveau pour le retour arrière du propriétaire.
Consultez [passage de relais du backend](./backend-handoff.md) pour son périmètre et son contrat de récupération.

Les vérificateurs programmatiques importent `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` depuis `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` renvoie une vérification `assertUnchanged()` pour un instantané
vérifié du système de fichiers (`RuntimeArtifact`). Un instantané modifié invalide la
preuve ; il ne constitue pas une autorisation durable d'exécuter ou d'activer.

## Tracer un déploiement {#trace-a-deployment}

Ouvrez **Projets → Déploiements** et sélectionnez la pile cible. Faites correspondre l'identifiant de version et le destinataire à l'opération que vous suivez. Un transfert terminé confirme uniquement la livraison. Vérifiez le lancement et l'état de santé de chaque génération avant de fermer la fenêtre.

| Étape | Commande et preuve |
| --- | --- |
| Compilation | `omnitron release plan-build <project> <stack>` écrit une définition Pipeline pour l'émetteur choisi ainsi que les commits épinglés du projet et du framework. Examinez son fichier de sortie avant de l'enregistrer. |
| Inspection | `omnitron pipeline show <id>` lit une définition enregistrée, y compris les valeurs d'environnement. Gardez la sortie confidentielle. Utilisez `omnitron pipeline status <runId>` pour une exécution. |
| Vérification de la copie de récupération | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` vérifie la copie arrêtée de PostgreSQL et de MinIO sur les nœuds enregistrés. |
| Répétition d'une migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilise l'exécution de vérification physique. Ensuite, `omnitron stack rehearse-migrations <project> <stack> <release>` exécute le registre d'applications examiné sur cette copie privée. |
| Test d'un retour après écritures | `omnitron stack plan-recovery <project> <stack> <release>` produit une définition liée à la version de retour, au commit de sonde et au nœud QA. Son étape QA exécute `omnitron pipeline qualify-recovery` avec le vérificateur et l'entrée épinglés. |
| Vérification de l'admission | `omnitron stack check-release <project> <stack> <release>` indique si la cible accepte cette version. Examinez ses éléments bloquants avant d'arrêter quoi que ce soit. |

### Récupérer une réponse perdue {#recover-a-lost-reply}

Inspectez d'abord l'exécution d'origine avec `omnitron pipeline reconcile <runId>`. La réconciliation lit les reçus. Une réponse manquante ne permet pas à elle seule de savoir si le destinataire a déjà agi.

- Pour une version sélectionnée, **confirmez les générations en cours d'exécution** avec `omnitron stack confirm-start <project> <stack>`. Fournissez le `--release`, le condensat `--manifest` et le `--node-id` d'origine. Cela vérifie les applications en cours d'exécution sans lancer une autre copie.
- Pour un arrêt complet, **confirmez l'opération d'origine** avec `omnitron stack confirm-stop <project> <stack>`. Faites correspondre `--operation`, `--source-node` et `--source-host` à l'arrêt examiné.
- Pour une mise à jour locale interrompue, `omnitron runtime update resume-apps <digest> <project> <stack>` prévisualise les applications ignorées après l'échec d'un prérequis. Vérifiez la liste proposée avant de fournir `--review`.

### Inspecter une installation interrompue {#inspect-an-interrupted-installation}

Pour une phase passive interrompue, utilisez `omnitron fleet rollout inspect-stage-fence <node>` avec un inspecteur qualifié. La commande d'administration Linux correspondante est `omnitron service inspect-stage-fence`. Conservez l'observation et vérifiez les preuves de l'hôte et du redémarrage avant d'utiliser `omnitron fleet rollout recover-stage-fence` ou son équivalent local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` examine un programme d'installation arrêté et son bail. Ne retirez que le bail examiné sur l'instance inscrite. L'étape interne `omnitron fleet retain-bundles` appartient au workflow géré. Conservez son reçu avec l'exécution.

## Cycle de vie du démon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Démarre le démon en arrière-plan. Détecte automatiquement
`omnitron.config.ts` dans le répertoire de travail courant ou tout
répertoire parent.

| Option                       | Effet                                                                                     |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| `-c, --config <path>`        | Chemin explicite vers `omnitron.config.ts`                                                |
| `-p, --project <name>`       | Nom initial du projet (par défaut : détection automatique depuis le CWD)                  |
| `-f, --foreground`           | Exécuter le démon attaché au terminal ou au superviseur                                   |
| `--no-infra`                 | Ignorer le provisionnement de l'infrastructure Docker                                     |
| `--no-watch`                 | Désactiver la surveillance des fichiers à l'échelle du démon                              |
| `--master`                   | Premier démarrage : configurer en tant que master dans un cluster                         |
| `--slave [host:port]`        | Premier démarrage : configurer en tant que slave ; adresse du master facultative          |
| `--webapp` / `--no-webapp`   | Activer ou désactiver le démarrage automatique de l'interface Console                     |

Le démarrage au premier plan rend la main au cycle de vie du démon, et non au gestionnaire de sortie de la CLI. Le processus continue de servir les appels RPC après l'initialisation ; Titan gère son arrêt. Si le démon est déjà en cours d'exécution, un autre appel à `up --foreground` signale cet état et se termine sans démarrer un second contrôleur.

### `omnitron down` {#omnitron-down}

Arrête le démon — arrête proprement chaque projet géré, chaque stack et
chaque conteneur d'infrastructure appartenant à cette installation autonome. Prend en charge l'option globale
`--json` et quitte avec un code différent de zéro si l'arrêt échoue ou si le démon est injoignable.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecte la disponibilité des outils de build, la capacité configurée des builders, les tâches actives et en file d'attente,
ainsi que la prise en charge de la publication vers le stockage partagé. Prend en charge `--json` pour les étapes de contrôle CI ou
de pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liste les tâches de build du contrôleur, éventuellement limitées à un `[project]` enregistré.
Prend en charge `--json` pour les agents ou les clients CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lit une tâche de build unique par son ID, y compris ses contrôles, sa progression et sa dernière erreur.
Passez `--follow` pour observer les transitions de phase jusqu'à ce que la tâche se stabilise ; prend en charge
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annule une tâche de build en file d'attente ou en cours d'exécution par son ID sans perturber les créneaux détenus par
d'autres projets. Prend en charge `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lit la décision d'admission au déploiement pour une stack locale ou distante à l'aide de la
même méthode en lecture seule que la boîte de dialogue de déploiement de la Console. Prend en charge `--json` et
quitte avec un code différent de zéro en cas de refus.

| Option | Effet |
| --- | --- |
| `--infrastructure <mode>` | `preserve` : examiner un redémarrage d'application sur le même owner et les mêmes conteneurs conservés |
| `--add-application <name>` | Avec `--infrastructure preserve`, examiner l'ajout d'une application indépendante (sans dépendances de démarrage ni migrations) sur un destinataire prenant en charge `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Avec `--infrastructure preserve`, examiner le retour depuis une extension à une seule application (passez l'examen obtenu à `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Revérifier une source de remplacement préparée exacte |
| `--recovery-release <id>` | Examiner une release de retour qualifiée pour les écritures sur le schéma migré |
| `--recovery-run <uuid>` | ID d'exécution de qualification native pour la release de récupération |
| `--recovery-probe <commit>` | Commit Git complet de la sonde de récupération d'application qualifiée |
| `--first-write` | Inspecter les applications supervisées et l'admission de première écriture pour une migration additive |
| `--verify-run <uuid>` | Relire une copie physique fermée native lors de l'inspection de première écriture |

### `omnitron ping` {#omnitron-ping}

Vérifie si le démon répond sur son socket. Un code de sortie `0` signifie qu'il est joignable ;
un code différent de zéro signifie que le démon est arrêté ou injoignable. Prend en charge `--json`.

### `omnitron kill` {#omnitron-kill}

Tue de force le processus du démon local lorsque `omnitron down` ne répond pas. N'effectue
pas de drainage propre des applications ; inspectez ensuite les processus en cours d'exécution et les reçus
de l'owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Enregistre les processus de la plateforme auprès du système d'exploitation. En mode résident,
l'owner maintient les applications en cours d'exécution pendant que le guardian indépendant supervise
le backend. En mode couplé, le démon possède également les processus applicatifs, de sorte que sa
défaillance peut les interrompre. La supervision par l'OS et la supervision applicative ont
des responsabilités distinctes.

| Commande | Effet |
| -------- | ----- |
| `omnitron service install` | Enregistrer la supervision par l'OS ; le mode résident exige un backend et un owner arrêtés |
| `omnitron service install --prepare` | Préparer les définitions de services indépendantes owner/backend sans arrêter les processus |
| `omnitron service install --prepare --owner-runtime <sha256>` | Préparer une version d'owner installée séparément du guardian/backend sélectionné |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Le compte de service Linux dédié publie son enregistrement de supervision vérifié et conserve le prédécesseur. |
| `omnitron service system-pair <action>` | L'administrateur de l'hôte examine, installe ou démarre la paire systemd dédiée. L'installation et le démarrage exigent l'examen exact. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Lit les deux aperçus de runtime conservés sous l'identité de service Linux dédiée. |
| `omnitron service system-transition <operation>` | Supervise une transition examinée de paire systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`) ; `--recovery-review` accepte également le SHA-256 d'un fichier `prepared.json` précédent lors du remplacement d'un opérateur direct incompatible refusé. |
| `omnitron service user-operator <operation> --review <digest>` | Reçoit ou inspecte un opérateur de gestionnaire utilisateur Linux qualifié et inactif (`inbox`, `place`, `inspect`) sous le bail Fleet actif. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prépare une proposition de gestionnaire utilisateur Linux sous le bail Fleet actif sans émettre aucune mutation. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Lie un opérateur vérifié et un plan utilisateur Fleet sur l'hôte inscrit (ou inspecte l'approbation conservée). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Exécute une seule fois (`execute`) ou observe (`observe`) la commande de gestionnaire utilisateur exacte approuvée sous le bail Fleet actif (le worker caché `omnitron service user-pair-maintenance --selector <hex>` gère les maintiens de passerelle examinés). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Inspecter ou récupérer une ancienne barrière de staging passive lors d'une transition de livraison système Linux |
| `omnitron service recover-installation` | Inspecter ou récupérer une installation de service OS interrompue |
| `omnitron service uninstall` | Arrêter le démon supervisé et supprimer le service |
| `omnitron service status` | Indique si l'OS assure la supervision et ce qu'il signale |

La préparation affecte par défaut les deux rôles au runtime scellé sélectionné. `--owner-runtime`
sélectionne un autre owner déjà installé et vérifié par son SHA-256 complet. Son exécutable natif
et ses capacités déclarées doivent satisfaire le backend sélectionné. Effectuez l'installation
avec le même hachage d'owner, le même hachage de backend sélectionné et la même portée de service après l'arrêt
examiné. Répétez `service install --prepare` pendant l'arrêt pour examiner différents
rôles installés. Le plan enregistré doit toujours appartenir à la même instance, au même répertoire
d'exécution, à la même portée et aux mêmes services natifs ; son environnement privé validé est préservé
à l'identique, y compris les secrets absents du shell courant. Des enregistrements sauvegardés invalides
refusent la préparation. L'installation maintient une correspondance stricte des rôles sous le verrou
d'opération du runtime et exige des processus arrêtés ainsi que des services natifs au repos ; l'absence
d'un PID ne suffit pas à elle seule. Elle n'arrête pas les services, ne choisit pas de solution de repli et
ne met pas automatiquement à niveau les capacités d'un ancien owner. Les mises à jour portant uniquement sur le backend utilisent `backend upgrade` et conservent
l'owner actuel.

| Plateforme | Portée (`--scope user\|system`) | Ce qui est écrit |
| ---------- | ------------------------------ | ---------------- |
| macOS | `user` (par défaut pour master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en mode résident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en mode résident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` en mode résident) |
| Linux | `system` (par défaut pour slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` en mode résident) |

**Les redémarrages n'ont lieu qu'en cas de plantage**, de sorte que `up` et `down` conservent leur
signification habituelle. Un `omnitron down` propre quitte avec le code 0 et reste arrêté ; un
plantage ou un `SIGKILL` provoque une sortie anormale et entraîne une relance
(`KeepAlive={SuccessfulExit:false}` sur launchd, `Restart=on-failure`
sur systemd). L'installation du service ne vous prive pas de
`down`.

En mode couplé, le superviseur exécute le même `daemon-entry.js` que celui forké par `omnitron up`
— un seul chemin de code de démon avec deux lanceurs — et ce point
d'entrée maintient une garde PID à instance unique, de sorte que les deux ne peuvent jamais
se lier simultanément.

## SDK de développement {#development-sdk}

À partir d'Omnitron 0.4.9, le démarrage ou le redémarrage d'une application source actualise ses contextes esbuild existants avant le lancement. Une installation de paquet réparée est résolue à nouveau même lorsque les fichiers source de l'application n'ont pas changé. La CLI et le RPC ne signalent un succès que pour les applications confirmées comme étant en ligne ; inspectez tout lancement échoué ou en cours avant de réessayer.

| Commande | Résultat |
| --- | --- |
| `omnitron sdk init` | Préparer le hook pnpm de l'espace de travail consommateur et le fichier de verrouillage de distribution |
| `omnitron sdk dev [checkout]` | Sélectionner un SDK local et le surveiller ; `--stack <name>` active l'actualisation des applications locales surveillées ; `--reuse-only <digest>` réutilise un build vérifié sans recompiler |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compiler le SDK, démarrer une arborescence de travail locale arrêtée sur une infrastructure examinée et continuer la surveillance. Ajoutez `--no-watch` pour une exécution unique. |
| `omnitron sdk status [--stack <name>] [--explain]` | Vérifier les imports et afficher la source active. Pour une stack, comparer ses sorties SDK et les générations actuelles du propriétaire avec les reçus d'actualisation enregistrés. `--explain` exécute un diagnostic hors ligne des métadonnées du registre local, de la révision/arborescence du checkout, du fichier de verrouillage et des entrées, des versions de SDK résolues ainsi que de `previous.identity` (`device-changed-without-uuid` ; les nouveaux reçus macOS lient l'UUID du volume APFS et l'inode) sans contacter le propriétaire (`admission: "not-checked"`). Prend en charge l'option globale `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirmer un nouveau lancement `preserve` (ou une modification limitée aux `staticCheckoutFiles` déclarés) sur un SDK de registre accepté et inchangé sans toucher aux autres stacks. Accepte les identifiants de commit consommateur complets en minuscules au format SHA-1 (40 hex) ou SHA-256 (64 hex) correspondant au format d'objet du dépôt. |
| `omnitron sdk prepare [checkout] --check` | Déterminer si la prochaine sélection de développement nécessite un instantané de récupération. Omettez `--check` pour le conserver pendant que les consommateurs servent du trafic. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecter un lancement de SDK enregistré par rapport au propriétaire. Omettez `--check` pour confirmer un lancement acquitté. |
| `omnitron sdk adopt --stack <name> --check` | Avec les consommateurs arrêtés, examiner les fichiers actuels. `--review <digest>` accepte l'état examiné et conserve la tentative incertaine précédente dans l'historique. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaurer ou préparer une transition examinée vers un SDK de registre figé avec des artefacts de retour arrière explicites (en vérifiant les identifiants d'objet consommateur SHA-1/SHA-256 complets ; lors d'une première transition sans reçu SDK préalable, peut conserver un patch `@omnitron-dev/prism` commité exact pour le retour arrière sous `plan.before.rollbackPatch` ; définissez `OMNITRON_SDK_INSPECTION_PNPM` sur un binaire pnpm absolu lors de l'inspection d'un projet local pair épinglant une version différente de pnpm) |
| `omnitron sdk vendored` | Restaurer les archives SDK commitées et vérifier l'intégrité de leur fichier de verrouillage, les fichiers installés et les paquets transitifs |
| `omnitron sdk recover [--stack <name>]` | Restaurer les octets du SDK conservés et les liaisons de dépendances sans recompiler ni installer |

Chaque commande accepte `--project-dir <path>`. La sélection développeur est locale à la machine. L'observateur s'exécute au premier plan de `sdk dev` ; l'enregistrement de la sélection ne crée pas d'observateur en arrière-plan. Laissez cette commande en cours d'exécution ou relancez-la après sa fermeture.

`recover` exige une transition conservée avec une propriété de fichiers vérifiée et des applications source arrêtées. Avec `--stack`, la commande vérifie également la stack locale nommée. Elle refuse d'écraser des modifications non liées ou des sorties dont la propriété n'a pas été enregistrée avant une compilation ou une installation interrompue. La récupération restaure les octets et les liaisons ; elle ne redémarre pas les applications et ne certifie pas leur disponibilité. Inspectez `sdk status` et l'état examiné de la stack avant de reprendre le travail.

À partir d'Omnitron 0.4.9, `sdk status` vérifie également les entrées de build Turbo actuelles, le producteur Node natif et les empreintes de sortie. Il ne signale un build à jour que lorsqu'ils correspondent au point de contrôle de build enregistré. Des sources ou dépendances modifiées, un build incomplet ou un point de contrôle plus ancien nécessitent une recompilation avec `sdk dev` ; l'inspection n'installe, ne compile ni ne redémarre jamais d'applications.

Pour une stack exécutant une installation de SDK de registre confirmée, `sdk status --stack` vérifie également les nouvelles générations d'applications produites par une chaîne de mises à jour d'exécution `local-sync` acceptées (en utilisant la référence en lecture seule `registrySdk` attachée par `runtime update prepare` lorsqu'un `registeredPath` lié est résolu vers son `root` physique et que les générations en service, l'identifiant du propriétaire, l'identifiant d'arrêt conservé et l'inventaire correspondent entre la préparation, l'admission, la restauration et l'acceptation). `registrySdk` sert uniquement de preuve de référence pour `sdk status --stack` — il ne modifie jamais les reçus d'installation ni n'autorise la sélection, la récupération, la réconciliation ou la migration du SDK, et ne peut pas être émis par un plan abandonné, un retour arrière, un simple arrêt/démarrage, un `preservationRenewal` ou un checkout modifié. Pendant la conservation du SDK, les lignes de progression indiquent les fichiers réguliers terminés, les liens symboliques et les Mio logiques au plus une fois toutes les 2 secondes (et une fois à l'étape `verify`).

La surveillance du SDK utilise Xec Loader pour observer le système de fichiers. À partir d'Omnitron 0.4.9, les répertoires surveillés et les fichiers partagés suivent le graphe de tâches Turbo ; les entrées Turbo déterminent si une modification nécessite un build. Déclarez les entrées de build dans Turbo, y compris les générateurs et la configuration partagée. Les racines de surveillance non prises en charge ou non bornées produisent une erreur explicite. Les enregistrements atomiques sont détectés, les modifications sont fusionnées et les éditions effectuées pendant un build sont traitées ensuite. Les sorties générées et les dépendances installées ne déclenchent pas de boucle de recompilation. L'annulation ferme les observateurs et attend que le build actif se stabilise.
Consultez [développement SDK local et déploiements via registre](./releases.md#local-sdk-development-and-registry-deployments).

## Gestion de projet {#project-management}

Un *projet* correspond à un dépôt comportant plusieurs stacks nommées. Enregistrez le dépôt une seule fois ; les configurations des sous-répertoires fournissent des stacks à ce propriétaire. Consultez [projets et stacks](./projects.md) pour la composition et la consolidation sécurisée.

| Commande | Effet |
| ------- | ------ |
| `omnitron project add <name> <path>` | Enregistrer un dépôt une seule fois |
| `omnitron project configuration list <project>` | Lister les sources de configuration détenues |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importer chaque stack source ; l'option facultative `--registration` conserve un espace de noms antérieur |
| `omnitron project configuration detach <project> <name>` | Restaurer une source importée en tant qu'enregistrement autonome sans redémarrer les applications |
| `omnitron project topology` (projet facultatif, `--stack <name>`) | Dépendances configurées et avertissements de couverture ; prend en charge l'option globale `--json` |
| `omnitron project list` (alias `proj list`) | Lister les projets enregistrés |
| `omnitron project remove <name>` | Désenregistrer (ne supprime pas les fichiers) |
| `omnitron project scan` | Analyser les amorçages d'applications et signaler leurs besoins en infrastructure |

Alias : `omnitron proj` fonctionne de la même manière que `omnitron project`.

## Gestion des stacks {#stack-management}

Un *stack* est un environnement nommé au sein d'un projet (valeurs
typiques : `dev`, `staging`, `prod`). Les stacks limitent la portée des
déploiements et de l'infrastructure à un sous-ensemble des applications du projet.

| Commande | Effet |
| -------- | ----- |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tous les stacks de tous les projets (filtrer avec `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Créer un nouveau stack (`-t, --type local\|remote\|cluster`, par défaut `local` ; `-a, --apps` noms séparés par des virgules ou `all`, par défaut `all`) |
| `omnitron stack delete <project> <stack>` | Supprimer un stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | État par application au sein du stack (et attente optionnelle de confirmation de déploiement distant) |
| `omnitron stack progress <project> [stack]` | Dernière observation de transfert distant par stack, nœud et application, incluant son identifiant d'opération et tout identifiant de version |
| `omnitron stack diagnose <project> <stack>` | Vérifications de prérequis en lecture seule et changements planifiés avant le démarrage |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Aperçu administrateur ou confirmation des [observations de conteneurs préservés](#revalidate-local) (`--checkout-restart` assure la transition depuis un backend local précédent antérieur à la reprise après redémarrage de la passerelle de checkout). Laisse les applications arrêtées ou en cours d'exécution telles qu'elles ont été trouvées. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Aperçu administrateur ou confirmation d'un [rechargement Lua de passerelle locale](#reload-local-gateway) sur un stack local sur arborescence de travail en cours d'exécution avec des conteneurs préservés (`--revalidate` effectue la vérification après un redémarrage Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Examiner un changement de passerelle locale après un démarrage à froid sans lancer d'applications.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Récupérer une version manquante depuis le dépôt configuré, vérifier l'admission cible et préparer les archives sur un stack local ou distant |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Démarrer le stack. Une version explicite devient la sélection locale durable. Les démarrages ultérieurs la réutilisent. Avec `--infrastructure preserve`, `--add-application` / `--return-expansion` appliquent ou annulent une extension à une seule application. |
| `omnitron stack start <project> <stack> --working-tree` | Démarrer un stack local arrêté à partir de sa source enregistrée et effacer sa sélection de version. Les stacks réservés aux versions refusent cette option. |
| `omnitron stack resume <project> <stack>` | Reprendre la version conservée sur les nœuds lors d'un arrêt de cluster confirmé. Les résultats partiels et non confirmés se terminent avec un code non nul. Inspectez chaque nœud dans la sortie `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspecter chaque cible avec `--dry-run`. Le mode par défaut arrête les applications et les conteneurs tout en conservant les volumes. Ajoutez `--keep-infrastructure` pour arrêter les applications tout en préservant les conteneurs et la propriété. Utilisez le même mode et le même digest pour l'exécution. |
| `omnitron stack runtime <project> <stack>` | Afficher les détails du runtime (conteneurs, ports) |

Un arrêt de maintenance limité aux applications désactive également la reprise
automatique des applications et préserve la version sélectionnée. Un redémarrage du
backend ou du propriétaire ne la redémarre pas ; utilisez un `stack start` explicite.
Les deux modes d'arrêt partagent les mêmes permissions, la même révision, la même
barrière d'exécution et les mêmes reçus par nœud. Un nœud distant hérité qui ne peut
pas confirmer la conservation bloque la préparation au lieu de recevoir un repli
destructif. Voir [arrêts de stack confirmés](./projects.md#confirmed-stack-stops).

### Après un redémarrage Docker local {#revalidate-local}

Si les mêmes conteneurs sont à nouveau sains mais que leur génération observée
a changé, un administrateur peut examiner les preuves sur le backend en cours
d'exécution. Cela nécessite un stack local enregistré qui possède sa propre
infrastructure, une allocation conservée et une approbation de démarrage avec
préservation existante.

```bash
omnitron --json stack revalidate sample dev
```

Comparez le projet, le stack, les identifiants de conteneurs et les changements
dans l'aperçu. Inspectez `data.launch` avant de décider s'il faut confirmer.

| Qu'est-ce qui a changé ? | `data.launch` | Effet de la confirmation |
| --- | --- | --- |
| L'approbation correspond toujours | `unchanged` | L'approbation de lancement enregistrée reste à jour. |
| Seule l'observation native diffère | `renew` | Omnitron renouvelle l'approbation à l'aide de cette observation. |
| Le lancement précédent ne peut pas être reproduit à partir des nouvelles preuves | `separate-review-required` | La surveillance reçoit la nouvelle observation. Le lancement enregistré reste inchangé. |

Si le démarrage nécessite sa propre révision, inspectez-le avec
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Pour confirmer, transmettez le `data.digest` exact à
`omnitron stack revalidate sample dev --review <digest>`. Cela inspecte de nouveau
les conteneurs. Un conteneur de remplacement ou une modification du propriétaire,
de la configuration ou de la liaison d'entrée bloque la confirmation. Aucune des
deux étapes ne démarre les applications, ne provisionne les conteneurs, ne
sélectionne une version ou n'exécute de migrations.

### Recharger un module Lua de passerelle locale {#reload-local-gateway}

Sur un stack local sur arborescence de travail en cours d'exécution, détenu de
manière indépendante et doté d'un conteneur de passerelle préservé, un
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
quatre montages de passerelle en lecture seule (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) et renvoie
`operation: "reload"` (ou `"adopt"` lorsqu'un rechargement précédemment confirmé
attend uniquement la réconciliation du moniteur) accompagné d'un `digest` SHA-256
de 64 caractères. Confirmez avec `--review <digest>` :

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Le rechargement teste la configuration OpenResty, enregistre un reçu d'intention
privé sous `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envoie un
signal `HUP`, attend les processus workers de remplacement sous le même processus
maître et ne renouvelle l'approbation de démarrage enregistrée que lorsque `launch`
vaut `renew`. Si l'accusé de réception RPC est perdu lors de la confirmation, la
CLI se termine avec un code non nul et `outcome: "unknown"`, sans réessayer
automatiquement ; inspectez le stack et relancez l'aperçu avant d'entreprendre
une autre action.

Pour un stack local désactivé, utilisez `--retained-stop <uuid>` avec l'arrêt `--keep-infrastructure` actuellement terminé (un arrêt de passerelle à froid où aucun moniteur d'infrastructure actif n'est en cours d'exécution définit `coldGateway: true` dans `stack stop --keep-infrastructure --dry-run` et nécessite une confirmation d'inventaire indépendante ainsi qu'un `--review <digest>` explicite, enregistrant `retainedGatewaySha256`). `--revalidate` et `--retained-stop` sont mutuellement exclusifs, et `--retained-stop` doit être un UUID v4 en minuscules. Vérifiez chaque identifiant de conteneur conservé, chaque heure de démarrage et chaque hachage Lua. Conservez les mêmes commits et le même UUID d'arrêt lors de l'ajout de `--review <digest>`. L'aperçu et la confirmation indiquent `savedStart: null` et `launch: "separate-review-required"`. Les applications restent arrêtées. Le reçu de passerelle n'autorise ni SDK, ni sauvegarde, ni migration de base de données.

### Redémarrer avec l'infrastructure préservée {#restart-with-preserved-infrastructure}

Pour une version conservée, inspectez le démarrage avec préservation avant l'exécution :

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Après l'arrêt examiné, utilisez le digest renvoyé pour ce démarrage exact :

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Le démarrage avec préservation revérifie l'admission de la version et les preuves
d'infrastructure natives. Il ignore le provisionnement, la configuration initiale,
les migrations, les téléversements statiques et le provisionnement de
l'environnement ; toute discordance refuse le démarrage. Un changement de runtime
ou de chemin d'installation peut invalider le digest précédent, nécessitant une
nouvelle révision.

`stack stop --keep-infrastructure` sélectionne durablement la politique de
préservation. Un simple démarrage ou un démarrage automatique ne peut pas la
remplacer silencieusement par une réconciliation. L'option explicite
`--infrastructure reconcile` est une opération de provisionnement, de configuration
et de migration examinée séparément. Voir
[propriété de l'infrastructure](./infrastructure.md#infrastructure-ownership) pour
la limite de responsabilité.

Avant un premier démarrage ou après avoir modifié un environnement :

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Le même rapport apparaît sous **Stacks → Diagnose** dans Console. Le JSON inclut
`checkedAt`, `durationMs`, `status`, des `checks` structurés et une couverture
`deferred` explicite. Le code de sortie `0` signifie que les vérifications de
prérequis ont réussi, éventuellement avec des créations/téléchargements planifiés ;
`1` signifie que des éléments bloquants ont été détectés ; `2` signifie que les
preuves sont incomplètes ou que la requête a échoué. Une vérification de prérequis
réussie ne certifie pas les migrations de base de données ni le démarrage des
applications. Aucun provisionnement ni aucune migration n'est effectué.

Les vérifications Docker locales incluent la propriété des conteneurs déclarés,
les changements de spécification, l'état de santé, la disponibilité des images et
des volumes nommés, les montages bind et les conflits de ports hôtes. Les
vérifications des hôtes cibles distants restent explicitement incomplètes ;
`infra inspect` et `node check` fournissent des preuves complémentaires. La
configuration du projet correspond à la configuration chargée par le démon ;
rechargez-la après avoir modifié les fichiers de configuration du projet.

### Déplacer un stack arrêté vers un nœud examiné {#move-a-stopped-stack}

| Commande | Ce qu'elle établit |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capture les déclarations de déploiement portables sur la machine de build qualifiée. |
| `omnitron stack review-host-bindings <project> <stack>` | Lit la configuration hôte publique et les digests d'unités pour la version et le destinataire. |
| `omnitron host-config attest <profile>` et `omnitron host-config receive <ticket>` | Atteste une configuration privée installée et autorise une installation passive de courte durée sur le destinataire Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installe les configurations hôtes examinées à l'aide du ticket du destinataire. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Vérifie les sous-adresses Monero mainnet émises par rapport à un portefeuille à l'aide d'empreintes salées lues depuis l'entrée standard. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Examine la version et le destinataire d'un stack arrêté. Transmettre le digest renvoyé à `--review` enregistre ce placement (confirmez les lancements avec `stack confirm-start --journal-run <ids...>`). |

Une décision de placement identifie la destination. Vérifiez l'état de santé du runtime et les données applicatives après le lancement. [Cycle de vie des versions](./releases.md)

## Cycle de vie des applications {#app-lifecycle}

`omnitron watch` contrôle l'observation des sources pour une application. Utilisez `omnitron watch status <app>` pour inspecter son enregistrement (qui affiche `Source build <state> · attempt <N> · accepted <N|none>` lorsqu'il est présent), `omnitron watch suspend <app>` pour le mettre en pause pendant que le processus s'exécute, et `omnitron watch resume <app> <receipt>` pour rétablir cet enregistrement en vue des modifications futures.

Ces commandes acceptent un argument `[app]`. Sans application précisée, elles agissent sur **toutes** les applications gérées.

`start`, `stop` et `restart` produisent uniquement une sortie texte et rejettent `--json` ainsi que `OMNITRON_OUTPUT=json` avant de démarrer une action. Utilisez `omnitron list --json` pour obtenir une observation structurée de l'état résultant des applications.

| Commande | Effet |
| -------- | ----- |
| `omnitron start [app]` | Démarre une application nommée via le démon en cours d'exécution. Un démarrage global de la flotte peut également démarrer un démon arrêté. |
| `omnitron stop [app] [-f]` | Arrête les applications sélectionnées. Passez `--force` pour demander un arrêt forcé. |
| `omnitron restart [app]` | Arrêt + démarrage |
| `omnitron reload [app]` | Recharge séquentiellement les enfants supervisés pour une application bootstrap nommée, en s'arrêtant au premier échec d'enfant, changement d'identité ou expiration du délai de santé de 30 secondes. Les applications classiques redémarrent. La commande groupée actuelle déclenche un redémarrage complet. |

Utilisez un nom d'application complet tel que `omnitron start project/test/api` ou `omnitron stop project/test/api` pour limiter la requête à un seul groupe de processus. Une application existante utilise sa définition de lancement enregistrée, y compris après un rechargement du projet. Un nom court partagé par deux piles oblige l'opérateur à sélectionner le nom complet. Lorsqu'un identifiant enregistré est absent, start et restart acceptent une déclaration issue du projet et de la pile correspondants. Si un démarrage nommé ne parvient pas à joindre le démon, la commande se termine avec une erreur. Démarrer le démon avec `omnitron up` peut également démarrer ses piles configurées. Utilisez `omnitron stop all` pour cibler toutes les applications gérées. Ces opérations nécessitent un démon réactif. Confirmez toujours l'état observé des applications avec `omnitron list --json` après un message indiquant que le démon est indisponible ou une connexion interrompue au lieu de réessayer à l'aveugle. Utilisez `omnitron down` pour un arrêt explicite du démon.

Un `stop` nommé contrôle le groupe de processus actuel ; il n'enregistre **pas** de manière persistante l'exclusion d'une application dans une pile activée. Un démarrage ultérieur de la pile ou une reprise au démarrage peut relancer cette application. N'utilisez pas un reçu d'arrêt réussi comme une garantie qu'un port ou une identité de charge de travail reste disponible pour un remplacement. `stack stop` enregistre une intention durable pour **l'ensemble de la pile** ; ce n'est pas un substitut pour exclure une application pendant que ses pairs restent actifs. Le [contrat de propriétaire délimité](./backend-handoff.md#owner-compatibility) fournit la barrière de niveau inférieur, mais le cycle de vie public par application n'expose pas encore cette garantie.

## Informations {#information}

| Commande | Effet |
| -------- | ----- |
| `omnitron list` (alias `ls`) | Une ligne par application, puis une par processus de topologie |
| `omnitron status` | Vue d'ensemble à l'échelle du démon (applications, durée d'activité, leader, infrastructure) |
| `omnitron config [--json]` | Affiche la configuration résolue de l'écosystème |
| `omnitron init [--force]` | Écrit un modèle de démarrage dans le répertoire courant. L'écrasement d'une configuration existante nécessite une confirmation ou l'option explicite `--force`. |
| `omnitron init --existing --check` | Prévisualise les déclarations de framework et la configuration pour un paquet ou un espace de travail existant. |
| `omnitron init --existing` | Écrit une configuration vide d'application et de pile pour l'enregistrement. |

L'annulation de l'invite d'écrasement avec Ctrl+C préserve la configuration existante et quitte avec le code de sortie `130`. Le remplacement non interactif nécessite `--force`. À partir d'Omnitron 0.4.15, `--automation`, `--database` et `--service` sélectionnent des capacités indépendantes pour un nouveau [modèle de projet](./projects.md#choose-a-project). Pour les espaces de travail existants, suivez le [guide d'enregistrement](./projects.md#bring-an-existing-project).

**Lire les lignes enfants de `omnitron list`.** Chaque ligne indentée représente une entrée de la topologie de processus de l'application, et deux de ses colonnes expriment quelque chose qu'un simple nombre ne peut pas indiquer.

Une entrée de pool — déclarant `instances > 1` — exécute plusieurs processus et la ligne affiche l'un de leurs PID ; elle affiche donc également le nombre actif de workers : `transform (worker) ×2`. Lorsque ce nombre a dévié par rapport à ce que la topologie déclare, il s'affiche en jaune sous la forme `×1/2` ; `doctor` signale la même dérive comme constat.

`RST` affiche `-`, et non `0`, lorsque rien ne comptabilise les redémarrages de cette ligne. Le superviseur conserve un compteur de redémarrages par enfant, et un pool n'est pas un enfant du superviseur : pour une ligne de pool, la réponse exacte est donc qu'il n'est pas suivi. `0` donnerait la même apparence à « jamais redémarré » et « non comptabilisé ».

`UPTIME` correspond à la durée d'activité du processus dont le PID est affiché sur la ligne — et non celle de l'application. Un enfant qui a redémarré il y a une heure sous une application active depuis une semaine indique une heure.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

La commande utilise les mêmes collecteurs bornés que la vue **System** de la Console. Un nœud nommé est interrogé via le maillage authentifié. Le JSON inclut la cible, le chronométrage de la collecte, l'exhaustivité et l'instantané complet. Inspectez `snapshot.unanswered` pour connaître les échecs par collecteur. Le code de sortie 1 indique une lecture indisponible, obsolète ou partielle, ou une horloge hôte trop en avance. Le JSON contient tout de même chaque mesure réussie.

Un démarrage de pile expose également son résultat en JSON. `outcome: "confirmed"` exige une pile en cours d'exécution, chaque application signalée en ligne et aucune infrastructure ni aucun nœud manquant. Une réponse partielle inclut les ressources affectées et définit le code de sortie 1. Un dépassement de délai de transport laisse le résultat non confirmé. Inspectez la pile et l'historique de déploiement avant de répéter la requête.

## Supervision {#monitoring}

Le mode résident utilise des services indépendants pour le propriétaire et le gardien backend. Consultez [remplacement du backend](./backend-handoff.md#independent-os-supervision) pour la préparation, la reprise après plantage, le périmètre système et les limites en cas de défaillance du propriétaire.

### `omnitron logs [app]` {#omnitron-logs-app}

Consulte les journaux en temps réel ou en fin de fichier. Omettez `[app]` pour lire le propre journal du démon.

| Option | Effet |
| ------ | ----- |
| `-f, --follow` | Diffuse les nouvelles entrées en continu |
| `-n, --lines <N>` | Affiche les N dernières entrées (par défaut `50`) |
| `-l, --level <lvl>` | Une sévérité minimale parmi `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Utilisez `unknown` ou un niveau défini par l'application pour une correspondance exacte. |
| `-g, --grep <pattern>` | Filtre selon une expression régulière sur le message |
| `--file` | Lit depuis les fichiers journaux (bascule automatique lorsque le démon est hors ligne) |
| `--status` | Affiche l'état de la capture locale, de la file durable et de la validation en base de données |
| `--node <name-or-id>` | Lit les enregistrements répliqués depuis un nœud distant enregistré ; ne bascule jamais vers les fichiers locaux |

Utilisez l'identifiant complet de l'application pour les diagnostics en production :

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` résout un nom de nœud ou un préfixe d'identifiant unique via le registre et utilise le même contrat `OmnitronLogs.streamLogs` que la Console. `--node` et `--file` sont mutuellement exclusifs. Omettez `--node` pour la machine locale. La sortie JSON consigne la source et le nœud ; un résultat vide n'établit pas qu'aucune requête n'a eu lieu.

### `omnitron monit` {#omnitron-monit}

Tableau de bord interactif dans le terminal affichant en direct l'état par processus, le CPU, la mémoire RSS et le nombre de redémarrages. Appuyez sur `q` pour quitter ; rejette `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Rapport composite de santé du démon et des applications à partir des indicateurs `titan-health`. Omettez `[app]` pour obtenir le résumé complet du démon ; prend en charge `--json` et quitte avec un code non nul lorsque l'état global est dégradé ou défaillant.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantané de l'utilisation actuelle du CPU, de la mémoire, de la latence, des compteurs RPC et de la confirmation du stockage des métriques (`storage.status`). Prend en charge `--json`.

| Option | Effet |
| --- | --- |
| `--local-postgres-waits` | Inspecte les attentes agrégées, les compteurs de tables, `databaseBytes` pour toute la base de données, les tailles des relations (`metrics_samples`, `logs`, `sync_ingested`) ainsi que les tailles et analyses d'index de `metrics_samples` à l'aide du profil PostgreSQL local du plan de contrôle |

### `omnitron telemetry reset` {#telemetry-reset}

Les administrateurs peuvent réinitialiser séparément les métriques et les journaux opérationnels dans la CLI ou la Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Les administrateurs peuvent prévisualiser la taille de l'historique sélectionné avec `--dry-run` (comportement par défaut). `--scope` accepte `metrics`, `logs` ou `both`. `--review` et `--receipt` exigent un UUID v4 en minuscules et ne peuvent être combinés ni entre eux ni avec `--dry-run` ; les options `--scope`, `--review` ou `--receipt` en double et les arguments positionnels excédentaires sont rejetés. Une réinitialisation supprime définitivement cet historique pour toutes les applications dans la base de données PostgreSQL du contrôleur (`public.metrics_samples` et/ou `public.logs`), y compris les copies synchronisées. Les enregistrements d'audit, les reçus de synchronisation, les fichiers journaux, les sauvegardes et les bases de données distantes restent intacts. Des entrées en file d'attente ou nouvelles peuvent apparaître après la réinitialisation.

Confirmez une fois avec `--review <uuid>` dans la même session et avec la même portée dans un délai de deux minutes. Les échecs de validation avant démarrage signalent `outcome: "not-started"`. Si la réponse de confirmation est perdue, la CLI quitte avec le code `1` et renvoie `{ scope, outcome: "unknown", receiptCommand }` ; inspectez `--receipt <uuid>` avec la même portée plutôt que de répéter la réinitialisation.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Vérifie l'état de santé signalé par l'application, la disponibilité déclarée et l'accessibilité HTTP/TCP. Un processus actif ou un code HTTP 200 ne peut pas prévaloir sur l'échec d'une vérification applicative. Sans nom d'application, inclut chaque application locale et chaque infrastructure de pile déclarée.

Utilisez `omnitron --json health-check [app]` pour obtenir le même rapport structuré. Les modes texte et JSON quittent tous deux avec le code 1 lorsqu'une vérification est dégradée ou défaillante ; la sortie JSON conserve les vérifications individuelles et leurs motifs.

### `omnitron discover` {#omnitron-discover}

Analyse les conteneurs Docker locaux et les hôtes SSH enregistrés via `OmnitronDiscovery.scanAll` afin de faire apparaître les processus et conteneurs gérés par Omnitron qui ne sont pas encore suivis dans le registre. Utile lors de l'adoption d'une flotte existante.

## Mise à l'échelle {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensionne un pool de processus déclaré dans une application bootstrap en cours d'exécution. Le nom du processus est requis ; les applications classiques et les processus singletons ne peuvent pas être redimensionnés. Le nombre doit être un entier sûr positif. Un pool fixe accepte une valeur comprise entre 1 et son `maxInstances` configuré (la taille déclarée lorsqu'aucun maximum n'est configuré). Un pool automatique conserve sa taille initiale déclarée comme minimum et utilise son maximum configuré, ou quatre fois sa taille initiale lorsqu'il est omis.

Cela modifie l'effectif d'exécution jusqu'au redémarrage. Cela ne réécrit pas la configuration de l'application ; le redémarrage rétablit la taille déclarée et la mise à l'échelle automatique reste active. Le résultat indique l'effectif observé pour le pool sélectionné. Pour les agents, `omnitron --json scale <app> <count> --process <name>` renvoie la requête, l'observation et `lifetime: "until-restart"`. Si une requête envoyée expire ou si son issue est inconnue, inspectez ce pool avant de réessayer.

Le propriétaire doit annoncer `processPoolResize@1`. Un propriétaire plus ancien refuse la requête sans modifier l'application. Mettre à jour uniquement le backend n'ajoute pas cette capacité à un propriétaire en cours d'exécution.

## Diagnostics {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Une passe unique sur l'ensemble de l'installation, signalant les problèmes avec les preuves qui les identifient et la commande permettant de les corriger.

Elle lit directement la base de données plutôt que de passer par le daemon, car un daemon dont le schéma a disparu continue de répondre parfaitement aux appels RPC.

**Ce qu'elle examine.** L'`id` de chaque constat commence par le domaine dont il provient ; ce tableau reprend donc la même liste que celle utilisée dans la sortie :

| Domaine | Ce qui est examiné |
| ---- | ---------------- |
| `daemon` | S'il répond, à quelle vitesse, s'il a redémarré récemment, s'il agrège les métriques |
| `app` | Les applications gérées et leurs sous-processus, ainsi que les ports qu'elles déclarent par rapport aux ports sur lesquels elles répondent |
| `disk` | L'espace libre sur le système de fichiers de l'instance et l'état du RAID Linux ou des disques NVMe. [Inspecter une alerte de stockage](./diagnostics.md#host-storage-health). |
| `infra` | Les conteneurs d'infrastructure, la fraîcheur de leurs sondes natives (`infra.health-probe`), les marges de capacité de stockage/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), leurs ports publiés et les conteneurs détachés de la stack |
| `db` | L'accessibilité, les tables dont le daemon a besoin, les migrations en attente et la taille/fragmentation des tables `public.logs` et `public.metrics_samples` (y compris l'âge de la ligne la plus ancienne et l'invitation à prévisualiser `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Les sources plus récentes que leur résultat de build, les sources jamais compilées et un daemon plus ancien que le build qu'il exécute |
| `webapp` | Si la console est servie et si son proxy atteint le daemon |
| `logs` | Un message dominant les erreurs du jour ; une répétition dominante alors qu'aucun message unique ne ressort ; des lignes stockées en double ; une opération réessayée sans limite |
| `alerts` | Les règles d'alerte activées dont l'expression ne peut jamais se déclencher |
| `metrics` | Si une quelconque mesure CPU ou mémoire arrive effectivement |
| `project` | La configuration de chaque projet enregistré, lue depuis le fichier plutôt que depuis le daemon |
| `auth` | Quelles méthodes RPC répondent sans identifiants, et si le daemon est accessible depuis l'extérieur de cet hôte |
| `doctor` | Une vérification qui a échoué d'elle-même, afin qu'un angle mort ne reste jamais silencieux |

| Option | Effet |
| ------ | ------ |
| `--json` | Sortie lisible par machine (voir ci-dessous) |
| `--volumes-only` | Inspecter les volumes montés à la demande (regroupés par empreinte de socket, périphérique et ID de système de fichiers, en détectant `capacityVaries`) |
| `--compare-volumes <file>` | Comparer les observations actuelles des volumes montés par rapport à un instantané JSON `--volumes-only` enregistré |

Le code de sortie est `1` lorsqu'un constat a une sévérité `error`, ce qui permet de l'utiliser comme garde-fou en CI.

**Ce que signifie « aucun problème trouvé ».** Une vérification qui ne peut pas s'exécuter est signalée séparément d'une vérification qui s'est exécutée sans rien trouver :

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Une base de données inaccessible entraîne cinq vérifications dans sa chute et un daemon qui ne répond pas en entraîne sept. Sans cette section, un angle mort silencieux et un résultat sain s'afficheraient à l'identique, alors qu'ils orientent l'opérateur dans des directions opposées.

Avec `--json`, cette même distinction correspond à deux champs :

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

`ok` signifie « rien n'a été trouvé » ; `complete` signifie « tout a été examiné ». Un garde-fou qui ne lit que `ok` ne peut pas distinguer une installation saine d'une installation non examinée.

Les constats portent un `id` stable — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, etc. Une entrée `skipped` indique l'id sous lequel sa vérification aurait fait un rapport, ou `prefix.*` lorsqu'une vérification en signale plusieurs.

`project.config-unloadable` mérite d'être connu avant d'en avoir besoin : le daemon refuse de démarrer avec une configuration qu'il ne peut pas charger, plutôt que de démarrer sans aucune application ; ce constat correspond donc à ce qu'un `omnitron up` en échec dans le répertoire de ce projet vous aurait indiqué. La vérification lit les fichiers plutôt que d'interroger le daemon, car un daemon conservant une configuration chargée des heures plus tôt ne peut pas vous dire que le fichier a été modifié depuis.

### `omnitron storage roots` {#omnitron-storage-roots}

Prévisualiser ou enregistrer les identités de système de fichiers locales à l'instance (`device` + `inode`) pour les réservations par lot de stockage optionnelles du contrôleur (initialisables via `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` et `OMNITRON_STORAGE_SCRATCH_ROOT`) :

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Ajoutez `--native` pour cibler directement l'hôte local natif. Sur un daemon maître géré avec des racines virtuelles configurées, ces racines activent également la [protection de réserve des métriques du contrôleur](./observability.md#virtual-host-reserve-protection). Voir [Racines de stockage et réservations par lot](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostics approfondis pour une application — services exposés, répartition de la mémoire, requêtes en attente.

| Option | Effet |
| ------ | ------ |
| `--graph` | Afficher le graphe de dépendances DI en direct au lieu de la mémoire/des services |
| `--format <mermaid|dot|json>` | Format du graphe (`mermaid` par défaut) |
| `--focus <token>` | Restreindre le graphe à un jeton et à sa clôture |
| `--direction <ancestors|descendants|both>` | Direction de la clôture (`both` par défaut) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoquer une méthode RPC sur une application gérée :

```bash
omnitron exec api users findById u_42
```

Les arguments sont analysés en tant que JSON lorsqu'ils ressemblent à du JSON, sinon en tant que chaînes de caractères.

### `omnitron env <app>` {#omnitron-env-app}

Afficher les variables d'environnement résolues pour une application (après fusion des surcharges du projet, de la stack et de l'application) avec les valeurs secrètes masquées par défaut. Prend en charge `--json`.

| Option | Effet |
| --- | --- |
| `--reveal` | Afficher les valeurs secrètes en clair (`admin` uniquement ; appelle `OmnitronDaemon.revealEnv` et enregistre une entrée dans la piste d'audit) |

## Daemons distants {#remote-daemons}

Utilisez les mêmes [vérifications de rôle et de processus](#check-a-running-node) pour les nœuds locaux et distants.

| Commande | Effet |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Enregistrer un hôte distant (port par défaut `9700`) |
| `omnitron remote remove <alias>` | Désinscrire un hôte distant |
| `omnitron remote list` | Lister les hôtes distants enregistrés |
| `omnitron remote status <alias\|uuid> [--health]` | Inspecter les rôles en cours d'exécution, les observations du propriétaire et les processus d'application par alias ou UUID exact de nœud enregistré (passez `--health` pour inclure l'état actuel du daemon/des applications avec des codes d'échec bornés) |

## Opérations sur la flotte {#fleet-operations}

Agrégation sur l'ensemble des hôtes distants (et le daemon local).

| Commande | Effet |
| ------- | ------ |
| `omnitron fleet status` | Statut sur l'ensemble de la flotte |
| `omnitron fleet health` | Santé sur l'ensemble de la flotte |
| `omnitron fleet metrics` | Métriques agrégées sur l'ensemble de la flotte |
| `omnitron fleet list` | Lister les membres de la flotte avec la fraîcheur du battement de cœur et les révisions actives de gel de placement |
| `omnitron fleet drain <member-id> [--apply]` | Prévisualiser (par défaut) ou poser un gel de placement sur un point de terminaison exact ; les processus en cours restent actifs |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Prévisualiser ou lever un gel de placement lorsque le membre dispose d'un battement de cœur récent (`<= 30s`) et d'une révision correspondante |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Prévisualiser ou lever un gel de placement sur un membre hors ligne et le marquer comme hors ligne (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Vérifier un pool d'actifs statiques local précédemment publié par rapport aux octets figés de la requête et du reçu |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observer une transition système Linux directe sans arrêter les charges de travail |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Piloter ou inspecter une transition système Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`) ; `observe-external` requiert `--review <sha256>` issu du condensat de reçu `runtime update status --journal` accepté de l'hôte afin de réconcilier une installation directe réalisée indépendamment sur un plan schema-5 non tenté |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Déposer ou inspecter une archive d'opérateur user-manager Linux vérifiée sans activation |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Observer un user-manager Linux enregistré et renvoyer un plan pour approbation séparée |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Livrer un plan user-manager vérifié à son destinataire enregistré sans l'appliquer |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Exécuter une fois (`execute`) ou observer (`observe`) la commande user-manager exacte approuvée |

Pour un système Linux enregistré, suivez [livraison et transition](./cluster.md#linux-system-delivery).
Pour les actifs applicatifs, consultez [préparation et publication de la passerelle](./releases.md#prepare-gateway).

## Cluster (élection du leader) {#cluster-leader-election}

| Commande | Effet |
| ------- | ------ |
| `omnitron cluster status` | Autorité confirmée, motif, fraîcheur du bail, époque et opérations cloisonnées par destinataire. Prend en charge `--json` |
| `omnitron cluster step-down` | Libérer le bail actuel en tant qu'administrateur |

Les opérations de cluster nécessitent `cluster.enabled: true` dans la configuration du daemon.

## Secrets (chiffrés au repos) {#secrets-encrypted-at-rest}

| Commande | Effet |
| ------- | ------ |
| `omnitron secret set <key>` | Stocker un secret via une saisie masquée dans le terminal ou via stdin |
| `omnitron secret set <key> --stdin` | Saisie explicite par stdin pour l'automatisation |
| `omnitron secret get <key>` | Lire un secret déchiffré |
| `omnitron secret list` | Lister toutes les clés (valeurs masquées) |
| `omnitron secret delete <key>` | Supprimer un secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Matérialiser ou faire tourner atomiquement `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dans `0700`) à partir d'un secret JSON du coffre `{ "user", "password" }` pour les [contrôles de santé JSON-RPC bornés](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` se connecte au contrôleur local actif sélectionné, effectue une lecture du coffre, valide `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) et les jetons d'identifiants ASCII imprimables (en rejetant `"`, `#`, `\` et `:` dans `user`), sérialise les écritures concurrentes via un répertoire de staging `.{name}.pending` en `0700`, appelle `fsync` sur le fichier et le répertoire parent, et renomme atomiquement `health.netrc` à son emplacement final. Il refuse les liens symboliques, les liens durs, les fichiers non gérés, les mauvais modes/UID ou une taille > 4096 octets ; un écrivain interrompu laisse `.{name}.pending` bloquer les nouvelles synchronisations jusqu'à ce que l'opérateur vérifie sa terminaison et nettoie le staging. Montez le répertoire parent en lecture seule dans le conteneur plutôt que de monter le fichier directement.

Le daemon stocke une enveloppe chiffrée dans son magasin d'état SQLite ; l'ancien `~/.omnitron/secrets.enc` constitue une source de migration héritée. Un daemon en cours d'exécution détient les écritures dans le coffre. Une écriture RPC rejetée ne se rabat jamais sur une modification de ses fichiers.

Omettez la valeur pour la saisir sans écho dans un terminal, ou fournissez-la depuis une source sécurisée sur stdin. L'entrée est limitée à 64 KiB ; un unique LF ou CRLF final est supprimé. Les entrées vides ainsi que les sources positionnelles et `--stdin` conflictuelles sont refusées. Les valeurs positionnelles restent compatibles, mais émettent un avertissement car l'historique du shell et les arguments de processus peuvent les exposer. `secret get` affiche délibérément la valeur ; ne l'utilisez que lorsque cette sortie est voulue.

Conservez des références dans la configuration du projet, par exemple `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Les références limitent l'application qui reçoit la valeur. Ne placez pas d'identifiants dans les fichiers sources, les bundles frontend ou les arguments de commande. Le chiffrement au repos ne dispense pas de protéger la phrase secrète du coffre, les sauvegardes d'état et le compte hôte.

Le déploiement à distance transmet la configuration résolue et l'environnement de migration via le canal stdin SSH de Xec, plutôt que d'intégrer des identifiants dans les arguments de commande. Le bail de déploiement existant continue de cloisonner ces opérations. La configuration du nœud est matérialisée dans des fichiers privés (0600) afin que les applications puissent redémarrer indépendamment du contrôleur ; un administrateur de cet hôte peut la lire. La sortie de migration utilise le masqueur de diagnostic commun, mais les applications doivent néanmoins éviter d'afficher elles-mêmes des valeurs secrètes. Les migrations échouées ou interrompues ne sont pas relancées automatiquement : inspectez leur journal avant de décider de les exécuter à nouveau.

## Déploiement {#deployment}

### Déploiement de projet — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` exécute soit un pipeline de déploiement enregistré
en une seule étape (vérifié par rapport à `OMNITRON_DEPLOYMENT_TARGET` — voir
[Vérifier un reçu de déploiement](./releases.md#deployment-target)), soit un
remplacement natif et révisé de release immuable :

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

Vous pouvez également déployer ou annuler vers une release générée directement
via `omnitron stack start <project> <stack> --release <id>`. Le retour à une
release précédente suit le même workflow révisé avec l’identifiant précédent.
Pour un stack local, voir [Épingler un stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` et `omnitron rollback` sont conservés comme refus
explicites : ces commandes se terminent avec un code de sortie non nul sans
modifier les applications, car leur ancien chemin par application ne pouvait ni
installer une version demandée, ni restaurer un artefact antérieur. Les
mutations RPC correspondantes refusent également avant toute modification de base
de données ou de processus.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Génère un artefact d’application sans le distribuer ni le démarrer. Pour
générer une release incluant les commits source, les manifestes et les
contrôles, utilisez `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Affiche les adresses onion des services cachés Tor pour chaque conteneur Tor
sur cette machine, ou filtre sur un `[project]` et un `[stack]` spécifiques.
Prend en charge l’option globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastructure {#infrastructure}

Gère les conteneurs d’infrastructure (Postgres / Redis / MinIO /
personnalisés) provisionnés selon `omnitronConfig.infrastructure` de chaque
application.

| Commande | Effet |
| -------- | ----- |
| `omnitron infra up` | Provisionne et démarre tous les services d’infrastructure |
| `omnitron infra down` | Supprime les conteneurs détenus par la configuration autonome actuelle et conserve leurs volumes. L’option héritée `--volumes` est rejetée. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecte cet hôte, ou résout un stack enregistré et affiche ses conteneurs locaux ou les observations distantes par nœud. [Lire l’inventaire](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Affiche les journaux d’un ou de tous les services d’infrastructure |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Ouvre le shell PostgreSQL du stack local ou exécute une requête SQL ponctuelle. La commande renvoie le code de sortie du client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Ouvre le shell Redis du stack local ou exécute une commande Redis dans la base de données sélectionnée. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Avec `--stack`, prévisualise (`--dry-run`), exécute (`--review` + `--request-id` après avoir arrêté les applications avec `--keep-infrastructure`) ou inspecte (`--status`) les migrations via le propriétaire de stack enregistré (`OmnitronProject`) ; ajoutez `--release <id> --ledger <file>` pour des migrations de release locale préparées avec des registres par programme. Sans `--stack` sur un écosystème autonome, exécute les scripts `pnpm run migrate` du workspace dans l’ordre des dépendances. Voir [Migrations de base de données](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrée les conteneurs détenus en utilisant leurs volumes existants. |

Les mutations directes d’infrastructure nécessitent une installation autonome.
Pour les projets déclarant des stacks nommés, utilisez le cycle de vie du
projet et du stack pour provisionner ou supprimer des conteneurs. Un nœud
enrôlé nécessite une admission via le protocole de cycle de vie du cluster. Les
opérations directes sur les conteneurs vérifient la propriété et utilisent
l’identifiant Docker observé avant toute suppression.

## Pipelines (automatisation Xec) {#pipelines-xec-automation}

| Commande | Effet |
| -------- | ----- |
| `omnitron pipeline check <file>` | Valide hors ligne une définition JSON et son graphe de dépendances |
| `omnitron pipeline list` | Liste tous les pipelines |
| `omnitron pipeline show <id>` | Inspecte une définition et sa révision actuelle |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crée une définition JSON ou remplace sa révision vérifiée sans écraser les modifications concurrentes |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Enregistre de manière persistante une requête vérifiée stable sans l’exécuter |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Réserve et démarre une fois une requête préparée |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Reprend un point de contrôle vérifié sans rejouer le travail déjà accompli |
| `omnitron pipeline reconcile <runId>` | Inspecte les reçus de lancement distants sans envoyer de nouveau travail |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lit la révision actuelle et la soumet pour exécution |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspecte les étapes, les tentatives, le statut, la sortie conservée et la vérification optionnelle du reçu shell |
| `omnitron pipeline cancel <runId>` | Demande l’annulation et attend l’exécution détenue |

Toutes les méthodes RPC de pipeline nécessitent le rôle `admin`. Les paramètres
sont des données, et non des substitutions de source. Les exécutions en échec,
annulées ou interrompues produisent un code de sortie non nul pour la commande
de statut. Voir [Automatisation Xec](./automation.md) pour les définitions, les
limites et le comportement de reprise.

## Sauvegardes {#backups}

| Commande | Effet |
| ------- | ------ |
| `omnitron backup create [database]` | Sauvegarde une base de données, ou chaque base de données de stack provisionnée localement sans argument |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Capture le contenu objet actuel d'un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Capture l'identité onion d'une stack |
| `omnitron backup full` | Parcourt les bases de données de stack, les buckets MinIO déclarés, les clés Tor et l'état du démon sur cet hôte |
| `omnitron backup list` | Liste les sauvegardes avec leur identifiant, stack, cible et bucket |
| `omnitron backup restore <id>` | Restaure vers l'origine enregistrée |
| `omnitron backup schedule <target> <cron>` | Planifie une base de données, `all` (toutes les bases de données), ou une passe `full` |
| `omnitron backup schedules` | Affiche les planifications configurées, leur dernier résultat et la prochaine exécution |
| `omnitron backup unschedule <target>` | Supprime une planification |

Pour exclure une base de données locale d'une passe récurrente `all` ou `full`, configurez une
[exclusion de base de données planifiée](./configuration.md#scheduled-database-exclusions)
sur le démon qui détient sa planification. `omnitron backup schedules` identifie
les bases de données disponibles uniquement pour une sauvegarde manuelle. Sa sortie JSON inclut les
`scheduledDatabaseExclusions` chargées ainsi que les `excludedDatabases` de chaque passe. Une commande manuelle
`omnitron backup create catalog/dev/cache` capture tout de même la base de données sélectionnée.

Utilisez le projet et la stack explicites pour les sauvegardes de ressources. L'infrastructure conservée
pendant que les processus d'écriture applicatifs sont arrêtés reste adressable. Le démon vérifie
la propriété du conteneur et utilise son identifiant immuable. L'index des archives enregistre le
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

Une passe `full` rend compte de chaque cible indépendamment, y compris des inventaires de buckets
non déclarés et des échecs. Elle couvre les ressources provisionnées sur le démon récepteur ;
elle ne contacte pas automatiquement les démons distants. L'inventaire des buckets MinIO provient
des `buckets` déclarés de la stack. Une capture d'artefact explicite peut nommer un autre
bucket sur ce même service provisionné.

Le contenu des objets transite par le pipeline de sauvegarde partagé avec une concurrence bornée.
Chaque opération dispose d'un répertoire d'identifiants privé ; les identifiants n'apparaissent pas dans
les arguments de commande sur l'hôte. Un instantané n'est publié qu'après le transfert et la validation
de l'archive. Les changements d'inventaire pendant la copie, les noms d'objets non pris en charge et les noms
qui entrent en collision sur un système de fichiers portable provoquent un échec explicite.

Ces archives d'objets préservent les octets actuels, mais pas l'historique des versions S3, les politiques,
les métadonnées d'objet ni les étiquettes. Une passe complète n'est pas un instantané atomique entre services.
Mettez les processus d'écriture au repos lorsque la cohérence applicative est requise. La restauration écrase les
clés archivées, laisse les autres clés intactes et exige un bucket existant. Si la restauration
est interrompue, réconciliez la destination avant de relancer les processus d'écriture.

Les dumps de base de données utilisent un fichier intermédiaire privé et une seule échéance pour le processus local,
la compression, les écritures de fichiers et la publication. Le budget de transfert de base de données par défaut est de
30 minutes par dump ou restauration. Configurez-le sur chaque démon, comme décrit dans la
[politique de sauvegarde des bases de données](./configuration.md#database-backup-policy). La destination
est créée de manière exclusive ; un fichier existant n'est jamais écrasé. Le contenu du fichier et
le répertoire parent sont synchronisés avant qu'une publication réussie ne soit acquittée. Si la publication
ou l'indexation ne peut pas être confirmée, une destination complète est conservée et l'erreur
nomme le fichier ainsi que l'incertitude. Inspectez ce chemin et l'index des sauvegardes avant
de répéter l'opération.

Les enregistrements historiques `.meta.json` ne sont supprimés qu'après que l'index SQLite a confirmé
de manière durable la même identité et les mêmes métadonnées. Une erreur de base de données, un enregistrement conflictuel ou
un échec de suppression de fichier conserve la source pour une nouvelle tentative ultérieure. Cela protège l'index ;
cela ne vérifie pas qu'une archive peut restaurer les données de son application.

Les requêtes en échec, une capture partielle et une passe de capture vide retournent un code de sortie
CLI non nul. Les mutations de restauration et de planification requièrent un acquittement positif.
Les commandes de lecture distinguent les données de diagnostic manquantes d'un index vide et affichent tout de même
les stacks non couvertes lorsqu'aucune sauvegarde ni planification n'existe. Une passe planifiée précédemment
en échec reste un avertissement dans une requête d'état par ailleurs réussie.

`omnitron backup schedules` signale le budget de transfert de base de données effectif et
`databaseFreshness` (`source: 'postgres-index'`, répartissant les bases de données PostgreSQL locales
inventoriées en `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, plus `unreachableStacks` et `inventoryIncomplete`,
également inclus dans `omnitron backup list`) à côté
des planifications et de leurs derniers résultats ; `--json` retourne les mêmes données de diagnostic.
Un budget expiré est une opération en échec, jamais une sauvegarde partielle réussie.
Les restaurations PostgreSQL ignorent les fichiers de démarrage personnels `psql` et s'arrêtent à la première erreur
SQL. Ni une erreur SQL ni un dépassement de délai n'annule les instructions déjà appliquées à la
cible : la restauration n'est pas une transaction unique. Maintenez les processus d'écriture arrêtés et
inspectez la destination avant de décider s'il faut restaurer de nouveau ou récupérer
autrement.

La sortie d'un client Docker local ne prouve pas que sa commande dans le conteneur s'est
arrêtée. Le pipeline signale un nettoyage non résolu au lieu de revendiquer la terminaison.
Le budget de base de données s'applique à chaque dump ou restauration PostgreSQL sur ce démon ;
les transferts S3 et les archives Tor ont des limites distinctes. Les surcharges par base de données et
la terminaison vérifiée d'un exec dans le conteneur ne sont pas implémentées.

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
qui a été inspectée. Une révision obsolète échoue sans récupérer une révision plus récente ni
répéter l'action.

`reconcile` observe la même exécution ; elle ne répète jamais un dump ni une restauration.
`cancel` demande au propriétaire d'arrêter cette tentative et attend sa confirmation bornée.
Une réconciliation réussie peut retourner une sauvegarde **en échec** : cela signifie que son exécution arrêtée
a été confirmée, et non qu'une archive a été créée. Un résultat non terminé ou inconnu
retourne un code de sortie non nul et `BACKUP_OUTCOME_UNCONFIRMED`, avec le reçu complet
dans l'erreur JSON. Une tentative non examinée conserve son verrou de ressource. Aucune des deux commandes ne promeut
une archive incomplète ni n'invente un identifiant de conteneur lorsque sa création n'a pas été acquittée.

Dans un backend compilé avec `982499fb`, un transfert de base de données expiré porte le
code `BACKUP_DEADLINE_EXCEEDED`. Lisez son `state` avant d'agir. Un reçu `failed`
confirme que l'exécution s'est terminée. Un reçu `unknown` signifie que l'échéance est
dépassée et que l'exécution nécessite encore une réconciliation. L'UUID d'opération relie le
reçu au diagnostic du démon avec la phase de transfert et la taille de l'archive en
octets. Sur les versions antérieures, recherchez la passe planifiée correspondante ou l'erreur du démon
lorsqu'un reçu signale uniquement `BACKUP_FAILED`.

### Examiner une sauvegarde inconnue {#backup-unknown-review}

**Disponible à partir d'Omnitron 0.4.13.** Lorsque la réconciliation par l'exécuteur ne parvient pas à établir
l'issue d'une sauvegarde de base de données, un administrateur peut utiliser `omnitron backup acknowledge`
pour autoriser une nouvelle sauvegarde sans affirmer que l'ancienne a réussi, échoué ou s'est arrêtée :

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

La commande enregistre l'acteur authentifié, le motif, l'horodatage et la révision examinée
dans le reçu d'origine. Son état reste `unknown` ; il n'y a ni preuve
d'achèvement ni archive certifiée. Les archives existantes et les fichiers intermédiaires non résolus
restent intacts. L'ancien identifiant d'opération ne peut pas s'exécuter de nouveau. Un **nouvel** identifiant de sauvegarde peut
réclamer la base de données, tandis que la restauration et les autres effets sur cette ressource restent bloqués
jusqu'à ce que la réconciliation native confirme que l'ancienne exécution s'est arrêtée ou est absente.
Le contrôleur refuse l'examen tant qu'il détient encore la tentative ou prépare un
transfert de runtime. `backup operations` continue d'afficher les tentatives inconnues examinées.

Un code de sortie nul confirme uniquement que l'examen a été validé. Après une réponse
interrompue, inspectez le reçu d'origine au lieu de répéter la décision avec une
révision plus récente. L'annulation et la réconciliation conservent leurs propres vérifications d'issue.

Pour un contrôleur antérieur à ce RPC, `--offline` utilise le même journal d'opérations.
Il exige que tous les services gérés soient arrêtés via le cycle de vie normal, l'arrêt propre
du propriétaire enregistré ainsi que la preuve de processus natif, et un runtime sélectionné
qui prend en charge l'examen des sauvegardes. La commande n'arrête **pas** les services elle-même. Préparez
la fenêtre de maintenance et le retour arrière avant ce chemin ; la commande en ligne normale
ne nécessite aucun arrêt sur un contrôleur compatible.

Une fois qu'un examen est enregistré, la sélection du runtime, le remplacement du backend et la récupération
refusent un contrôleur qui ne peut pas préserver son historique et sa restriction de restauration.
Le retour arrière doit conserver un backend compatible, même si les versions applicatives ou le
propriétaire d'exécution reviennent à leurs versions précédentes. Il s'agit d'une décision d'admission,
et non d'une réparation du reçu d'exécution manquant.

Les planifications persistent entre les redémarrages du démon ; elles ne s'exécutent pas pendant que le démon est arrêté.
La capture active, la restauration et la rétention planifiée bloquent le transfert de backend. La préparation
met en pause l'admission des planifications, et un transfert abandonné réarme les planifications persistées.

Omnitron 0.4.9 cloisonne également les opérations explicites `OmnitronBackups.deleteBackup`.
La suppression d'archives est asynchrone, de sorte que la suppression de fichiers volumineux n'interrompt
ni les RPC ni les battements de cœur. La restauration et la suppression d'une même archive sont sérialisées ; les archives
indépendantes restent indépendantes. Une suppression n'est acquittée qu'après la suppression de ses fichiers et de son
entrée d'index. En cas d'échec, inspectez l'identifiant signalé avant de réessayer :
les fichiers peuvent déjà être absents tandis que l'index conserve un nettoyage non terminé.
Le listage ne termine jamais cette suppression implicitement.

## Kubernetes {#kubernetes}

| Commande | Effet |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liste les pods Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Met à l'échelle un déploiement |

## Nœuds (machines d’infrastructure) {#nodes-infrastructure-machines}

Enregistrez des machines physiques ou virtuelles pour les opérations de flotte et les déploiements distants. À la différence des `remote daemons`, les nœuds sont des cibles SSH qui peuvent ou non exécuter un démon.

| Commande | Effet |
| -------- | ----- |
| `omnitron node list` (alias `ls`) | Nœuds enregistrés et dernière connectivité observée. `--json` renvoie les identifiants complets dans `data.nodes`. |
| `omnitron node add ...` | Enregistrer un nœud (voir les options ci-dessous) |
| `omnitron node update <id> ...` | Mettre à jour un nœud |
| `omnitron node remove <id>` (alias `rm`) | Supprimer un nœud |
| `omnitron node check [id]` | Vérification de connectivité (tous les nœuds si omis) |
| `omnitron node ssh-keys` | Lister les clés SSH disponibles depuis `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecter les métriques historiques non vérifiées ; réservé aux administrateurs |
| `omnitron node alert-drill <node> [--reconnect]` | Mettre en file d’attente et vérifier un [incident de test marqué](./observability.md#alert-drill) depuis un worker enregistré. Nécessite un administrateur. |

Utilisez `omnitron --json node list` pour l’automatisation de flotte. Chaque nœud inclut son identifiant complet, ses points de terminaison, son runtime, ses étiquettes et son état le plus récent. Un état nul signifie que le contrôleur ne dispose pas encore d’observation. La même commande fonctionne avec les contrôleurs plus anciens.

Les outils navigateur et CLI qui interprètent les résultats bruts de vérification de nœud peuvent importer `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` ainsi que les types `OmnitronCheck` / `OmnitronFinding` depuis `@omnitron-dev/omnitron/node-check`. Cela classe chaque observation dans `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` afin que les délais d’attente SSH expirés ou les sorties mal formées ne soient jamais interprétés à tort comme `not-installed` ou `not-running`.

Pour l’authentification par clé SSH, le registre des nœuds conserve une référence de fichier ou une clé privée chiffrée. La lecture ou la modification d’un nœud affiche **Keep stored key** (conserver la clé stockée) pour une clé intégrée. La modification de l’hôte, du port ou du compte SSH d’un nœud nécessite un choix explicite d’identifiants. Les clés intégrées existantes sont déplacées vers le coffre-fort lors du démarrage. Si le coffre-fort est indisponible, l’identifiant d’origine est conservé pour la récupération et le contrôleur signale la migration en attente.

`node reconcile` est en lecture seule sauf si `--restore` est fourni. Cette commande compare les échantillons sources conservés avec PostgreSQL à l’aide de l’horodatage d’origine, de la valeur et des étiquettes normalisées. Les échantillons correspondants sont réutilisés ; les échantillons manquants sont restaurés via la transaction de stockage durable de Titan. La source n’accepte la preuve qu’après cette validation.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` vaut `1` par défaut et accepte `1..2000` ; une page contient au maximum 256 entrées et 2 MiB. La sortie JSON inclut les décomptes, les lignes sources non résolues et un objet `continuation`. Reprenez ses champs `after`, `through` et `epoch` à l’aide de `--after`, `--through` et `--epoch`. Après un échec d’acquittement, réessayez avec le même curseur. Répéter une réparation terminée ne crée aucun nouvel échantillon.

La source doit prendre en charge le protocole de réconciliation. Un nœud plus ancien sans aucune entrée non vérifiée répond comme une opération sans effet. Pour un nœud plus ancien présentant des lacunes, préparez une mise à jour compatible ou un worker de maintenance examiné ; la commande n’exécute pas de code SSH silencieusement. Voir la [réconciliation historique](./cluster.md#reconcile-historical-metric-receipts).

### Options de `omnitron node add` {#omnitron-node-add-flags}

| Option | Requis | Par défaut |
| ------ | ------ | ---------- |
| `--name <name>` | oui | — |
| `--host <host>` | oui | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (ou `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Invite masquée dans le terminal, ou lecture depuis un tube (pipe) |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Avec `--ssh-secret-stdin`, un terminal interactif affiche une invite masquée : **Entrée** valide le mot de passe ou la phrase secrète de la clé, et **Ctrl+C** annule sans modifier le nœud. Un tube (pipe) est lu jusqu’à EOF ; un dernier LF/CRLF est supprimé, tandis que les espaces sont préservés. L’entrée est limitée à 64 KiB. Les secrets ne sont jamais passés en arguments de ligne de commande.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Avec `node update`, le secret appartient à la méthode d’authentification enregistrée du nœud, sauf si `--ssh-auth` la modifie explicitement. Ainsi, un nœud existant authentifié par clé reçoit une phrase secrète de clé sans avoir besoin de répéter `--ssh-auth key`.

## Webapp (interface Console) {#webapp-console-ui}

| Commande | Effet |
| -------- | ----- |
| `omnitron webapp build` | Construire le bundle React + Vite |
| `omnitron webapp start [-f]` | Démarrer Console et activer le démarrage automatique ; `-f, --force` remplace explicitement le conteneur appartenant à cette instance |
| `omnitron webapp stop` | Arrêter la Console de cette instance et désactiver le démarrage automatique |
| `omnitron webapp status` | Lire l’état du conteneur et l’adresse publiée |
| `omnitron webapp open` | Ouvrir Console, en la démarrant temporairement si nécessaire sans modifier le démarrage automatique |

Omnitron 0.4.13 fournit un cycle de vie Console unique pour la CLI et le démon. Le démarrage utilise le socket administrateur local du démon actif ainsi que ses ports et sa politique de publication configurés. `status` et `stop` inspectent Docker indépendamment, de sorte qu’un backend en panne n’empêche pas d’arrêter sa Console. Une mise à jour du runtime active et examinée réserve les modifications de Console jusqu’à ce que son reçu atteigne un état terminal. Ces opérations locales de cycle de vie utilisent le verrouillage natif de macOS/Linux.

Les cinq commandes prennent en charge l’option globale `--json`. La sortie de `build` inclut `distPath` et `durationMs` ; la sortie du sous-processus de compilation est capturée. `start` rapporte les valeurs observées `running`, `healthy`, `port`, `url` et `autoStart` ; `stop` rapporte `stopped` et `autoStart`. Une valeur `autoStart` nulle signifie qu’aucune configuration de démon enregistrée n’existait pour être mise à jour. `open` attend le lanceur de navigateur du système et rapporte `browserOpened` ainsi que le fait qu’il ait d’abord démarré la Console ou non.

Les erreurs de cycle de vie distinguent `outcome: "not-started"` (par exemple, le démon est absent), `"unknown"` (l’opération sur le conteneur a échoué et peut avoir effectué des modifications partielles) et `"applied"` (l’action sur la Console s’est terminée, mais une étape ultérieure, comme l’ouverture du navigateur système, a échoué). Un résultat `"applied"` n’est pas un retour en arrière. Inspectez `omnitron --json webapp status` avant de réessayer.

## Base de connaissances (MCP) {#knowledge-base-mcp}

| Commande | Effet |
| -------- | ----- |
| `omnitron kb mcp` | Démarrer le serveur MCP stdio pour les assistants IA |
| `omnitron kb index [--full] [--watch]` | Réindexer la base de connaissances |
| `omnitron kb status` | État de santé et statistiques de l’index de la base de connaissances |
| `omnitron kb query <question>` | Tester une requête sur la base de connaissances |

## Codes de sortie {#exit-codes}

| Code | Signification |
| ---- | ------------- |
| `0`  | Succès |
| `1`  | Échec général (démon inaccessible, erreur d’autorisation/RPC, erreur de configuration, porte de contrôle échouée ou élément bloquant) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, discordance de somme de contrôle sur `migrate verify`, `OmnitronCluster` indisponible sur `cluster status`, ou preuves incomplètes sur `stack diagnose` / `release status` |
| `130` | Interrompu par `Ctrl+C` (`SIGINT`) |

Combiné à la sortie `--json`, cela suffit pour piloter n’importe quel pipeline CI ou d’agent.

## Astuces {#tips}

- **`omnitron --json status | jq ...`** — redirigez vers jq pour toute vérification scriptable.
- **`omnitron logs my-app -f --grep error`** — ciblez le suivi en continu sur un motif critique.
- **`omnitron exec my-app users findById '"u_42"'`** — notez la chaîne JSON entre guillemets pour l’argument.
- **`omnitron status` avant `up`** — vérifier ce qui est déjà en cours d’exécution évite tout double démarrage accidentel.
- **`omnitron --json`** dans les workflows d’agents — n’analysez jamais la sortie stylisée ; elle n’est pas stable.

## Versions (releases) {#releases}

`omnitron release` compile et vérifie les artefacts à partir des commits du projet et du runtime. Voir [Versions et vérification](./releases.md) pour les commandes de compilation, d’attestation, de transfert vers le magasin d’artefacts et de rétention.

Utilisez `omnitron release status <project>` pour voir les états actuels des stacks, l’accessibilité des nœuds et les nombres d’applications à côté de leurs derniers déploiements enregistrés. `--json` transporte les mêmes preuves. Le code de sortie `2` signale une réponse incomplète, y compris une identité de release actuelle non signalée ; il ne doit pas être traité comme « rien n’est déployé ». `release list` et `show` décrivent les artefacts du contrôleur et l’historique d’audit, et ne constituent pas une affirmation que ces artefacts sont actuellement en cours d’exécution.

`omnitron release status <project> --inspect-installed` ajoute une inspection explicite en lecture seule des archives conservées, du bootstrap et du build de framework signalé pour chaque stack. Elle ne redémarre pas les applications et ne modifie pas leurs preuves de lancement. Le SHA-256 et la taille en octets de l’archive identifient chaque release correspondante du catalogue ; les modifications, les correspondances ambiguës et les backends de nœud indisponibles restent visibles. Le JSON conserve ces résultats dans `installed`, séparément des reçus de lancement vérifiés et de l’historique d’audit. Un bootstrap correspondant constitue une vérification partielle, et non la preuve de tout le code installé ou chargé. L’opération est accessible aux observateurs (viewers) et encadrée par des limites de nœud, d’archive et de temps.

## Commandes opérationnelles supplémentaires {#additional-operational-commands}

| Commande | Comportement et options importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Exécute l'outil de gestion de comptes du projet sur une stack distante. `--username` crée un compte et stocke son mot de passe généré dans le coffre-fort ; `--show` et `--census` permettent de l'inspecter. `--remove` requiert l'identifiant du compte. Le projet fournit son modèle de rôles et l'implémentation de l'outil. |
| `omnitron stack maintenance <project> <stack> [action]` | Lit par défaut le verrou de maintenance de la passerelle. `on --minutes 15` définit un verrou borné dans le temps ; `off` le lève. Passez `--user-hold <hex>` avec `--json` (sans `--minutes`) pour les actions de maintenance contrôlées sur paire d'utilisateurs `review`, `hold`, `verify` et `release`. |
| `omnitron remote restart <alias> <app>` | Redémarre l'application nommée sur un démon distant enregistré. |
| `omnitron fleet rollout import <runtimes...>` | Admet des builds Linux scellés sous le compte du contrôleur. Les imports identiques réutilisent l'entrée immuable du catalogue. |
| `omnitron fleet rollout builds` | Liste les commits, architectures, versions de Node et condensats du catalogue. Prend en charge `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Enregistre un lot et démarre la qualification. `--stage` distribue les builds du catalogue correspondants. `--apply` soumet le plan une fois que chaque nœud est qualifié. `--wait` suit la qualification ou l'activation. Utilisez `--request-id <uuid>` pour une soumission idempotente. |
| `omnitron fleet rollout apply <id>` | Démarre la mise à jour gérée et contrôlée du backend dans l'ordre planifié. |
| `omnitron fleet rollout status [id]` | Lit le plan enregistré (y compris `Selection revision at preflight <N>` / `preflightSelectionRevision`) et le résultat de chaque serveur. Utilisez `--wait` pour le suivre. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Vérifie un résultat incertain par rapport aux preuves actuelles du nœud (utilisez `--superseded-by` lors d'une réconciliation avec un commit scellé plus récent). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Commandes de livraison système Linux enrôlée, d'admission du récepteur et de reprise passive de barrière d'étape (stage-fence). Voir [Livraison système Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Commandes de livraison de paire gestionnaire d'utilisateurs Linux, de liaison de plan et de transfert résident à usage unique. Voir [Livraison système Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Conserve des pools de ressources statiques immuables entre les versions sur un nœud distant ou localement (`--local`). Voir [Pools de ressources statiques immuables](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flux de travail local de gardien sur socket Unix pour l'approbation bilatérale Ed25519 + X25519 des liaisons d'infrastructure héritées. Voir [Liaisons d'infrastructure conservées](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspecte les CLI de fournisseurs Agent Studio installés localement et la disponibilité des adaptateurs. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Connecte un adaptateur d'abonnement local à un espace de travail de projet ou à une salle de planification. Voir [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compile et installe Omnitron sur les nœuds enregistrés. Commencez par `--dry-run` ; `--keep` contrôle les versions conservées. Un arbre de travail modifié requiert `--allow-dirty`. |
| `omnitron secret generate <key>` | Génère un secret de coffre-fort sans afficher sa valeur. `--bytes` accepte 16–1024 (32 par défaut) ; `--encoding` accepte base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copie une valeur entre des clés du coffre-fort sans l'afficher. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Génère une paire mot de passe RPC et valeur d'authentification bitcoind. Requiert `--user-key` et `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecte les services de l'hôte distant sans les modifier. Sélecteurs répétables facultatifs : `--unit`, `--path`, `--snap`, `--config`. Les clés de configuration contenant des identifiants sont refusées. |
| `omnitron audit` | Liste les modifications du plan de contrôle, des plus récentes aux plus anciennes. Filtrez avec `--action`, `--resource`, `--actor` et `--before`. Poursuivez une page avec `--before-id <entry-id>` ; ne combinez pas les deux options de curseur. `--limit` accepte 1–500 (50 par défaut). |

Les modes de nettoyage de comptes appartiennent à l'outil du projet : `--leftovers` effectue un recensement, `--leftovers rehearse` prévisualise la suppression dans des transactions annulées, et `--leftovers apply` demande la suppression validée. Inspectez le recensement et la politique du projet avant d'appliquer le nettoyage.

Les reçus de plan de flotte exposent les `backupOperations` de chaque cible. La CLI et la Console affichent leurs identifiants, révisions et ressources avant d'appliquer le plan. Les archives terminées restent disponibles. Une tentative achevée ne nécessite aucune annulation ; les tentatives actives modifiées ou nouvelles nécessitent une nouvelle validation. Le rollback automatique ne confère aucune autorisation d'annuler des sauvegardes démarrées après la planification.

## Reprise de flotte et ingress hôte {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` demande au nœud sélectionné de rétablir l'activation d'un bundle à partir de son reçu. Utilisez le reçu produit par l'opération concernée ; la reprise n'est ni une nouvelle publication, ni une commande permettant de déployer des fichiers arbitraires.

`omnitron infra ingress` gère l'ingress détenu par l'hôte indépendamment des stacks applicatives. Les opérations pilotées par manifeste utilisent `expectedGeneration` pour des vérifications compare-and-swap, afin qu'un plan obsolète ne puisse pas écraser un état de propriétaire plus récent :

- `omnitron --json infra ingress configure <host.json>` — configuration immuable unique du proxy hôte
- `omnitron --json infra ingress status` — lit les générations configurées et observées, `ownerRevisions` et `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — vérification d'admission en lecture seule (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — pré-déploiement immuable + véritable `nginx -t` (`nativeConfigValidated: true`, renvoie `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publication atomique par lien symbolique + acquittement en boucle locale (prend en charge `preparedOwnerRevision` et le `takeover` initial hérité)
- `omnitron --json infra ingress remove <manifest.json>` — supprime un propriétaire `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — rétablit un propriétaire à l'aide de `fromGeneration`, `expectedGeneration` et `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — annule un transfert d'origine hérité initial de séquence 1 avant qu'un autre locataire ne rejoigne
- `omnitron --json infra ingress recover` — réconcilie un journal de publication ou de transfert interrompu

Voir [Ingress public détenu par l'hôte](./infrastructure.md#host-owned-public-ingress) pour les schémas de manifeste et les prérequis de transfert.

Pour une fenêtre de maintenance contrôlée, conservez les domaines, le TLS et les ports réservés du propriétaire et utilisez `[{ "path": "/", "deny": 503 }]` pour les emplacements de chaque route. Validez et appliquez avant de modifier ses services ou ses montages statiques. HTTPS renvoie `503`, `Retry-After: 60` et `Cache-Control: no-store` ; les autres propriétaires conservent leurs routes. Conservez la génération précédente et la révision de maintenance du propriétaire pour `infra ingress restore`. N'ouvrez le trafic qu'une fois que les vérifications privées de disponibilité réussissent. La restauration de l'ingress modifie le routage, pas les processus applicatifs ni les données. La maintenance persiste à travers les redémarrages du démon jusqu'à une publication ou une restauration explicite.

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

Voir [Accès Console](./access.md) pour la saisie de mot de passe, la pagination des comptes et les changements atomiques de rôle. Voir [Espace de travail SSH](./terminal.md) pour les empreintes d'hôtes vérifiées indépendamment, la propriété de session et la déconnexion via `Ctrl+]`.

| Commande | Résultat |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signe l'enrôlement vérifié sur l'hôte de mise en service hors ligne. Fournissez `--key-file` et `--output` pour écrire l'enrôlement public signé. [Récupération du propriétaire](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissions RPC effectives depuis le démon en cours d'exécution |
| `omnitron access users` | Annuaire sécurisé des comptes, avec curseur de continuation |
| `omnitron access create` | Crée un compte avec un mot de passe lu depuis une invite masquée ou l'entrée standard |
| `omnitron access role` | Changement de rôle compare-and-swap et révocation de session |
| `omnitron access revoke` | Révoque les sessions d'un compte |
| `omnitron node ssh-key` | Inspecte ou approuve explicitement une empreinte d'hôte |
| `omnitron node ssh` | Shell interactif via Xec |
| `omnitron terminal list` | Liste les sessions appartenant à cet appelant |
| `omnitron terminal close` | Ferme un terminal possédé |

## Espace de travail de fichiers {#file-workspace}

`omnitron files` partage le service de fichiers audité de la Console. Les commandes incluent `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` et `upload-abort`. Toutes prennent en charge `--json` ; les mutations vérifiées utilisent un paramètre `--version` observé. Pour un répertoire unique, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` choisit explicitement un fichier d'archive ou un dossier restauré ; `archive-formats --node <source> --to-node <destination>` sonde la paire de nœuds. Voir [Espace de travail de fichiers](./files.md) pour les options, exemples, propriétés, limites et reprises.

Le JSON d'arrêt/état de stack inclut un champ durable `stopOperation` avec confirmation par nœud. Une réponse perdue n'est pas confirmée, et la CLI se termine avec un code d'échec tant que chaque nœud requis n'a pas acquitté l'arrêt. Voir [arrêts de stack confirmés](./projects.md#confirmed-stack-stops) pour les nouvelles tentatives, les liaisons d'allocation existantes et les prérequis de mise à niveau.

## Voir aussi {#see-also}

- [Architecture](./architecture.md) — ce que fait chaque composant
- [Démon](./daemon.md) — ce que font réellement `up` / `down`
- [Référence des services](./services-reference.md) — la surface RPC ciblée par chaque commande CLI
- [Console](./console.md) — l'équivalent en interface graphique
