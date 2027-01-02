---
id: "fr/omnitron/projects"
slug: "/fr/docs/omnitron/projects"
title: "Projets et stacks"
description: "Créez ou enregistrez des projets Xec et Kysera, exécutez des commandes ponctuelles et supervisez des applications dans des environnements nommés."
locale: "fr"
canonicalId: "omnitron/projects"
canonicalSha256: "437292505b634d78"
---

# Projets et stacks {#projects-and-stacks}

Enregistrez un dépôt une seule fois. Un projet possède ses applications et ses bibliothèques internes ;
une stack sélectionne les applications, l'infrastructure et le placement pour un environnement nommé.
`local`, `test`, `stage` et `prod` sont des noms de stacks ordinaires, pas des projets distincts.
Une stack peut s'exécuter sur une seule machine ou s'étendre sur plusieurs nœuds, en combinant des processus, des conteneurs
et des services externes configurés explicitement.

| Périmètre | Possède | N'implique pas |
| --- | --- | --- |
| Projet | Dépôt, définitions d'applications, bibliothèques internes, configurations de stacks | Un seul serveur ou un seul environnement |
| Stack | Sélection d'applications, surcharges de services, nœuds, politique de déploiement | Un nouveau projet ou une copie du code source |
| Placement | Une application ou un service particulier sur un nœud physique | La propriété de toute la stack |
| Connexion de service | La destination explicite et les identifiants d'un consommateur | L'autorisation de déployer ou d'arrêter le fournisseur |

Conservez le code interne partagé dans des paquets d'espace de travail. Récupérez les bibliothèques versionnées indépendamment
depuis le [registre de paquets Omnitron](../getting-started/package-registry.md) et verrouillez leurs versions. Un clone de développement est une
surcharge locale explicite, et non une dépendance de production envers le système de fichiers d'un autre dépôt.

## Choisir un projet selon sa charge de travail {#choose-a-project}

Omnitron 0.4.15 propose des choix indépendants pour l'automatisation, le stockage et la supervision dans **Projets → Créer un projet**. Choisissez une tâche ci-dessous pour voir la commande CLI correspondante. Exécutez chaque exemple dans son propre répertoire vide.

:::tabs{label="Choisir un projet autonome"}
:::tab{label="Xec" value="xec"}
Utilisez Xec pour une vérification de dépôt à la demande. Le modèle de démarrage possède une seule dépendance d'exécution, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

La commande vérifie les programmes générés avec Node, affiche les noms de fichiers et se termine. Étendez `starter-task.js` avec les traitements que votre vérification doit effectuer.
:::
:::tab{label="Kysera" value="kysera"}
Utilisez Kysera lorsqu'un script doit stocker et récupérer des données. SQLite vous permet de tester l'ensemble du parcours sur votre machine.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

La commande crée `starter_events` dans `starter.sqlite`, insère un événement via l'exécuteur Kysera et le relit par son identifiant. Pour une base de données PostgreSQL ou MySQL existante, sélectionnez `--database postgresql` ou `--database mysql` lors de la création et fournissez `PROJECT_OBSERVATIONS_DATABASE_URL` lors de l'exécution de la commande. Utilisez une base de données dans laquelle l'exemple peut créer une table et écrire une ligne.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Combinez-les pour une tâche devant laisser un résultat durable, comme l'enregistrement du résultat d'une vérification locale.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec vérifie les programmes et appelle la commande de données. La sortie inclut l'identifiant de l'événement enregistré. Chaque nouvel appel écrit une ligne. Le manifeste inclut Xec, l'exécuteur Kysera, Kysely et le pilote SQLite. Ajoutez vos requêtes de rapport et votre planification lorsque la charge de travail l'exige.
:::
:::

Chaque exemple s'exécute jusqu'à son terme et ne déclare aucune stack. Si un processus doit rester en ligne, sélectionnez `--service node` pour un worker simple ou `--service titan` pour le cycle de vie applicatif de Titan. Omnitron déclare alors une stack `dev` et observe la disponibilité du worker. Vous pouvez combiner l'un ou l'autre service avec les mêmes choix d'automatisation et de stockage.

Pour exploiter la tâche via le contrôleur, générez sa définition dans le répertoire du projet avec `npm run --silent pipeline`. Le README généré vous guide à travers la vérification, l'enregistrement, la revue et le démarrage de cette définition exacte. Son exécution et sa sortie apparaissent sous **Pipelines** dans l'espace de travail système. La revue fige le graphe et le répertoire de travail. L'exécution utilise les sources et les dépendances qui s'y trouvent au démarrage de l'exécution.

L'[entretien Studio](./studio.md#try-agent-studio) offre une méthode guidée pour choisir les mêmes capacités et inspecter leurs effets avant de créer des fichiers.

## Importer un projet Xec ou Kysera existant {#bring-an-existing-project}

Depuis le dépôt ou le membre d'espace de travail que vous souhaitez gérer, inspectez les déclarations de paquets détectées, générez la configuration, puis enregistrez le répertoire.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

L'aperçu lit les manifestes de paquets et les membres d'espace de travail npm, Yarn ou pnpm déclarés. L'écriture ajoute uniquement `omnitron.config.ts` avec des champs `apps` et `stacks` vides. Vos scripts, dépendances, fichier de verrouillage et base de données existants conservent leur cycle de vie actuel. Si le dépôt dispose déjà d'une configuration, examinez-la et passez directement à l'enregistrement.

## Commencer avec une seule configuration {#start-with-one-configuration}

Définissez les applications une seule fois dans le fichier `omnitron.config.ts` racine, et décrivez les environnements
dans sa table `stacks`. Enregistrez la racine, puis utilisez la même identité de projet partout :

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Consultez [configuration](./configuration.md), [surcharges d'infrastructure](./infrastructure.md#stack-level-overrides)
et [admission des versions](./releases.md). La promotion d'une version ne crée pas un autre projet.

## Composer des configurations dans un grand dépôt {#compose-configurations-in-a-large-repository}

Un répertoire de configuration maintenu de manière indépendante au sein du même dépôt peut
contribuer des stacks à son propriétaire. Il reste une source de configuration, et non un autre
espace de travail dans le menu des projets. Chaque stack source reçoit un nom explicite et unique dans
le projet propriétaire :

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console expose la même opération via **Projets → Importer des stacks**. Le répertoire
doit se résoudre à l'intérieur du dépôt enregistré ; les liens symboliques ne peuvent pas sortir de cette limite.
Associez toutes les stacks sources configurées et créées par l'utilisateur. Toute collision de noms est refusée.
La configuration est du code de projet exécutable : son importation est une opération d'administration.

Un nouvel appel à `project add` pour un répertoire déjà détenu par un projet enregistré est refusé
et invite à importer ses stacks. Les paramètres du projet affichent les sources de configuration ;
la navigation reste **projet → stack**.

## Consolider un enregistrement plus ancien sans interrompre les applications {#consolidate-an-older-registration-without-interrupting-applications}

Si un sous-répertoire du dépôt était précédemment enregistré sous le nom `sample-research`, rattachez
explicitement son identité d'exécution existante :

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Cette opération supprime atomiquement le projet distinct du catalogue et attribue sa configuration
à `sample`. Elle n'arrête, ne redémarre ni ne renomme aucun processus. Les paramètres de démarrage automatique, les secrets,
les points de contrôle, les identités de journaux/métriques et les enregistrements d'expériences existants conservent leurs
espaces de noms d'origine. Les opérations CLI sur les stacks résolvent les noms publics vers ces espaces de noms.
`omnitron logs sample/research/api` résout la même application que son ancien nom.
Les diagnostics de processus de bas niveau peuvent encore afficher le nom d'exécution conservé.

Les journaux et métriques à l'échelle du projet incluent les sources de configuration détenues ; la sélection d'une
stack les restreint à cette source. Console restaure une sélection enregistrée de l'ancien
enregistrement à l'intérieur du projet propriétaire. La carte d'infrastructure utilise la même propriété.

Le RPC requiert `expectedRevision` ; la CLI et Console fournissent la révision du catalogue qu'elles ont
lue. Une modification concurrente fait échouer l'opération au lieu de l'écraser. La propriété de la configuration
et la suppression de l'ancienne ligne de projet sont validées ensemble dans SQLite avec une durabilité
synchrone FULL. La reprise et l'énumération des sauvegardes de base de données incluent chaque source.

Pour annuler uniquement le changement de propriété, sans revenir sur l'historique plus récent :

```bash
omnitron project configuration detach sample research
```

Cela restaure l'ancien enregistrement autonome et préserve son état d'exécution.
Ne restaurez pas une ancienne base de données complète du démon par-dessus une télémétrie plus récente pour annuler une importation.
Un propriétaire possédant des configurations importées ne peut pas être supprimé tant qu'elles ne sont pas détachées.

## Réutiliser un service au-delà des frontières d'un projet {#reuse-a-service-across-project-boundaries}

Un projet consommateur n'importe pas la configuration du fournisseur et ne partage pas son cycle de vie.
Déclarez une destination externe via `serviceOverrides.external` d'une stack ; associez
les identifiants du consommateur via les mécanismes de secrets du projet. Le fournisseur reste
responsable de son déploiement, de ses données et de sa disponibilité. L'arrêt du consommateur ne doit pas
arrêter ce fournisseur ni supprimer ses données. Utilisez des identifiants distincts à moindre privilège pour
chaque stack consommatrice, avec une version explicite d'API ou de protocole et une politique de compatibilité.

Aujourd'hui, ces connexions sont des points de terminaison explicites. Une surcharge externe désactive le
provisionnement local de ce service ; la topologie signale des preuves de configuration, et non la preuve
d'un trafic réel ou d'un bon état de santé. La découverte de contrats entre projets, la sélection automatique de fournisseurs
et le déploiement tenant compte des consommateurs sont de futures capacités du plan de contrôle, et non
des autorisations impliquées par un point de terminaison ou un nom d'affichage partagé.

Consultez l'[espace de travail topologique](./topology.md) et le
[contrat de plan de contrôle résilient](./resilient-control-plane.md) pour la distinction
entre le placement souhaité, l'état observé et l'exécution admise.


## Vérifier le démarrage d'une stack autonome {#verify-a-standalone-stack-start}

Pour maintenir une stack locale sur du code revu pendant que le clone de développement évolue,
[préparez et sélectionnez une version locale](./releases.md#pin-a-local-stack). Enregistrez la
sélection pour chaque stack. Ses répertoires de travail et ses données persistantes restent
rattachés au projet enregistré.
Un chemin de clone ne prouve pas le mode développement : inspectez l'identité de version
de l'application en cours d'exécution. Consultez [mode développement et version sélectionnée](./releases.md#development-mode-and-a-selected-release)
pour le périmètre actuel de sélection à l'échelle de la stack et le comportement du HMR.

Avant de démarrer une stack locale, ouvrez **Stacks → Diagnostiquer** ou exécutez
`omnitron stack diagnose sample local`. Cette vérification en lecture seule indique qui gère
chaque service et quels prérequis peuvent être vérifiés pendant que les applications sont arrêtées.

Lorsque vous souhaitez démarrer la stack, exécutez `omnitron --json stack start sample local`.
Vérifiez le code de sortie, `data.outcome`, ainsi que les compteurs `data.online` et `data.total`.
Un démarrage partiel renvoie le code de sortie 1. Si la connexion est interrompue, lisez l'état
actuel avant de soumettre un autre démarrage.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Ouvrez la section **Applications** de la stack dans Console ou lisez les lignes **Apps**
dans l'état CLI. **Process** et **Health** sont des colonnes distinctes : des processus en ligne
peuvent avoir échoué aux vérifications métier. Le résumé de santé de la stack identifie les avertissements,
les échecs et les observations manquantes ; les détails conservent l'application et le nœud.
**Prérequis de démarrage** vérifie la configuration et le provisionnement sans rien démarrer.
Consultez [lectures des processus et de l'état de santé](./diagnostics.md#process-health-and-start-prerequisites).

Les déploiements autonomes utilisent le workflow de démarrage ordinaire. Sur un cluster HA
enrôlé, un opérateur restaurant une installation précédemment arrêtée peut
[reprendre sa version vérifiée](#resume-installed-applications).

## Arrêts de pile confirmés {#confirmed-stack-stops}

Dans Console, choisissez **Examiner l'arrêt…** sur une carte de pile ou sa page de détail. Le même inventaire en lecture seule est accessible aux observateurs via `omnitron --json stack stop <project> <stack> --dry-run`. Chaque ligne identifie le nœud, l'enregistrement d'exécution, les applications et les conteneurs. Un propriétaire indisponible ou une liaison source manquante apparaît avec sa raison et empêche la confirmation. L'ouverture ou la fermeture de l'examen ne modifie pas la reprise automatique et ne crée pas d'opération d'arrêt.

Choisissez d'arrêter **les applications et l'infrastructure** (comportement par défaut) ou **les applications uniquement**, en conservant les conteneurs de la pile. Pour cette dernière option, utilisez `--keep-infrastructure` lors de l'examen comme lors de l'exécution :

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Les opérateurs peuvent confirmer l'inventaire examiné dans Console. Pour l'automatisation, transmettez la valeur `data.digest` retournée à la même commande avec `--review <digest>`. Les administrateurs locaux qui préparent une transition d'exécution à froid peuvent également passer `--for-runtime <artifact>` (en conservant l'infrastructure à froid et en maintenant les sauvegardes) et `--backup-window-minutes <1-60>` (`15` par défaut). Le condensat lie le mode choisi ainsi que l'inventaire des applications et des ressources. Toute modification du mode, de la génération de processus, de l'allocation ou de la liste des ressources exige un nouvel examen. Un code de sortie non nul et un condensat nul signifient que l'impact complet n'a pas pu être vérifié. Après une coupure réseau incertaine, inspectez l'état d'arrêt général, local ou `--keep-infrastructure` avec `omnitron stack status <project> <stack>` (en vérifiant `stopOperation`). Pour les arrêts **complets** à distance (sans `--keep-infrastructure`), confirmez l'état avec `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>` ; pour les versions immuables sélectionnées sur des destinataires inscrits, confirmez les lancements avec `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` (voir [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` prépare un plan vérifiant la propriété sur **chaque nœud participant avant d'envoyer le moindre arrêt**. Chaque nœud enregistre une identité d'opération dans son journal SQLite privé, les générations d'applications actuelles et les identifiants immuables des conteneurs Docker. Les plans expirent après dix minutes avant exécution. La préparation n'arrête pas les applications et ne supprime pas les conteneurs.

Une fois admis, le contrôleur désactive durablement la reprise automatique de la pile. Le propriétaire de processus persiste une barrière d'exécution distincte avant de terminer quoi que ce soit. Cette barrière rejette également les redémarrages par observateur, la mise à l'échelle et les démarrages de récupération automatique. Seul un nouveau démarrage explicite de la pile peut la lever, et uniquement une fois l'arrêt précédent confirmé.

Dans le mode par défaut, les applications se terminent avant leur infrastructure. La réconciliation d'infrastructure et le provisionnement déjà admis sont drainés avant la suppression gracieuse des conteneurs. Les volumes Docker sont conservés. Un échec de terminaison de processus empêche la suppression de l'infrastructure sur ce nœud.

Avec `--keep-infrastructure`, l'arrêt des applications et sa barrière d'exécution sont identiques, mais les conteneurs existants, la propriété de l'infrastructure et l'inventaire des cibles distantes demeurent. La version sélectionnée reste inchangée. La reprise automatique des applications est désactivée dans les deux modes : la conservation des conteneurs ne réactive pas les applications après un redémarrage du backend ou du propriétaire. Utilisez un démarrage explicite de la pile une fois la maintenance terminée. Une pile d'applications arrêtée peut donc avoir une infrastructure en cours d'exécution ; inspectez `stack runtime` et les diagnostics d'infrastructure séparément. Les autres piles et les connexions RPC des nœuds restent disponibles.

Le nœud ne renvoie un reçu durable qu'après confirmation de la terminaison des processus, du retrait des services RPC et du résultat demandé pour l'infrastructure : absence de conteneurs pour un arrêt complet, ou mêmes identifiants de conteneurs conservés pour un arrêt des applications uniquement. Un inventaire modifié des conteneurs conservés laisse l'opération non confirmée. Réessayer une identité d'opération réconcilie son reçu ; un ancien reçu ne peut pas acquitter une génération d'application ultérieure. Un délai expiré ou une connexion perdue reste **non confirmé**. Cela ne signifie pas que les applications se sont arrêtées, et cela ne déclenche pas de mécanisme de repli qui tuerait par simple nom d'application, port ou répertoire.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

La réponse inclut `stopOperation` : son identité, sa phase, l'intention validée, les résultats par nœud et les raisons diagnostiques. Console utilise le même état persisté, y compris après un rechargement de la page ou du backend. Un arrêt échoué conserve les ressources nécessaires à la réconciliation ; menez-le à terme avant de lancer un nouveau déploiement. Chaque arrêt utilisateur enregistre le succès ou l'échec dans le journal d'audit.

### Reprendre les applications installées {#resume-installed-applications}

Après qu'un opérateur a confirmé un arrêt signé, le contrôleur élu peut reprendre les mêmes applications installées sur leurs nœuds d'origine. Utilisez **Reprendre les applications installées** dans Console ou exécutez :

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Chaque nœud doit toujours être lié à la pile source et conserver les générations de processus arrêtées ainsi que les artefacts de version vérifiés. L'arrêt doit identifier l'opération exacte de chaque nœud et ne doit avoir supprimé aucun conteneur. Un placement modifié, une capacité propriétaire manquante, un reçu plus ancien sans identifiant d'opération de nœud ou une installation manquante empêche la récupération. Examinez un nouvel arrêt pour remplacer un reçu plus ancien. Utilisez le déploiement lorsqu'une application nécessite une version ou une configuration différente.

Le propriétaire de processus lie la génération d'application, la configuration de lancement, le manifeste, l'archive et l'arborescence installée lors d'un lancement vérifié. Une mise à niveau du backend seule ne peut pas reconstruire ces preuves pour un ancien propriétaire. Les applications Node classiques doivent acquitter leur disponibilité via IPC dans un délai de 30 secondes (par exemple, `process.send?.("ready")`).

La préparation vérifie chaque nœud avant le premier lancement. Chaque propriétaire reprend ses applications dans l'ordre des dépendances. Un nœud ne confirme le succès qu'après les avoir toutes observées en ligne. Le résultat identifie l'opération, les nœuds individuels, les applications observées, l'horodatage et la raison de l'échec. Un acquittement perdu déclenche la lecture du reçu durable du nœud. Le contrôleur arrête la distribution dès la première cible incertaine. La CLI renvoie un code de sortie non nul pour un résultat partiel ou non confirmé.

Utilisez l'état de la pile pour inspecter le champ `resumeOperation` persisté après une déconnexion. Une observation décrit les applications à cet instant précis. Pour connaître l'état de santé actuel, inspectez les placements actifs de la pile et les diagnostics d'application. Après un démarrage partiel, inspectez les nœuds concernés, puis examinez et menez à terme un nouvel arrêt avant toute autre tentative de récupération. La récupération laisse en place la politique de démarrage automatique précédemment désactivée.

### Allocations existantes et déploiement progressif {#existing-allocations-and-rollout}

Les configurations de nœud générées portent `managedOrigin: { project, stack }` et `infrastructureOwnership: 'controller'`. La pile source détient le provisionnement et les migrations ; l'allocation locale générée utilise des connexions résolues explicites et démarre les applications sans inventer une autre pile d'infrastructure. Voir [propriété de l'infrastructure](./infrastructure.md#infrastructure-ownership). L'arrêt distant par le contrôleur comme l'arrêt direct de cette pile locale générée utilisent le même protocole lié à la source, y compris pour son infrastructure. La publication préserve la liaison et refuse d'écraser une allocation détenue par une autre pile. Une allocation existante non liée exige une migration explicite, vérifiée par des preuves ; un nouveau contrôleur ne devine jamais la propriété à partir du nom du projet. Les anciens propriétaires et les nœuds dépourvus de ce protocole doivent être mis à niveau avant que l'arrêt distant confirmé soit disponible. Un destinataire doit confirmer explicitement `keepInfrastructure: true` dans son inventaire/plan et son reçu pour un arrêt des applications uniquement. Un destinataire historique qui ignore ce champ est refusé pendant la préparation, avant qu'aucun nœud ne soit arrêté ; le contrôleur ne substitue jamais silencieusement un arrêt complet. Il s'agit d'un prérequis d'activation, et non d'un mode de compatibilité automatique.

L'espace de noms historique `project/deployed/app` ne prend toujours en charge qu'une seule pile source par projet sur un nœud. Des piles sources concurrentes sur le même nœud nécessitent le modèle d'allocation canonique décrit dans [G09](./release-readiness.md) ; entre-temps, toute collision est refusée. Les destinations de déploiement sont enregistrées durablement avant le début du travail à distance. L'arrêt fusionne ce journal avec la déclaration actuelle et conserve les destinations supprimées entre les redémarrages du contrôleur ; les obligations ne sont effacées qu'après chaque reçu et une révision de journal correspondante. Même le passage d'une déclaration distante à une déclaration locale n'efface pas les obligations distantes. Les déploiements effectués avant l'existence de ce journal exigent un inventaire initial audité ; les sources historiques indisponibles restent des lacunes explicites. L'inventaire Docker doit être lisible sur chaque nœud participant ; un démon Docker indisponible n'est pas interprété comme un inventaire vide. Ces limites maintiennent le jalon du cycle de vie complet ouvert tant que la migration des allocations et la réception du parc ne sont pas validées.
