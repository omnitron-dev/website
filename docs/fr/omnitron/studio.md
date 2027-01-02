---
id: "fr/omnitron/studio"
slug: "/fr/docs/omnitron/studio"
title: "Agent Studio et automatisation"
description: "Créez une équipe avec un modèle principal, connectez des adaptateurs locaux, partagez le travail et examinez en direct les propositions d'automatisation dans l'éditeur de flux."
locale: "fr"
canonicalId: "omnitron/studio"
canonicalSha256: "66d632bab9451b8b"
---

# Agent Studio et automatisation {#agent-studio-and-automation}

:::info{title="Disponibilité"}
Omnitron 0.4.15 inclut les salons d'équipe, les connecteurs d'abonnement locaux, l'éditeur visuel de flux et les modèles de démarrage de projet que vous pouvez examiner avant leur création. La délégation d'agents entre contrôleurs, les clients mobiles natifs et les opérations sur les appareils sont des objectifs de conception. [Notes de version](../community/changelog.md)
:::

Le point d'entrée `@omnitron-dev/omnitron/studio/mcp` expose `openStudioMcp` pour un point de terminaison d'outil local limité à un tour. Le connecteur fournit la fonction d'invocation et le signal d'abandon. Le salon et son tour délégué déterminent quelles requêtes sont autorisées. [Index de l'API](../reference/api-index.mdx)

## Travailler en équipe {#team-room}

Ouvrez **Agent Studio → Nouvelle équipe** dans l'espace de travail du projet. Donnez un nom au salon. Sélectionnez un modèle principal prenant en charge les outils de salon et choisissez les autres fournisseurs autorisés à participer. Définissez un nombre maximal de membres, un nombre maximal de délégations et un palier de coût. Vous pouvez inspecter l'équipe vide avant d'envoyer le premier message.

Connectez un adaptateur installé avec `omnitron studio connect <project> --account <id> --provider <name>`. Studio affiche la commande correspondant au compte et à l'espace de travail sélectionnés. Exécutez `omnitron studio doctor` sur le contrôleur pour vérifier leur disponibilité. Codex et les installations Claude Code prises en charge et connectées peuvent diriger un salon. Antigravity peut accomplir une tâche assignée à l'aide de son adaptateur strict sans interface graphique. La vérification Kimi intégrée indique si une installation est disponible. L'exécution de Kimi dans un salon nécessite un connecteur qualifié pour cette installation.

Pour connecter votre propre service d'inférence, exécutez un connecteur sur le contrôleur sous l'autorité de son administrateur. Le connecteur appelle `OmnitronStudio.connectAdapter` et publie ses modèles pour un compte Console et un projet donnés sous un nom tel que `example.org/research`. Sélectionnez-le comme modèle principal lorsqu'il fournit des outils de salon, ou activez-le sous **Limites de l'équipe → Adaptateurs autorisés** avant de lui assigner du travail. Les équipes existantes conservent leurs fournisseurs approuvés à mesure que de nouveaux connecteurs arrivent.

| Vous souhaitez | Où effectuer l'action | Ce que vous pouvez vérifier |
| --- | --- | --- |
| Envoyer une question à un membre | Sélectionner le destinataire dans **Discussion** | Le journal indique l'expéditeur, le destinataire et le résultat du fournisseur |
| Répartir le travail entre deux modèles | **Membres → Ajouter un membre**, puis **Tâches**, ou demander au modèle principal de déléguer | Les tâches assignées indépendantes, leur état et les résultats renvoyés |
| Conserver une contrainte convenue | **Mémoire → Ajouter une note** | L'auteur et la révision, y compris un conflit si quelqu'un a modifié la note en premier |
| Transformer une suggestion en automatisation | **Flux → Ouvrir dans l'éditeur de flux** | L'espace de travail d'origine, le graphe modifiable, l'événement exemple et les remises proposées |

Un modèle principal peut consulter les catalogues de modèles connectés et demander au contrôleur de solliciter un spécialiste qualifié. Le choix du modèle respecte les limites de fournisseurs et de prix du salon. Le nom de modèle publié par un connecteur ne donne à lui seul aucune information sur son coût ou sa compétence. Lorsque les agents assignés ont terminé, leurs résultats deviennent accessibles au modèle principal pour une synthèse dans sa conversation d'origine auprès du fournisseur.

Les coéquipiers peuvent lire les tours et les notes explicitement partagés. Les abonnements locaux, les conversations auprès des fournisseurs et la session de l'opérateur restent privés. Pour transmettre une proposition à un autre administrateur, choisissez **Soumettre pour examen par un administrateur** dans le salon et copiez le lien d'examen. Il ouvre le graphe partagé dans l'espace de travail du projet. L'administrateur peut inspecter ses paramètres et ses effets sur un exemple avant l'activation. [Construire un flux d'espace disque](./flows.md)

### CLI du connecteur local, politique de modèles et adaptateurs personnalisés {#studio-cli-and-model-policy}

Inspectez les CLI de fournisseurs installées et connectez un adaptateur d'abonnement local depuis l'hôte du contrôleur :

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Limites de concurrence et de charge utile :** `--jobs` accepte `1–8` tours simultanés
  (par défaut `1` actif ; `16` tours en attente au total par connecteur, en comptant à la fois
  ceux en cours d'exécution et ceux en file d'attente). Les messages individuels et les extraits
  de texte joints sont limités à `32 KiB`. Les tours interrompus exposent des contrôles explicites :
  **Arrêter le tour**, **Réessayer la même requête** et **Retirer la requête**.
- **Responsabilités et politique de sélection des modèles :** chaque tâche assignée dans Studio
  déclare une responsabilité — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`) ou `operator` (`general`/`reasoning`).
  Celles-ci déterminent le livrable attendu (`analysis`, `patch`, `review`,
  `runbook`) et ne remplacent jamais le RBAC d'Omnitron. Les assistants partagés utilisables
  dans le navigateur et exportés depuis `@omnitron-dev/omnitron/dto/services`
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  exigent un plafond explicite `maxPrice` ou `maxCostTier` pour la sélection
  automatique, départagent les égalités par identifiant de modèle selon l'ordre des points de code,
  conservent les compteurs de jetons ou de frais manquants à `null` (jamais `0`) et refusent tout repli silencieux lors d'une nouvelle tentative.
- **Adaptateurs de fournisseurs personnalisés :** un processus administrateur local se connecte via
  `UnixSocketTransport`, enregistre jusqu'à `32` fournisseurs connectés par espace de travail Studio
  (délimité par compte, projet et répertoire) sous un identifiant de fournisseur avec espace de noms
  (tel que `example.org/research`), et exécute la boucle
  `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` sur `OmnitronStudio`, tout en servant des outils limités à un tour via
  `openStudioMcp` → `OmnitronStudio.teamTool`.

## Essayer Agent Studio {#try-agent-studio}

1. Ouvrez **Espace de travail → Agent Studio** en tant qu'opérateur ou administrateur. Sélectionnez Codex ou Antigravity. Sous **Détails de connexion**, copiez la commande de connexion et exécutez-la sur l'hôte du démon avec l'utilisateur système propriétaire de l'abonnement. Laissez ce processus en cours d'exécution.
2. Choisissez **Planifier un projet** dans l'espace de travail système. Décrivez le travail et un résultat que vous pourriez observer. Par exemple : « Enregistrer le résultat d'une vérification locale afin de pouvoir l'inspecter demain. » L'analyste demande les détails manquants, par exemple si la vérification s'exécute à la demande ou nécessite un service résident.
3. Ouvrez **Examiner le modèle de démarrage du projet** lorsque la recommandation est prête. Le formulaire affiche l'espace de travail de destination, les dépendances exactes, les commandes, les effets et les fichiers source. Vous pouvez modifier n'importe quelle sélection. Le serveur génère un nouvel examen lorsque le plan change.
4. Un administrateur peut sélectionner **Créer le projet** pour écrire et enregistrer les fichiers examinés. Le README généré indique les commandes d'installation et de premier lancement. Le même formulaire est disponible directement dans **Projets**.

Pour un projet enregistré existant, sélectionnez son espace de travail et ouvrez-y une conversation. Le connecteur découvre les modèles à partir de la CLI du fournisseur installée. Choisissez un modèle explicitement ou fournissez une politique qualifiée pour un routage automatique selon la tâche et le budget. Chaque tour terminé enregistre les nombres de jetons signalés par le fournisseur. Un répertoire de travail temporaire privé sépare la conversation des fichiers du projet. **Joindre du texte** ajoute le texte sélectionné à l'invite modifiable. Le fournisseur reçoit le texte soumis via le compte de l'abonné.

[Choisir Xec, Kysera et un service](./projects.md#choose-a-project) explique exactement ce que chaque modèle de démarrage exécute.

## Envoyer un flux à un autre contrôleur pour examen {#peer-flow-review}

Omnitron 0.4.15 inclut ce flux de travail. Les deux contrôleurs doivent héberger **Flux**, et le contrôleur émetteur doit avoir enrôlé le destinataire et approuvé sa clé d'hôte SSH.

Le transfert accepte les graphes enregistrés jusqu'à 64 KiB contenant des nœuds **Entrée manuelle** et **Notification locale**. Il partage le nom du flux, les nœuds, le texte de notification et les connexions. Les messages Studio, la mémoire et les identifiants des fournisseurs restent sur le contrôleur d'origine. Pour une proposition Studio privée, utilisez d'abord **Soumettre pour examen par un administrateur** afin qu'un administrateur local puisse ouvrir la révision enregistrée.

1. **Administrateur émetteur.** Ouvrez le flux enregistré dans son projet et choisissez **Partager avec un contrôleur**. Sélectionnez le nœud destinataire, examinez le graphe, puis choisissez **Préparer une offre publique**. Transmettez l'offre publique à l'administrateur destinataire par votre canal habituel.
2. **Administrateur destinataire.** Ouvrez **Flux** dans le projet portant le même nom et sélectionnez la même pile si la source en utilise une. Choisissez **Recevoir un flux**, collez l'offre et vérifiez l'identifiant de transfert, l'enregistrement source et l'empreinte du graphe avec l'expéditeur. Choisissez **Émettre une invitation** et renvoyez l'invitation publique. Elle est valable dix minutes et peut être retirée avec **Révoquer l'invitation** jusqu'à l'arrivée du brouillon.
3. **Administrateur émetteur.** Collez l'invitation, vérifiez l'enregistrement destinataire et choisissez **Envoyer le graphe examiné**. L'expéditeur vérifie l'installation émettrice sur la connexion Netron authentifiée avant d'envoyer le graphe chiffré. Chaque côté vérifie son propre enregistrement de projet.
4. **Administrateur destinataire.** Utilisez l'offre d'origine avec **Vérifier le transfert entrant**, puis **Ouvrir le brouillon reçu**. La destination enregistre conjointement un brouillon inactif et son reçu. Prévisualisez le graphe et approuvez séparément l'activation dans une session locale. Chaque contrôleur peut désormais modifier et exploiter sa propre copie indépendamment.

Si la réponse est perdue, rouvrez le flux enregistré d'origine, sélectionnez le même nœud, collez l'invitation d'origine et choisissez **Vérifier le reçu**. Une fois accepté, un transfert renvoie l'identifiant et la révision de son premier brouillon de destination malgré les redémarrages, l'expiration de l'invitation et les modifications ultérieures. Si la remise n'est toujours pas confirmée, conservez l'invitation d'origine pour la vérification suivante. Une invitation inutilisée révoquée ou expirée nécessite une nouvelle offre.

## Flux de travail et leurs limites actuelles {#the-everyday-experience}

| Flux de travail | Disponible dans la version 0.4.15 | Ce qui reste à implémenter |
| --- | --- | --- |
| Démarrer un projet | Discuter des besoins, inspecter les fichiers et dépendances du modèle de démarrage et approuver la création dans Projets | Modifications par un agent dans un répertoire de travail isolé avec acceptation indépendante |
| Modifier un projet existant | Ouvrir son salon Studio, joindre du texte sélectionné, assigner un réviseur et enregistrer le résultat | Application d'un correctif proposé par un agent à l'arbre de travail |
| Automatiser une opération | Dessiner un graphe, prévisualiser un exemple, examiner la révision et suivre les reçus de remise | Modification et activation du graphe d'un autre contrôleur depuis le même éditeur |
| Observer un maillage | Sélectionner un nœud enrôlé et un point de montage, observer l'espace libre et inspecter les lacunes après reconnexion | Rejeu des échantillons qui n'ont jamais été reçus par le contrôleur de surveillance |
| Travailler depuis un téléphone | Utiliser la Console adaptative pour suivre les tâches et examiner les propositions | Clients mobiles natifs et opérations consenties sur l'appareil |

## Fondations et travail restant {#implementation-baseline}

Analysé par rapport à [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
et [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
le 16 novembre 2026. Le tableau décrit cette implémentation historique. Les visites guidées ci-dessus décrivent les salons d'équipe, le MCP à portée de tour et la boîte de réception persistante des flux publiés ultérieurement.

| Implémentation existante | Réutilisation | Écart avant le déploiement de cette conception |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) et Xec Pipeline | Validation de graphe, exécution, annulation, vérifications de révision et enregistrements d'exécution | Déclencheurs manuels uniquement ; un redémarrage marque le travail inachevé comme interrompu ; ce n'est pas un moteur de workflow arbitraire durable |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Transmission de données, ordonnancement des dépendances et portées de commande détenues | L'état des tâches est conservé en mémoire ; les callbacks JavaScript ne sont pas automatiquement rejouables |
| Opérations de publication et de sauvegarde Omnitron | Plans délimités, identités d'artefacts, journaux d'opérations sélectionnés et réconciliation | Aucun contrat universel « exactement une fois » (exactly-once) pour des effets externes arbitraires |
| Netron, Titan et Access | Primitives de communication, de cycle de vie, de principal et de politique | Délégation d'agent à portée d'exécution et application des règles à chaque frontière d'outil |
| [Pont MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Outils d'opérateur locaux existants | Le cycle de vie du protocole, la validation, l'annulation et la concurrence bornée doivent être qualifiés avant toute utilisation comme courtier d'agents restreint |
| Prism et Lumen | Interface utilisateur partagée, documentation interactive, recherche locale et publication statique | Moteurs de rendu mobiles natifs et création visuelle pour des opérations de workflow supplémentaires |

À cette révision, le pont MCP annonce un protocole et une version antérieurs fixes, envoie lui-même la notification d'initialisation et ignore les notifications d'annulation. L'accès opérateur local existant ne doit pas être représenté comme une identité d'agent en bac à sable. La [conception de la sécurité des agents](./agents.md) reste l'autorité pour la délégation et l'isolation ; ce document ajoute la sémantique de création, de fédération et de workflow sans définir un second système de permissions.

## Références de coordination et d'automatisation {#reference-systems}

| Référence | Apport de conception utile | Décision d'Omnitron |
| --- | --- | --- |
| [Architecture T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Espaces de travail détenus par le serveur, état client partagé, intention transactionnelle et gestion des effets | Conserver ces frontières ; utiliser Netron/Titan et le modèle d'opérations existant |
| [Runtime de connexion T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Un cycle de vie de connexion par environnement ; séparer la santé du transport de la fraîcheur des données | Placer la synchronisation partagée dans la couche cliente Netron, et non dans les vues individuelles |
| [Impeccable](https://impeccable.style/docs/) | Contexte produit, contexte de système de conception, critique ciblée et vérifications de conception déterministes | Recommandations qualité versionnées intégrées et vérifications indépendantes ; la critique subjective reste étiquetée comme un jugement |
| [Équipes Claude Code](https://code.claude.com/docs/en/agent-teams) | Un responsable, des coéquipiers nommés, une liste de tâches et des messages adressés | Chaque membre du salon peut utiliser un adaptateur local différent et une conversation fournisseur distincte |
| [Orchestration d'agents OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Un gestionnaire peut conserver la responsabilité pendant que des spécialistes travaillent | Regrouper les résultats d'un groupe d'attribution dans un suivi unique pour le même responsable |
| [Équipes à sélecteur AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) et [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Sélection de rôles et terminaison explicite | Lier la participation à des catalogues vérifiés et borner le travail enfant par requête d'opérateur |
| [Concepts Node-RED](https://nodered.org/docs/user-guide/concepts) | Flux pilotés par messages, sous-flux réutilisables et composition compréhensible | Ports typés et politique explicite de persistance, de contre-pression et d'effets |
| [Mode file d'attente n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Séparation entre l'entrée, le travail en file d'attente et les workers | Files de projet bornées et admission explicite ; l'exécution reste dans Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Étapes d'agent explicites, état du flux et décisions humaines | Les étapes d'agent utilisent le même contrat de tâche et le même vérificateur que les autres points d'entrée |
| [Exécution Temporal](https://docs.temporal.io/workflow-execution) et [actions Restate](https://docs.restate.dev/foundations/actions) | Transitions d'état durables et résultats externes enregistrés | Adopter une sémantique de durabilité explicite, sans ajouter silencieusement un autre service d'exécution |

T3 Code dispose de véritables [clients mobiles Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
et d'un [shell de bureau Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Ses [statistiques produit](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
et sa [frontière de système de fichiers du compte serveur](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
ne constituent pas les valeurs par défaut proposées ici. L'espace de travail d'un agent Omnitron doit être isolé
du compte du contrôleur et des autres projets. Aucun service d'analyse tiers n'est
requis par cette conception.

Il s'agit d'études de référence, et non de dépendances sélectionnées pour être copiées. T3 Code est
[sous licence MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
La [licence Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
et les mentions d'Impeccable s'appliquent aux éléments réutilisés. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
et [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) présentent des
frontières de licence qui diffèrent selon les composants. Toute réutilisation de code nécessite un
examen de licence par fichier et la conservation des mentions.

## Un seul chemin d'exécution {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| Couche | Responsabilité unique |
| --- | --- |
| Netron | Transport typé, requêtes authentifiées, abonnements et contre-pression ; les protocoles externes sont adaptés en périphérie |
| Titan et Access | Cycle de vie des services, propagation du principal et évaluation partagée des politiques |
| Xec Core/Ops | Portées d'exécution, annulation, cibles, validation de graphe et primitives réutilisables d'exécution de workflow |
| Omnitron | Projets, placement, admission de tâches, orchestration durable, reçus d'opérations et réconciliation spécifique au domaine |
| Prism | Contrôles d'atelier cohérents, édition de graphe, surfaces de revue, accessibilité et jetons de conception partagés |
| Lumen | Documentation versionnée pour humains et agents, exemples et recommandations d'ingénierie |
| Base de données Kysera/Titan | Dépôts transactionnels et évolution de schéma ; aucune seconde couche de persistance ad hoc |

Conservez les opérations de graphe déterministes et la sémantique de tâche portable dans Xec.
Omnitron fournit à ce moteur la persistance ainsi que les adaptateurs de principal et de ressources.
N'implémentez pas un ordonnanceur de tentatives pour le canevas, un autre pour les agents et un
troisième pour la CLI. N'interprétez pas un script Xec arbitraire comme un workflow rejouable en toute
sécurité : il s'agit d'une activité explicite dotée d'effets déclarés.

## Tâche, exécution, tentative et effet {#task-run-attempt-and-effect}

Une **tâche** détient le résultat souhaité et le contrat d'acceptation. Une **exécution** fige un
plan, un instantané source, une politique et un budget. Une **tentative** correspond à une exécution d'une
étape. Un **effet** identifie un changement externe prévu à travers les nouvelles tentatives.
Une conversation fournisseur est rattachée à une exécution ; elle ne constitue pas l'état faisant autorité de l'exécution.

Persistez la déduplication des commandes, les vérifications de révision attendue, la transition d'état et
l'intention d'outbox dans une seule transaction. Un worker réclame un élément d'outbox sous un bail
et une génération d'isolation (fencing). Une commande dupliquée ayant la même portée d'acteur et le même
condensat de charge utile renvoie son reçu d'origine ; le même identifiant accompagné d'une charge utile
différente est rejeté. N'effectuez jamais d'entrées/sorties externes à l'intérieur de cette transaction.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

Une annulation demandée n'est pas une annulation achevée. La compensation est une nouvelle opération
autorisée dotée de son propre résultat ; elle n'efface pas l'historique d'origine.
Restaurer le code source n'annule pas un e-mail, un paiement ni une migration de base de données.
La reprise doit inspecter le reçu du destinataire avant de retenter un effet non confirmé.
Sans prise en charge de l'idempotence ou de la réconciliation, arrêtez-vous pour demander une
décision plutôt que de promettre une exécution exactement une fois.

## Enregistrements durables et frontières de protocole {#durable-records}

Les éléments suivants sont des enregistrements sémantiques proposés, et non encore des types SDK exportés. Définissez
les schémas d'exécution une seule fois et dérivez-en les DTO TypeScript, les formulaires CLI, les formulaires Console et
les adaptateurs de protocoles externes.

| Enregistrement | Identité et liaisons requises |
| --- | --- |
| Contrat de tâche | Identifiant de tâche, principal responsable, révision des exigences, révision d'acceptation, espace de travail et politique de données |
| Plan d'exécution | Identifiant d'exécution, révision de tâche, condensats de source/artefact, étapes typées, cibles, révision de politique et réservation budgétaire |
| Attribution (Grant) | Émetteur, sujet, audience, délégation parente, opérations/ressources autorisées, expiration et génération de révocation |
| Décision | Condensat du plan, acteur, décision, expiration, nonce à usage unique et séparation requise des tâches |
| Intention d'effet | Identifiants d'exécution/étape/tentative, identifiant d'effet stable, destinataire, condensat d'entrée et classe de rejeu |
| Reçu | Identifiant d'effet, identité du destinataire, génération d'autorité, résultat observé et références de preuve |
| Événement | Identifiant de flux, séquence ordonnée, version de schéma, identifiants de causalité/corrélation et référence de charge utile bornée |
| Preuve | Identifiant de critère, identité/version du vérificateur, condensats d'artefact/environnement, résultat, complétude et références aux artefacts conservés |

Un reçu ne peut pas prouver davantage que ce que son destinataire a observé. Utilisez des résultats distincts
pour accepté, démarré, réussi, échoué, annulé et non confirmé. Ne réduisez jamais
un délai d'attente expiré ou une réponse perdue à un échec sans effet. Les entiers sérialisés,
les unités de temps et les champs absents ou inconnus disposent de schémas explicites. Préservez les erreurs
structurées et les diagnostics bornés sans envoyer de secrets au client.

Le protocole initial nécessite les opérations d'inspection, de validation, de préparation, d'admission, d'observation, d'annulation,
de réconciliation et de compensation. Les méthodes en lecture seule ne démarrent aucun travail.
La préparation renvoie les effets exacts et les exigences non résolues. L'admission compare
atomiquement le condensat examiné avec les révisions pertinentes actuelles. La réconciliation
interroge l'opération existante ; elle ne crée pas secrètement une autre exécution.

Persistez l'état des tâches et exécutions, les décisions, les reçus de commandes et les effets en attente via
l'abstraction de base de données existante. Des baux de ressources et des contraintes d'unicité
protègent l'admission concurrente. Conservez les journaux volumineux, médias et artefacts hors des
lignes d'état chaudes ; stockez des références contrôlées accompagnées de métadonnées de rétention et d'accès.
La réservation budgétaire est transactionnelle à travers l'arbre des tâches et restituée lors de
l'achèvement confirmé, et non sur l'estimation d'un agent. Réservez de la capacité pour la reprise
et les diagnostics afin que des workers surchargés ne puissent pas bloquer leur propre annulation.

Les abonnements reprennent à partir d'une séquence par flux et disposent de tampons bornés.
Lorsque l'historique a été compacté, renvoyez une frontière d'instantané explicite ; un client
ne doit pas fusionner un rejeu incomplet dans une projection plus récente. Les sauvegardes de base de données,
les restaurations et le compactage d'historique doivent préserver les attributions actives, les effets en cours
et la déduplication des commandes pendant toute leur durée de rétention annoncée.

## Les programmes visuels et le code source forment un même artefact {#visual-programs-and-source}

Utilisez une seule représentation intermédiaire versionnée et validée par schéma pour le sous-ensemble portable de workflows. Elle contient des identifiants de nœuds stables, des ports d'entrée/sortie typés, des arêtes de dépendance, la classe d'effet, les références cibles, les délais d'expiration, la politique de nouvelle tentative et de compensation, les versions d'artefacts et les besoins bornés en ressources. Les coordonnées sur le canevas sont des métadonnées de présentation, pas une sémantique exécutable.

Une déclaration TypeScript générée pour ce sous-ensemble et l'éditeur visuel doivent effectuer des allers-retours via cette même représentation sans perte sémantique. Le TypeScript arbitraire reste une activité de code épinglée dotée d'entrées et de sorties explicites ; il n'est pas décompilé silencieusement en un graphe modifiable. Les constructions non prises en charge sont affichées comme telles, jamais approximées.

Nœuds initiaux : entrée, transformation typée, branchement, map parallèle bornée, tâche Xec, opération Netron, tâche d'agent, vérification, décision humaine, minuteur et sortie. Les boucles exigent un budget d'itérations ou de temps. Les sémantiques de jointure distinguent tous les résultats, le premier résultat réussi et le quorum. Les arêtes d'échec et d'annulation sont explicites. Les secrets utilisent des références résolues côté serveur, jamais des champs texte du canevas.

Une révision de flux est immuable une fois admise. Toute modification crée une nouvelle révision. Les exécutions actives conservent leur définition épinglée. La mise à niveau ou la migration d'une exécution en attente est une opération soumise à revue, accompagnée de contrôles de compatibilité du schéma d'état. Les futurs déclencheurs cron, webhook et événementiels exigent des curseurs durables, une déduplication, une politique de raté de déclenchement, un comportement défini pour les fuseaux horaires et le passage à l'heure d'été/d'hiver ainsi qu'une gestion de la surcharge avant leur mise en production.

L'éditeur fournit une liste d'étapes accessible au clavier équivalente au canevas, des erreurs de connexion typées, l'annulation/rétablissement, des diffs lisibles et des preuves par étape. Les grands graphes chargent les détails à la demande. Sur mobile, l'interface permet initialement d'inspecter et de contrôler les exécutions ; un petit écran n'est pas contraint de reproduire un canevas de bureau.

La [conception du runtime d'automatisation](./workflow-runtime.md) spécifie la sémantique des données et du contrôle, les contrats des connecteurs, l'ordonnancement, le débogage et les scénarios comparatifs d'acceptation pour cette représentation partagée.

## La fédération d'agents suit l'autorité humaine {#agent-federation}

Chaque tâche possède un humain responsable ou un principal de service explicitement administré. Un agent ne peut créer une tâche enfant que dans le cadre d'une autorisation délégable. L'enfant reçoit l'intersection de l'autorité actuelle du parent, de la politique du projet, des destinations autorisées, du périmètre d'exécution, de l'expiration et du budget restant. La délégation ne peut ni accroître les permissions, ni réinitialiser les budgets, ni masquer la filiation.

Chaque domaine de confiance valide sa propre admission. Les messages signés lient l'expéditeur, le destinataire, les identifiants de tâche et d'exécution, le condensat de la charge utile, le nonce et l'expiration. L'annonce de capacités d'un nœud distant décrit une compatibilité ; ce n'est pas une autorisation d'accès. Les nœuds enrôlés épinglent leur identité et maintiennent une protection contre le rejeu. Le comportement en cas de révocation et de partition réseau est explicite : les nouvelles mutations exigent une autorité actuellement recevable ; les effets déjà admis exigent un confinement borné.

La concurrence s'applique par espace de travail, stack ou autre ressource concernée. Les projets indépendants progressent en parallèle. Deux agents ne peuvent pas promouvoir simultanément des révisions conflictuelles d'un même projet. Ordonnez les verrous de manière cohérente et utilisez un compare-and-set lors de la validation ; la contention dans la file d'attente doit être visible. Un projet bloqué ne doit pas retenir un verrou de publication à l'échelle de toute la flotte.

MCP expose des outils, [ACP](https://agentclientprotocol.com/get-started/introduction) adapte les agents de codage, et [A2A](https://a2a-protocol.org/latest/specification/) peut assurer l'interopérabilité de tâches externes. Ils se terminent sur un adaptateur conscient des politiques. La communication interne reste assurée par Netron. Les jetons de fournisseur, les sessions de transport et les capacités Omnitron sont des justificatifs distincts ; aucun n'est transmis en remplacement d'un autre.

## La confidentialité appartient à chaque arête {#privacy-on-each-edge}

Le code source, les journaux, les captures d'écran, le contexte du modèle et les artefacts générés portent un propriétaire, une classification et des destinations autorisées. La même politique s'applique aux appels de modèles, à la délégation d'agents, au téléversement d'artefacts, aux prévisualisations et aux exports pour le support. Les résumés dérivés conservent les restrictions de la source, sauf si une opération autorisée d'expurgation ou de déclassification établit une nouvelle forme autorisée.

Les modèles locaux et l'inférence hébergée en privé sont des cibles de premier plan. Un modèle cloud est un choix délibéré de sortie réseau affichant le fournisseur, le point de terminaison et le périmètre du contenu. La défaillance d'un modèle local n'exporte jamais silencieusement sa tâche vers un fournisseur cloud. La sortie d'un modèle n'est pas fiable, même lorsque l'inférence est locale.

Les workers d'agents reçoivent un espace de travail délimité et des outils fournis par un courtier, jamais le socket Unix du démon, le socket Docker, le répertoire personnel de l'hôte ni le magasin d'identifiants hérité. Un accès shell sans restriction sous le compte du contrôleur contourne les permissions logiques des projets. Interdisez les montages de l'hôte et les sorties réseau non déclarées dans l'environnement réel du worker ; testez les chemins d'évasion via liens symboliques, processus enfants et réseau. La prise en charge de l'isolation par le système d'exploitation et les conteneurs doit être signalée par plateforme.

## Web, bureau et mobile {#clients-and-devices}

Partagez les schémas de protocole, la synchronisation, l'état normalisé du domaine, les identifiants de commande et la sémantique d'erreur. Attribuez à chaque environnement un propriétaire de connexion unique avec des tentatives bornées et une reprise par rejeu ou instantané. Les clients affichent séparément l'état de la connexion et la fraîcheur des données. Changer d'environnement ne bascule jamais silencieusement vers un autre nœud.

Le Web et le bureau utilisent Prism/MUI. Un moteur de rendu mobile natif doit partager les jetons et les contrats d'interaction de Prism tout en utilisant des contrôles natifs de la plateforme ; les composants DOM de MUI ne sont pas des composants React Native. Extrayez le comportement partagé avant de créer un moteur de rendu distinct. Évaluez l'enveloppe bureau selon des critères mesurés de démarrage, de mémoire, de mise à jour et de bac à sable plutôt que de la choisir pour des raisons d'image de marque.

Les exécutions côté serveur survivent à la fermeture ou à la mise en veille du client. Les clients hors ligne peuvent lire un état en cache clairement étiqueté et modifier des brouillons. Les commandes destructives ne sont pas mises silencieusement en file d'attente pour une exécution ultérieure. L'approbation depuis un téléphone revalide côté serveur le condensat exact du plan, la révision cible, l'autorité de l'appelant et l'expiration.

Les notifications contiennent une référence d'événement opaque, jamais de code source ni de secrets. Les notifications push natives via APNs/FCM introduisent des services de plateforme et une exposition de métadonnées ; rendez-les optionnelles et décrivez cette frontière. Les déploiements privés peuvent utiliser des abonnements au premier plan ou une route de notification privée explicitement configurée.

**Gérer un appareil mobile** est distinct d'**utiliser un client mobile**. L'enrôlement et un manifeste des capacités de l'appareil définissent les opérations autorisées. Respectez les permissions du système d'exploitation et le consentement ; les API iOS, Android, bureau et d'appareils gérés n'offrent pas un contrôle identique. Les opérations non prises en charge par l'appareil restent indisponibles.

## Rapidité par la réutilisation des preuves {#speed-through-evidence-reuse}

Une preuve de qualification n'est réutilisable que pour l'artefact exact, la fermeture de dépendances, la version du vérificateur et l'environnement d'exécution pertinent qu'elle a testés. Enregistrez ces identités avec le résultat et n'invalidez que le sous-graphe de dépendances affecté. Une arborescence de travail mutable n'est jamais interchangeable avec un artefact scellé. Les vérifications portant sur l'autorité cible actuelle, la version sélectionnée et les effets irréversibles restent réévaluées à l'admission.

Construisez une seule fois ; transférez des artefacts adressés par contenu ; réutilisez les fermetures installées vérifiées ; évitez les analyses répétées et les copies de dépendances. Planifiez les sauvegardes selon la mutation réelle des données et le point de reprise requis. Conservez sa politique de fraîcheur et de cohérence ; ne désactivez pas les sauvegardes pour atteindre un objectif de latence. Préparez le candidat avant toute interruption de service.

Profil de benchmark proposé : un contrôleur local, dix projets indépendants, 100 exécutions en attente, dix workers actifs, 10 000 enregistrements d'opérations conservés, SSD local et chemins LAN/WAN mesurés séparément. Objectifs initiaux, et non engagements actuels :

| Mesure | Critère d'acceptation cible |
| --- | --- |
| `--help` / `--version` local en cache | p95 inférieur à 100 ms ; aucune analyse du contrôleur ni de l'arborescence de paquets |
| Admission d'une opération locale préparée | p95 inférieur à 250 ms, hors saisie humaine explicitement requise |
| Réponse de l'interface à une saisie locale | p95 inférieur à 100 ms ; le traitement des flux ne doit pas bloquer l'interaction |
| Reconnexion et établissement de la fraîcheur sur LAN | p95 inférieur à 2 s avec des tailles d'instantanés bornées |
| Interférence entre projets indépendants | Une exécution bloquée n'ajoute aucune sérialisation globale aux admissions sans lien |
| Petite version qualifiée, du candidat installé à l'acceptation du nœud | Objectif de 1 à 5 minutes, avec des mesures séparées pour la sauvegarde, le transfert et le redémarrage |

Signalez les mesures à froid et à chaud, les tailles de charge utile, le matériel, les échecs et les expirations de délai. N'excluez pas les exécutions infructueuses et ne déplacez pas le travail préalable hors du chemin chronométré pour fabriquer artificiellement une amélioration.

## Règles de défaillance et de compatibilité {#failure-and-compatibility}

| Situation | Comportement requis |
| --- | --- |
| Un worker disparaît avant la prise en charge | Un autre worker éligible peut prendre en charge l'intention inchangée |
| Un worker disparaît après la répartition | Clôturez son bail ; réconciliez l'identifiant d'effet stable avant toute nouvelle répartition |
| Le contrôleur ne peut pas valider l'admission | Aucun effet ne peut démarrer à partir de cette requête non validée |
| La base de données devient indisponible pendant le travail | N'admettez aucune nouvelle mutation ; conservez les résultats observés pour réconciliation sans fabriquer de succès |
| Un nœud est partitionné | Bornez le travail déjà admis ; ne transférez pas le même effet non idempotent vers un autre nœud sans clôturer le destinataire d'origine |
| Le client ou le modèle se déconnecte | Le travail détenu par le serveur et son budget continuent selon la politique ; la reconnexion du transport ne crée pas de nouvelle tâche |
| Deux révisions sont en concurrence pour un espace de travail | Appliquez un compare-and-set sur une révision ; l'autre reçoit un conflit avec une nouvelle exigence de revue |
| Le runtime ou le schéma change | Vérifiez les contrats pris en charge et les migrations avant l'activation ; conservez des artefacts de reprise compatibles |
| L'oracle change pendant une exécution | Conservez les critères épinglés de l'exécution ; une nouvelle politique d'acceptation exige une nouvelle évaluation explicite |
| Un callback ne peut pas être repris en toute sécurité | Marquez son effet comme non confirmé ou interrompu et utilisez sa réconciliation déclarée ; ne rejouez pas de code arbitraire |

Les jalons d'injection de fautes doivent couvrir chaque frontière entre l'intention durable, la répartition, l'effet externe et la validation du reçu. Exécutez-les contre le récepteur et le worker réels, y compris avec des réponses retardées ou réordonnées et des messages dupliqués. Les tests d'isolation inter-projets, d'annulation, de révocation et de budget doivent également s'exécuter en concurrence. Un passage reposant uniquement sur des simulacres ne suffit pas.

## Ordre d'implémentation et jalons de livraison {#implementation-order}

1. **Socle d'opérations partagé :** qualifier le cycle de vie MCP et l'identité restreinte, centraliser les schémas et les reçus, ajouter la réconciliation durable des effets et l'ordonnancement délimité. Les tests d'injection de fautes précèdent l'accès en écriture des agents.
2. **Studio de projet :** inspection de projet existant et un modèle de nouveau projet ; adaptateur de modèle local/privé ; édition isolée, prévisualisation et acceptation indépendante. Utilisez le [banc de vérification](./agent-harness.md) comme contrat d'exécution.
3. **Automatisation visuelle :** exposer le même graphe Xec portable via Prism ; la CLI et le canevas produisent des révisions canoniques et des résultats identiques.
4. **Fédération :** ajouter des tests d'admission du destinataire, de réservation de budget, de révocation et de reconnexion entre nœuds Omnitron indépendants. Aucun agent distant sans restriction.
5. **Clients :** d'abord l'état partagé Web/bureau, puis l'inspection mobile native, les décisions et les notifications ; le contrôle d'appareil est livré par capacité validée.

Chaque étape livre une chaîne verticale complète avec diagnostics et reprise. Ne publiez pas de boutons incomplets et ne masquez pas un contrat serveur manquant derrière une vérification uniquement côté client. Les opérations applicatives existantes restent disponibles pendant le développement de ces capacités.

## Des idées à prouver, pas des slogans à livrer {#ideas-to-prove}

- **Revue par les conséquences :** affichez les ressources affectées, les destinations des données,
  les interruptions de service et les effets irréversibles avant toute modification proposée. Comparez ce
  modèle avec le reçu réel de l'opération après exécution.
- **Revérification sélective :** maintenez un graphe de dépendances allant des exigences
  aux artefacts et aux preuves, afin qu'un invariant modifié invalide précisément les
  preuves qui en dépendaient. Testez l'invalideur avec des arêtes délibérément omises.
- **Preuves portables au contenu privé :** un autre nœud peut vérifier l'identité
  d'un artefact et la provenance de son acceptation sans recevoir les sources brutes ni les journaux.
  L'accès au corps de la preuve fait l'objet d'une autorisation distincte ; les signatures prouvent la provenance,
  et non la véracité de l'affirmation d'un vérificateur malveillant.
- **Une autonomie acquise dans un cadre défini :** des évaluations réussies répétées peuvent
  recommander un playbook plus restreint et préapprouvé. Cela n'accorde jamais de nouvelle autorité,
  ne modifie pas l'oracle et n'augmente pas un budget de sa propre initiative.

Il s'agit de combinaisons proposées à partir de techniques éprouvées. Leur valeur doit être
mesurée à l'aune d'une implémentation plus simple ; ni la nouveauté ni une supériorité universelle
ne sont tenues pour acquises.
