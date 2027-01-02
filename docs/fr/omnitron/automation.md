---
id: "fr/omnitron/automation"
slug: "/fr/docs/omnitron/automation"
title: "Automatisation Xec"
description: "Rédigez, examinez, exécutez et inspectez des pipelines Xec bornés via Console et la CLI."
locale: "fr"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Automatisation Xec {#xec-automation}

Utilisez **Pipelines** dans Console pour créer une automatisation, examiner son code source et ses cibles, l'exécuter avec des paramètres et inspecter chaque étape. Les définitions appartiennent au démon. Depuis la version 0.4.13, la sélection d'un projet ou d'une pile affiche les définitions dont les étapes de release ou de déploiement le ciblent. Les exécutions utilisent les cibles capturées lors de l'admission. L'espace de travail Omnitron inclut des définitions uniquement shell ainsi que d'anciennes exécutions sans cibles enregistrées. Le backend vérifie l'autorisation de l'opérateur à chaque opération. La CLI appelle le même service `OmnitronPipelines`. Omnitron gère l'autorité, l'état persistant des exécutions et la présentation ; `@xec-sh/ops` gère le graphe d'exécution, les nouvelles tentatives et l'annulation ; `@xec-sh/core` gère l'exécution des processus locaux et SSH.

Cet exécuteur est destiné aux administrateurs de confiance. Un processus enfant distinct empêche un script de bloquer la boucle d'événements JavaScript du démon, mais n'**isole pas** dans un bac à sable son système de fichiers, son réseau ni ses privilèges système. Ne donnez jamais à un agent non fiable le socket local du démon ou cet exécuteur. Consultez la [conception de l'intégration des agents](./agents.md).

Dans Omnitron 0.4.15, l'éditeur de dépendances de Console vous permet de relier les étapes d'un pipeline et de passer en revue leurs prédécesseurs au clavier. Il enregistre les mêmes arêtes `dependsOn` que celles lues par la CLI, et le serveur vérifie le graphe avant son enregistrement. Les critères d'acceptation pour les opérations de workflow supplémentaires et les attentes durables figurent dans le [contrat du runtime de workflow](./workflow-runtime.md).

Pour les événements d'espace disque, les seuils, les notifications locales et la transmission d'une tâche à un membre de Studio, ouvrez **Flows**. Un flux peut demander une révision ou démarrer un pipeline composé uniquement d'étapes release déjà approuvé. [Flux d'événements](./flows.md)

## Première automatisation {#first-automation}

Enregistrez ceci sous `inspect.json`, en remplaçant le répertoire de travail par un répertoire de projet existant :

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

Parmi les commandes de pipeline spécialisées supplémentaires figurent
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` et
`omnitron pipeline qualify-recovery <verifier> <input>` pour la vérification des sauvegardes
et la qualification de la récupération après migration.

`parameters.json` contient un objet JSON, par exemple `{"label":"candidate"}`. Conservez les fichiers de paramètres privés en dehors du contrôle de version. Les valeurs des paramètres circulent en tant que données et sont représentées par `[provided]` dans l'historique des exécutions. Cela ne rend pas pour autant sûre l'impression ou la copie délibérée d'un secret.

Chaque commande de pipeline prend en charge l'option globale `--json` ou `OMNITRON_OUTPUT=json`. Les requêtes réussies émettent un objet `{ok: true, data: ...}` sur stdout ; les requêtes en échec émettent `{ok: false, error: ...}` sur stderr. Une requête de statut pour une exécution échouée, annulée ou interrompue renvoie tout de même son enregistrement, avec le code de sortie 1.

Pour mettre à jour une automatisation existante sans remplacer son identité ni son historique d'exécution, consultez d'abord sa définition et sa `revision` dans `omnitron --json pipeline list`, puis exécutez :

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

La mise à jour compare cette révision à l'intérieur d'une transaction de base de données. Si un autre éditeur a modifié la définition, l'enregistrement échoue sans écraser son travail. Console envoie la révision chargée à l'ouverture de son éditeur et conserve votre brouillon en cas de conflit. Rouvrez la définition actuelle et réconciliez les deux modifications avant d'enregistrer de nouveau. Privilégiez les identifiants lorsque les noms sont ambigus.

## Requêtes durables {#durable-requests}

**Disponible à partir d'Omnitron 0.4.13.**
Mettez à jour le contrôleur et ses clients ensemble avant d'utiliser ces commandes.
Les nouveaux clients requièrent `prepareRun` et `startRun` ; ils ne basculent pas
silencieusement sur le point de terminaison d'exécution non idempotent d'un démon plus ancien.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Utilisez `omnitron pipeline start` pour admettre une requête enregistrée. Générez et conservez
l'UUID avant l'envoi. La préparation enregistre une requête à l'état
`awaiting-review`, liée à la révision de la définition et à un engagement privé à clé
sur ses paramètres. Elle n'exécute aucune commande et n'occupe aucun worker. Lisez
`review.digest` dans cet enregistrement, examinez la définition, puis démarrez le même identifiant
avec ce condensat et les mêmes paramètres. Les valeurs des paramètres sont fournies à nouveau ;
elles ne sont pas copiées dans l'enregistrement d'admission. Un autre administrateur peut l'approuver ;
le reçu distingue `triggeredBy` de `startedBy`.

Console suit la même séquence : **Run → Prepare request → Run automation**.
Fermer la boîte de dialogue conserve la requête en attente dans l'historique. Rouvrez-la avec
**Review request**, ou annulez-la sans démarrer de traitement. MCP expose les mêmes
opérations `pipeline.prepare`, `pipeline.start` et `pipeline.status`. Ceux-ci
restent des outils d'administration, et non un bac à sable pour des agents non fiables.

Une mise à jour conditionnelle en base de données réclame la requête une seule fois. Si une réponse est perdue, interrogez
son identifiant ou répétez `start` avec le même condensat et les mêmes paramètres. Un reçu terminé
reste récupérable après un redémarrage du démon. Répéter une requête avec
un autre pipeline, une autre révision ou un autre jeu de paramètres est rejeté. Une définition modifiée
invalide une révision non démarrée ; préparez une nouvelle requête pour la nouvelle définition.

Les projets de release enregistrés disposent d'une limite de deux exécutions au sein de la limite globale
de huit exécutions du démon. Les pipelines shell et TypeScript sans portée partagent un budget distinct de deux exécutions.
Une révision en attente n'occupe aucun emplacement, ce qui permet à un autre projet de se terminer indépendamment.
Un rejet pour capacité laisse la requête d'origine en attente de révision ; il ne crée pas
de commande de remplacement et ne met pas silencieusement en file d'attente une tâche non bornée.

## Poursuivre un graphe interrompu {#continue-an-interrupted-graph}

Omnitron conserve de manière privée la définition exacte qui a été admise. Modifier
l'automatisation éditable ne modifie pas une exécution existante. Après une interruption :

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` inspecte les preuves côté récepteur ; `omnitron pipeline resume` poursuit un point de contrôle examiné.
`recovery` liste les étapes `completed`, `pending` et `blocked`. Lisez son `digest`
actuel avant de reprendre. Les étapes confirmées ne sont jamais réexécutées. Les étapes sans
enregistrement d'envoi persistant se poursuivent dans le graphe Xec existant. Les opérations shell,
TypeScript et d'entrée compilée déjà démarrées aux effets inconnus bloquent la poursuite ;
il n'existe pas d'opération dangereuse de « succès forcé ». La réconciliation est en lecture seule côté
récepteur et ne met à jour que les preuves locales. Fournissez les paramètres d'origine ;
l'engagement privé enregistré rejette toute valeur différente. Répéter la même reprise
renvoie son reçu existant. Un point de contrôle périmé est rejeté.

Console expose **Inspect remote receipts** et **Continue remaining steps** dans
les détails de l'exécution. MCP utilise `pipeline.reconcile` et `pipeline.resume` avec les mêmes
vérifications de révision et d'autorité. Il s'agit d'une reprise aux frontières d'étapes, et non d'une reprise en plein milieu
de piles JavaScript ou de scripts arbitraires. L'historique des définitions ne fige pas
un répertoire de travail arbitraire. Les étapes release scellées conservent leur vérification distincte
de charge utile. La déduplication prend fin lorsque l'historique terminal est supprimé.

## Réconcilier un déploiement distant {#reconcile-a-remote-deployment}

Une étape de déploiement invoque le cycle de vie habituel des piles de ProjectService, y compris
ses vérifications de release, ses verrous et le transport vers les nœuds. Obtenez le condensat du manifeste de release
et une revue de préservation depuis le workflow normal de la pile avant d'enregistrer cette étape :

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

Remplacez les deux espaces réservés de condensat par les valeurs examinées. La cible doit être une pile
distante ou en cluster. Les surcharges de shell, d'environnement, de répertoire de travail et de nouvelles tentatives sont
interdites : le déploiement natif est responsable de ces mécanismes. Utilisez l'éditeur JSON avancé
ou `pipeline save` ; l'éditeur visuel préserve la cible.

Avant l'envoi, l'exécution persiste son ensemble attendu de nœuds, d'applications et d'artefacts.
Après une réponse perdue, la réconciliation lit des reçus **verified-launch** actualisés
auprès de chaque réplica attendu. Elle vérifie les releases productrice et consommatrice, le manifeste,
l'artefact, les preuves de l'arborescence installée et l'état réel de l'application. Les réplicas manquants,
les placements modifiés, les charges utiles altérées et les nœuds injoignables restent non confirmés.
La release sélectionnée et les fichiers sur disque ne suffisent pas à eux seuls à confirmer un déploiement actif.

Une observation concordante a pour base `observed-target` : la release souhaitée est désormais
en cours d'exécution, mais cela ne prouve pas quelle requête a provoqué son lancement ni que des effets
métier arbitraires ont réussi. La réconciliation ne redéploie jamais. Une fois que chaque reçu
concorde, examinez le nouveau condensat de récupération et poursuivez les étapes dépendantes. L'annulation
arrête les étapes ultérieures et attend qu'une opération native déjà envoyée se stabilise ;
elle n'annule pas le déploiement. L'envoi outbox inter-contrôleurs, la réconciliation arbitraire
de connecteurs et les effets métier exactement une fois restent hors périmètre.

## Étapes et cibles {#steps-and-targets}

| Champ | Signification |
| --- | --- |
| `name` | Clé unique du graphe, de 1 à 80 lettres, chiffres, `_`, `.` ou `-` |
| `kind` | `shell` par défaut ; `xec` pour TypeScript ; `release` pour une entrée compilée épinglée ; `deploy` pour une pile distante examinée ; `build-issuer` comme étape 0 d'un workflow de build épinglé (suivie d'étapes `xec` locales dépendantes sans nouvelles tentatives) |
| `run` | Source shell ou script TypeScript ; absent pour les étapes release/deploy |
| `target` | Release : projet, pile, application, artefact et entrée ; déploiement : projet, pile, ID de release, manifeste et revue de préservation |
| `args` | Étape release uniquement : chaînes d'arguments littérales |
| `cwd` | Répertoire de travail existant ; les imports de modules sont résolus relativement à celui-ci |
| `nodeId` | ID du nœud enregistré ; son omission ou `local` sélectionne la machine locale |
| `dependsOn` | Noms des étapes devant se terminer au préalable |
| `timeout` | Délai maximal d'étape en millisecondes ; cinq minutes par défaut, 24 heures au maximum |
| `retries` | Tentatives supplémentaires, 0–5 ; à n'utiliser qu'avec des opérations répétables |
| `env` | Entrées d'environnement explicites |
| `condition` | Petite expression de paramètre, telle que `params.enabled` ou `params.stage == 'test'` |

Un script Xec reçoit `params`, `$` pour les commandes locales et `$target` pour la cible sélectionnée. TypeScript s'exécute dans un processus enfant local ; sélectionner un nœud distant ne déplace pas cet interpréteur sur le nœud. Utilisez `$target` pour les commandes distantes. Le serveur résout les identifiants SSH depuis le registre des nœuds et le coffre-fort, et exige une clé d'hôte de confiance. Le navigateur ne reçoit jamais d'identifiants.

Les étapes shell reçoivent les paramètres au format JSON via `OMNITRON_PARAMS`. La substitution de source `{{parameter}}` est rejetée. Les conditions non prises en charge ainsi que les déclencheurs cron/webhook sont rejetés plutôt qu'ignorés silencieusement ; cette version prend en charge les déclencheurs manuels. Xec valide l'intégralité du graphe de dépendances avant qu'une quelconque étape ne s'exécute.

À partir d'Omnitron 0.3.5 avec Xec Ops 0.11.4, les étapes shell SSH reçoivent leur environnement déclaré et `OMNITRON_PARAMS`. Les rappels locaux peuvent toujours lire l'environnement du contrôleur. Configurez les identifiants et les chemins sur le nœud qui les possède.

## Exécuter une release épinglée {#execute-a-pinned-release}

Utilisez `kind: 'release'` lorsqu'une opération doit exécuter un membre compilé d'une release d'application installée. La définition épingle un artefact producteur et un point d'entrée relatif au paquet. Omnitron vérifie l'installation sélectionnée et utilise le processus Node du propriétaire d'exécution résident via l'exécuteur Xec existant. La définition ne contient aucun chemin d'installation physique ni aucun chemin d'interpréteur.

Un appelant s'exécutant à son point d'entrée de lancement compilé enregistré peut obtenir l'identité du producteur via l'API d'exécution publique :

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact` enregistre `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` et `frameworkCommit`. Un artefact importé conserve son producteur ; l'exécution enregistre séparément la release consommatrice sélectionnée. Le point d'entrée doit être un membre JavaScript compilé physique de la même fermeture vérifiée. Les arguments sont des éléments littéraux de tableau ; les paramètres restent au format JSON dans `OMNITRON_PARAMS`.

Préparez et sélectionnez la release via le cycle de vie habituel de la pile avant d'admettre le pipeline. L'admission vérifie à nouveau l'installation, l'identité source, la release sélectionnée, la déclaration, l'environnement et la liaison au propriétaire natif avant chaque tentative. Elle n'installe ni ne prépare un artefact manquant, ne provisionne pas l'infrastructure, ne modifie pas la sélection de release et ne démarre pas l'application. Ce contrat prend en charge les piles locales détenues indépendamment ; les cibles de release distantes sont refusées. Il conserve le propriétaire admis pendant l'exécution. Une vérification complète répétée peut être coûteuse pour les fermetures volumineuses.

Utilisez les commandes habituelles d'enregistrement et d'exécution de pipeline ou l'éditeur JSON avancé de Console. L'enregistrement conserve la cible et les arguments. Le changement de propriétaire peut modifier l'installation physique vérifiée sans altérer la définition logique, l'identifiant ou l'historique ; la sélection d'un autre producteur nécessite une mise à jour explicite relue et validée. Les détails de l'exécution affichent, par tentative, l'artefact, l'arborescence installée, l'exécutable, la cible, la durée de vie du propriétaire natif, l'identifiant de processus et l'empreinte d'environnement. Les valeurs d'environnement ne sont pas copiées dans cette preuve.

L'étape de release ne peut pas définir `PATH`, `NODE_OPTIONS` ou `NODE_PATH`. L'application vérifiée fournit ses options Node limitées aux ressources. Les contrôles de chargeur `LD_*` et `DYLD_*` hérités ou déclarés sont refusés ; les chemins de bibliothèques Linux sont dérivés uniquement de la fermeture vérifiée. `cwd` doit être un répertoire physique absolu, et les sorties de l'application doivent être placées en dehors de l'installation immuable.

## Revue et autorité {#review-and-authority}

Chaque méthode publique de pipeline requiert `admin`. L'invocation revalide la session humaine, y compris le rôle actuel de son compte. Les mutations sensibles doivent consigner une intention d'audit avant de prendre effet ; un échec d'écriture d'audit refuse l'opération. Le socket Unix réservé au propriétaire demeure une interface d'administration autorisée par le système d'exploitation.

La revue d'exécution affiche la source, le nom et l'identifiant de la cible, le répertoire de travail, les dépendances, les nouvelles tentatives, la condition et l'environnement. Dépliez chaque étape avant de l'admettre.

La définition porte une `revision` SHA-256. Console soumet la révision affichée pour revue ; la CLI récupère la définition sélectionnée juste avant l'admission. Les appelants RPC directs et MCP doivent fournir `expectedRevision` tant pour l'exécution que pour les mises à jour. Si la source, les cibles, l'environnement ou d'autres champs stockés de la définition ont changé, l'admission échoue avant d'insérer une exécution. Il s'agit d'un contrôle de concurrence optimiste, et non d'un workflow d'approbation distinct à plusieurs personnes.

L'historique par étape enregistre un condensat de la définition admise, l'identifiant de la cible, l'acteur, les tentatives, la chronologie, le résultat et des flux stdout/stderr bornés. Les nouvelles admissions conservent de manière privée la définition sérialisée pour la reprise aux limites d'étape. Elles n'archivent pas de répertoires de travail arbitraires et ne résolvent pas les effets externes inconnus.

## Mettre à niveau les intégrations existantes {#upgrading-existing-integrations}

Passez en revue les définitions enregistrées et leurs appelants lors de la mise à niveau du contrat de pipeline :

- Les noms d'étape sont des identifiants stables de 1 à 80 lettres, chiffres, tirets bas, points ou traits d'union. Mettez à jour les références de dépendance lorsque vous renommez une étape.
- Les appelants RPC directs récupèrent la définition et soumettent sa `revision` comme `expectedRevision`. Avant toute mise à jour, exigez `conditionalUpdates: true` dans cette réponse ; les anciens démons ignorent les champs de requête supplémentaires et ne peuvent pas appliquer de précondition de mise à jour. Un opérateur récurrent doit épingler la révision relue et cesser le déclenchement après un conflit jusqu'à ce que l'opérateur examine la modification ; il ne doit pas accepter automatiquement une définition plus récente.
- Remplacez l'interpolation de source par des paramètres de données et supprimez les descripteurs de déclencheur non pris en charge. Les ordonnanceurs externes existants peuvent continuer à déclencher des exécutions manuelles.
- Les nouvelles intégrations liées à une release utilisent `kind: 'release'` et une identité d'artefact producteur. Le propriétaire résout l'exécutable physique. Les définitions shell existantes qui comparent des chemins absolus ou des valeurs `PATH` générées nécessitent un appelant relu séparément ainsi qu'une mise à jour conditionnelle explicite de la définition ; ce contrat de framework ne les réécrit pas automatiquement.

Validez les définitions mises à jour avant d'activer le déclenchement récurrent. Le réenregistrement d'une définition est distinct de l'exécution de ses étapes de déploiement ou de publication.

Une application récurrente épinglée n'épingle pas automatiquement les programmes lancés par des étapes shell. Empaquetez les points d'entrée ponctuels avec l'application et utilisez une cible de release pour ces membres compilés. Séparez les répertoires de données mutables. Le répartiteur doit exiger la cible, les arguments, l'environnement et la révision relus. Le passage à un autre producteur nécessite une mise à jour conditionnelle explicite de la définition ; il ne doit pas accepter silencieusement un pipeline modifié ni compiler un utilitaire depuis une copie de travail de développement lors d'une exécution en production.

## Progression et échec {#progress-and-failure}

Console affiche l'état de chaque étape, le temps écoulé, le nombre de tentatives, les codes de sortie et les sorties. Ouvrez une exécution pour consulter ses détails ; le tableau d'historique récupère des résumés sans télécharger la sortie de chaque exécution. Un échec d'actualisation est affiché sous forme de données obsolètes. Sur les fenêtres étroites, les détails utilisent toute la zone d'affichage et les longs blocs de code ou de sortie restent confinés dans leur zone de défilement.

`omnitron pipeline cancel <run-id>` enregistre d'abord `cancelling`, envoie un signal aux tâches actives et attend la terminaison de l'exécuteur avant de renvoyer `{ success, status?, unconfirmed? }`. L'annulation n'annule pas les écritures distantes et ne prouve pas qu'un processus distant détaché s'est arrêté ; les étapes dépendantes ne démarrent pas après l'annulation. Si la réponse RPC d'annulation est perdue ou échoue, la CLI et Console se réconcilient en lisant l'exécution d'origine via `getRunStatus` sans réessayer automatiquement (`pipeline cancel` émet `{ runId, outcome: 'unconfirmed', observedStatus }` et se termine avec le code `1`). `pipeline status` ainsi que l'historique et les détails des exécutions dans Console avertissent les opérateurs qu'il convient de vérifier le travail distant sur les exécutions `cancelling`, `cancelled` et `interrupted`. Un redémarrage du démon marque les exécutions inachevées comme `interrupted` ; il ne rejoue jamais les opérations automatiquement. Inspectez les effets externes avant de relancer une exécution interrompue.

Chaque étape distante enregistre durablement `remoteOutcome: 'unconfirmed'` avant son envoi, interrompt les nouvelles tentatives en cas d'incertitude ou d'échec, et ne passe à `remoteOutcome: 'completed'` qu'à la suite d'une sortie confirmée (`exitCode >= 0`, `exitCode === 0` pour `xec`, sans abandon ni signal). `pipeline status` affiche `· remote command <unconfirmed|completed>` pour chaque étape. Les exécutions contenant au moins une étape avec `remoteOutcome === 'unconfirmed'` forcent l'état `interrupted` sur les builds émetteurs, bloquent la poursuite et la reprise d'étape (`completedStep`/`recoverableStep`), et retiennent les reçus `releaseBuild` ainsi que de confirmation de déploiement dans la CLI, Console (`Unconfirmed` dans l'activité de déploiement), `preparationFromRun` et `deploymentConfirmed`.

Les tentatives de release conservent une preuve d'exécution `prepared`, `started`, `completed` ou `unconfirmed`. Si l'exécution a commencé mais que sa liaison ou sa complétion durable ne peut être confirmée, la tentative est `unconfirmed` et les nouvelles tentatives automatiques sont refusées. La reprise marque les tentatives préparées ou démarrées inachevées comme non confirmées tout en préservant les tentatives terminées. L'absence d'accusé de réception de création de processus ne prouve pas qu'aucun effet ne s'est produit. Inspectez les effets avant de relancer explicitement. La preuve du propriétaire est une observation, et non un bail de processus du système d'exploitation ni une garantie d'exécution exactement une fois.

Les groupes de processus locaux et les canaux SSH Xec participent à l'annulation. Une commande qui détache délibérément un processus distant peut survivre à son canal SSH ; la fermeture du canal ne prouve pas que tous les effets de bord distants ont cessé. Utilisez des tâches gérées Omnitron ou un playbook explicitement réversible pour les services de longue durée.

## Propriété SSH et effets incertains {#ssh-ownership-and-uncertain-effects}

Omnitron gère l'autorisation, les identités de nœuds de confiance, l'état durable des opérations, l'audit et la présentation. Xec gère l'authentification SSH, la vérification d'hôte, la réutilisation des connexions, les canaux, SFTP, la redirection et l'annulation. Les applications doivent utiliser l'API et les types publics de Xec plutôt que d'importer sa bibliothèque de transport ou d'ajouter un pool de connexions parallèle.

Xec 0.12 distingue `outcome-unknown` d'un échec de commande connu : la perte d'une réponse après l'envoi ne prouve pas si une opération a été exécutée ou non. La frontière d'exécution refuse la relecture automatique et expose `recoverable: false`. Inspectez l'effet distant ou réconciliez un reçu d'opération avant toute nouvelle tentative explicite. Une interruption SFTP peut laisser une destination partielle ; les assistants de téléversement et de téléchargement ne constituent pas des transactions de déploiement atomiques. Le modèle d'opérations durables d'Omnitron doit préserver cette distinction aussi bien dans la CLI que dans Console.

La [liste de contrôle de release](./release-readiness.md) distingue ce candidat source vérifié du comportement de la flotte installée. La publication des dépendances et l'activation coordonnée demeurent des étapes distinctes. Les applications existantes n'ont pas besoin d'une dépendance directe de transport SSH.

## Limites de ressources {#resource-bounds}

| Ressource | Limite |
| --- | --- |
| Étapes par définition | 32 |
| Exécutions actives par démon | 8 |
| Étapes simultanées par exécution | 4 |
| Source par étape | 128 Kio |
| Paramètres | 64 valeurs JSON scalaires, 16 Kio au total |
| Sortie stdout/stderr conservée | 32 Kio par flux et par étape |
| Requête d'historique | Au plus 200 résumés |

La persistance des sorties est régulée et attendue, appliquant une contre-pression au lieu de déclencher des écritures non bornées en base de données. Le flux SSH de Xec respecte la contre-pression en écriture et évite une seconde capture non bornée. L'historique signale explicitement toute troncature. Les valeurs connues de paramètres ou d'identifiants ainsi que les blocs de clés privées sont masqués ; ce masquage fonctionne au mieux et ne remplace pas l'isolation des secrets.

Le démon expose des compteurs d'exécutions et des histogrammes de durée à étiquettes bornées via le chemin de métriques Titan existant. Le code, les paramètres utilisateur et les identifiants d'exécution ne sont pas des étiquettes de métriques. Consultez [Observabilité](./observability.md) pour interroger les signaux et [Accès à Console](./access.md) pour les autorisations effectives.
