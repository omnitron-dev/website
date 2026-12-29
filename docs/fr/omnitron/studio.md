---
id: "fr/omnitron/studio"
slug: "/fr/docs/omnitron/studio"
title: "Agent Studio et automatisation"
description: "Créez une équipe avec un modèle principal, connectez des adaptateurs locaux, partagez le travail et examinez les propositions d'automatisation en direct dans l'éditeur de flux."
locale: "fr"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio et automatisation {#agent-studio-and-automation}

:::info{title="Disponibilité"}
Omnitron 0.4.15 inclut les salons d'équipe, les connecteurs d'abonnement locaux, l'éditeur visuel de flux et les modèles de démarrage de projet que vous pouvez examiner avant leur création. La délégation d'agents entre contrôleurs, les clients mobiles natifs et les opérations sur les appareils sont des objectifs de conception. [Notes de version](../community/changelog.md)
:::

Le point d'entrée `@omnitron-dev/omnitron/studio/mcp` expose `openStudioMcp` pour un point de terminaison d'outils locaux limité à un tour. Le connecteur fournit la fonction d'invocation et le signal d'abandon. Le salon et son tour délégué déterminent quelles requêtes sont autorisées. [Index de l'API](../reference/api-index.mdx)

## Travailler en équipe {#team-room}

Ouvrez **Agent Studio → Nouvelle équipe** dans l'espace de travail du projet. Donnez un nom au salon. Sélectionnez un modèle principal prenant en charge les outils de salon et choisissez quels autres fournisseurs peuvent participer. Définissez un nombre maximal de membres, un nombre maximal de délégations et un palier de coût. Vous pouvez inspecter l'équipe vide avant d'envoyer le premier message.

Connectez un adaptateur installé avec `omnitron studio connect <project> --account <id> --provider <name>`. Studio affiche la commande pour le compte et l'espace de travail sélectionnés. Exécutez `omnitron studio doctor` sur le contrôleur pour vérifier leur disponibilité. Codex et les installations Claude Code connectées prises en charge peuvent diriger un salon. Antigravity peut accomplir une tâche à l'aide de son adaptateur strict sans interface graphique. La vérification intégrée de Kimi indique si une installation est disponible. L'exécution de Kimi dans un salon nécessite un connecteur qualifié pour cette installation.

Pour connecter votre propre service d'inférence, exécutez un connecteur sur le contrôleur sous l'autorité de son administrateur. Le connecteur appelle `OmnitronStudio.connectAdapter` et annonce ses modèles pour un compte Console et un projet sous un nom tel que `example.org/research`. Sélectionnez-le comme responsable principal lorsqu'il fournit des outils de salon, ou activez-le sous **Limites de l'équipe → Adaptateurs autorisés** avant de lui confier du travail. Les équipes existantes conservent leurs fournisseurs approuvés à mesure que de nouveaux connecteurs arrivent.

| Vous souhaitez | Où effectuer l'action | Ce que vous pouvez vérifier |
| --- | --- | --- |
| Envoyer une question à un membre | Sélectionnez le destinataire dans **Chat** | Le journal indique l'expéditeur, le destinataire et le résultat du fournisseur |
| Répartir le travail entre deux modèles | **Membres → Ajouter un membre**, puis **Tâches**, ou demandez au responsable principal de déléguer | Affectations indépendantes, statut et résultats renvoyés |
| Conserver une contrainte convenue | **Mémoire → Ajouter une note** | Auteur et révision, y compris un conflit si quelqu'un a modifié la note en premier |
| Transformer une suggestion en automatisation | **Flux → Ouvrir dans l'éditeur de flux** | Espace de travail d'origine, graphe modifiable, exemple d'événement et livraisons proposées |

Un responsable principal peut inspecter les catalogues de modèles connectés et demander au contrôleur de recruter un spécialiste qualifié. Le choix du modèle respecte les limites de fournisseur et de prix du salon. Le nom de modèle annoncé par un connecteur ne donne à lui seul aucune information sur son coût ou sa compétence. Lorsque les agents affectés ont terminé, leurs résultats deviennent disponibles pour le responsable principal afin qu'il en fasse la synthèse dans sa conversation d'origine avec le fournisseur.

Les coéquipiers peuvent lire les tours et les notes explicitement partagés. Les abonnements locaux, les conversations avec les fournisseurs et la session de l'opérateur restent privés. Pour transmettre une proposition à un autre administrateur, choisissez **Soumettre pour révision par un administrateur** dans le salon et copiez le lien de révision. Celui-ci ouvre le graphe partagé dans l'espace de travail du projet. L'administrateur peut inspecter ses paramètres et ses effets sur un exemple avant l'activation. [Créer un flux d'espace disque](./flows.md)

### CLI du connecteur local, politique de modèles et adaptateurs personnalisés {#studio-cli-and-model-policy}

Inspectez les CLI de fournisseurs installées et connectez un adaptateur d'abonnement local depuis
l'hôte du contrôleur :

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Concurrence et limites de charge utile :** `--jobs` accepte `1–8` tours simultanés
  (par défaut `1` actif, `16` en file d'attente). Les messages individuels et les extraits de texte
  joints sont limités à `32 KiB`. Les tours interrompus exposent des contrôles explicites :
  **Arrêter le tour**, **Réessayer la même requête** et **Retirer la requête**.
- **Responsabilités et politique de sélection de modèle :** chaque affectation Studio
  déclare une responsabilité — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`) ou `operator` (`general`/`reasoning`).
  Celles-ci déterminent le livrable attendu (`analysis`, `patch`, `review`,
  `runbook`) et ne remplacent jamais le RBAC d'Omnitron. Les assistants partagés compatibles navigateur
  exportés depuis `@omnitron-dev/omnitron/dto/services`
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  exigent un plafond explicite `maxPrice` ou `maxCostTier` pour la sélection
  automatique, départagent les égalités par ID de modèle dans l'ordre des points de code, conservent les compteurs de jetons
  ou de frais manquants comme `null` (jamais `0`) et refusent tout basculement silencieux lors d'une nouvelle tentative.
- **Adaptateurs de fournisseur personnalisés :** un processus administrateur local se connecte via
  `UnixSocketTransport`, annonce jusqu'à `32` catalogues par compte sous un
  ID de fournisseur à espace de noms (tel que `example.org/research`), et exécute la
  boucle `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` sur `OmnitronStudio`, en servant les outils limités au tour via
  `openStudioMcp` → `OmnitronStudio.teamTool`.

## Essayer Agent Studio {#try-agent-studio}

1. Ouvrez **Espace de travail → Agent Studio** en tant qu'opérateur ou administrateur. Sélectionnez Codex ou Antigravity. Sous **Détails de connexion**, copiez la commande de connexion et exécutez-la sur l'hôte du démon en tant qu'utilisateur OS propriétaire de l'abonnement. Laissez ce processus s'exécuter.
2. Choisissez **Planifier un projet** dans l'espace de travail système. Décrivez le travail et un résultat que vous pourriez observer. Par exemple : « Enregistrer le résultat d'une vérification locale afin que je puisse l'inspecter demain. » L'analyste demande les détails manquants, par exemple si la vérification s'exécute à la demande ou nécessite un service résident.
3. Ouvrez **Examiner le modèle de démarrage du projet** lorsque la recommandation est prête. Le formulaire affiche la destination dans l'espace de travail, les dépendances exactes, les commandes, les effets et les fichiers source. Vous pouvez modifier n'importe quelle sélection. Le serveur génère une nouvelle révision lorsque le plan change.
4. Un administrateur peut sélectionner **Créer le projet** pour écrire et enregistrer les fichiers examinés. Le README généré indique les commandes d'installation et de première exécution. Le même formulaire est disponible directement dans **Projets**.

Pour un projet enregistré existant, sélectionnez son espace de travail et ouvrez-y une conversation. Le connecteur découvre les modèles à partir de la CLI du fournisseur installée. Choisissez un modèle explicitement, ou fournissez une politique qualifiée pour un routage automatique selon la tâche et le budget. Chaque tour terminé enregistre les nombres de jetons signalés par le fournisseur. Un répertoire de travail temporaire privé sépare la conversation des fichiers du projet. **Joindre du texte** ajoute le texte sélectionné à l'invite modifiable. Le fournisseur reçoit le texte soumis via le compte de l'abonné.

[Choisir Xec, Kysera et un service](./projects.md#choose-a-project) explique exactement ce que chaque modèle de démarrage exécute.

## Envoyer un flux à un autre contrôleur pour révision {#peer-flow-review}

Omnitron 0.4.15 inclut ce workflow. Les deux contrôleurs doivent héberger **Flux**, et le contrôleur émetteur doit avoir enrôlé le récepteur et approuvé sa clé d'hôte SSH.

Le transfert accepte des graphes enregistrés jusqu'à 64 KiB contenant des nœuds **Saisie manuelle** et **Notification locale**. Il partage le nom du flux, les nœuds, le texte de notification et les connexions. Les messages Studio, la mémoire et les identifiants de fournisseur restent sur le contrôleur d'origine. Pour une proposition Studio privée, utilisez d'abord **Soumettre pour révision par un administrateur** afin qu'un administrateur local puisse ouvrir la révision enregistrée.

1. **Administrateur émetteur.** Ouvrez le flux enregistré dans son projet et choisissez **Partager avec un contrôleur**. Sélectionnez le nœud récepteur, examinez le graphe, puis choisissez **Préparer l'offre publique**. Transmettez l'offre publique à l'administrateur récepteur via votre canal établi.
2. **Administrateur récepteur.** Ouvrez **Flux** dans le projet portant le même nom et sélectionnez la même pile si la source en utilise une. Choisissez **Recevoir un flux**, collez l'offre et vérifiez l'ID de transfert, l'enregistrement source et le condensat du graphe avec l'émetteur. Choisissez **Émettre une invitation** et renvoyez l'invitation publique. Elle est valide pendant dix minutes et peut être retirée avec **Révoquer l'invitation** jusqu'à l'arrivée du brouillon.
3. **Administrateur émetteur.** Collez l'invitation, vérifiez l'enregistrement récepteur et choisissez **Envoyer le graphe examiné**. L'émetteur vérifie l'installation émettrice sur la connexion Netron authentifiée avant d'envoyer le graphe chiffré. Chaque côté vérifie son propre enregistrement de projet.
4. **Administrateur récepteur.** Utilisez l'offre d'origine avec **Vérifier le transfert entrant**, puis **Ouvrir le brouillon reçu**. La destination enregistre ensemble un brouillon inactif et son reçu. Prévisualisez le graphe et approuvez séparément l'activation dans une session locale. Chaque contrôleur peut désormais modifier et exploiter sa propre copie de manière indépendante.

Si la réponse est perdue, rouvrez le flux enregistré d'origine, sélectionnez le même nœud, collez l'invitation d'origine et choisissez **Vérifier le reçu**. Une fois accepté, un transfert renvoie son premier ID de brouillon de destination et sa révision à travers les redémarrages, l'expiration de l'invitation et les modifications ultérieures. Si la livraison n'est toujours pas confirmée, conservez l'invitation d'origine pour la vérification suivante. Une invitation révoquée ou expirée et non utilisée nécessite une nouvelle offre.

## Workflows et leurs limites actuelles {#the-everyday-experience}

| Workflow | Disponible dans la 0.4.15 | Ce qui reste à implémenter |
| --- | --- | --- |
| Démarrer un projet | Discuter des exigences, inspecter les fichiers et dépendances du modèle de démarrage, et approuver la création dans Projets | Modifications de l'agent dans un répertoire de travail isolé avec acceptation indépendante |
| Modifier un projet existant | Ouvrir son salon Studio, joindre du texte sélectionné, assigner un réviseur et enregistrer le résultat | Appliquer le correctif proposé par un agent à l'arbre de travail |
| Automatiser une opération | Dessiner un graphe, prévisualiser un exemple, examiner la révision et suivre les accusés de livraison | Modifier et activer le graphe d'un autre contrôleur depuis le même éditeur |
| Observer un maillage | Sélectionner un nœud enrôlé et un point de montage, observer l'espace libre et inspecter les lacunes après reconnexion | Rejouer les échantillons qui n'ont jamais été reçus par le contrôleur de surveillance |
| Travailler depuis un téléphone | Utiliser la Console adaptative pour suivre les tâches et examiner les propositions | Clients mobiles natifs et opérations consenties sur les appareils |

## Fondations et travail restant {#implementation-baseline}

Examiné par rapport à [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
et [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
le 16 novembre 2026. Le tableau décrit cette implémentation historique. Les visites guidées ci-dessus décrivent les salles d'équipe, le MCP à portée de tour et la boîte de réception de flux persistante publiés ultérieurement.

| Implémentation existante | Réutilisation | Écart à combler avant la mise en production |
| --- | --- | --- |
| [PipelineService d'Omnitron](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) et Xec Pipeline | Validation de graphe, exécution, annulation, vérifications de révision et journaux d'exécution | Déclencheurs manuels uniquement ; un redémarrage marque les tâches inachevées comme interrompues ; ce n'est pas un moteur de workflow arbitraire durable |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Transmission de données, ordonnancement des dépendances et portées de commande dédiées | L'état des tâches est conservé en mémoire ; les callbacks JavaScript ne sont pas automatiquement rejouables |
| Opérations de publication et de sauvegarde Omnitron | Plans à portée définie, identités d'artefacts, journaux d'opérations sélectionnées et réconciliation | Aucun contrat universel « exactement une fois » (exactly-once) pour des effets externes arbitraires |
| Netron, Titan et Access | Communication, cycle de vie, principaux et primitives de politique | Délégation d'agent à portée d'exécution et application des contrôles à chaque frontière d'outil |
| [Pont MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Outils d'opérateur local existants | Le cycle de vie du protocole, la validation, l'annulation et la concurrence bornée doivent être qualifiés avant utilisation comme courtier d'agents restreint |
| Prism et Lumen | Interface partagée, documentation interactive, recherche locale et publication statique | Rendus mobiles natifs et création visuelle pour les opérations de workflow supplémentaires |

Le pont MCP à cette révision annonce un protocole et une version fixes plus anciens, envoie
lui-même la notification d'initialisation et ignore les notifications d'annulation.
L'accès opérateur local existant ne doit pas être représenté comme une identité d'agent
isolée en bac à sable. La [conception de sécurité des agents](./agents.md) demeure l'autorité pour
la délégation et l'isolation ; ce document ajoute la sémantique de création, de fédération et de workflow
sans définir un second système de permissions.

## Références de coordination et d'automatisation {#reference-systems}

| Référence | Apport de conception utile | Décision Omnitron |
| --- | --- | --- |
| [Architecture T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Espaces de travail détenus par le serveur, état client partagé, intention transactionnelle et gestion des effets | Conserver ces frontières ; utiliser Netron/Titan et le modèle d'opérations existant |
| [Runtime de connexion T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Un cycle de vie de connexion par environnement ; séparer la santé du transport de la fraîcheur des données | Placer la synchronisation partagée dans la couche cliente Netron, et non dans les vues individuelles |
| [Impeccable](https://impeccable.style/docs/) | Contexte produit, contexte de design system, critique ciblée et contrôles de conception déterministes | Recommandations de qualité intégrées et versionnées plus contrôles indépendants ; la critique subjective reste étiquetée comme jugement |
| [Équipes Claude Code](https://code.claude.com/docs/en/agent-teams) | Un responsable, des coéquipiers nommés, une liste de tâches et des messages adressés | Chaque membre de salle peut utiliser un adaptateur local et une conversation fournisseur différents |
| [Orchestration d'agents OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Un responsable peut conserver la responsabilité pendant que des spécialistes travaillent | Regrouper les résultats d'un groupe d'affectation en un seul suivi pour le même responsable |
| [Équipes à sélecteur AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) et [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Sélection des rôles et terminaison explicite | Lier la participation à des catalogues vérifiés et borner le travail enfant par requête d'opérateur |
| [Concepts Node-RED](https://nodered.org/docs/user-guide/concepts) | Flux pilotés par messages, sous-flux réutilisables et composition compréhensible | Ports typés et persistance explicite, contre-pression et politique d'effets |
| [Mode file d'attente n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Séparer l'ingestion, le travail en file d'attente et les workers | Files d'attente de projet bornées et admission explicite ; l'exécution reste dans Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Étapes d'agent explicites, état du flux et décisions humaines | Les étapes d'agent utilisent le même contrat de tâche et le même vérificateur que les autres points d'entrée |
| [Exécution Temporal](https://docs.temporal.io/workflow-execution) et [actions Restate](https://docs.restate.dev/foundations/actions) | Transitions d'état durables et résultats externes enregistrés | Adopter une sémantique de durabilité explicite, sans ajouter silencieusement un autre service d'exécution |

T3 Code dispose de véritables [clients mobiles Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
et d'un [shell de bureau Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Ses [analytiques produit](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
et sa [frontière de système de fichiers du compte serveur](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
ne sont pas les valeurs par défaut proposées ici. L'espace de travail de l'agent d'Omnitron doit être isolé
du compte contrôleur et des autres projets. Aucun service d'analytique tiers n'est
requis par cette conception.

Il s'agit d'études de référence, et non de dépendances sélectionnées pour être copiées. T3 Code est
[sous licence MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
La [licence Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
et les mentions d'Impeccable s'appliquent aux éléments réutilisés. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
et [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) ont des
frontières de licence qui diffèrent selon le composant. Toute réutilisation de code nécessite un
examen de licence fichier par fichier et la conservation des mentions.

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
| Netron | Transport typé, requêtes authentifiées, abonnements et contre-pression ; les protocoles externes s'adaptent à la périphérie |
| Titan et Access | Cycle de vie des services, propagation des principaux et évaluation partagée des politiques |
| Xec Core/Ops | Portées d'exécution, annulation, cibles, validation de graphe et primitives réutilisables d'exécution de workflow |
| Omnitron | Projets, placement, admission des tâches, orchestration durable, reçus d'opération et réconciliation spécifique au domaine |
| Prism | Contrôles d'atelier cohérents, édition de graphe, surfaces de revue, accessibilité et jetons de conception partagés |
| Lumen | Documentation versionnée pour humains et agents, exemples et recommandations d'ingénierie |
| Kysera/Titan Database | Dépôts transactionnels et évolution de schéma ; aucune seconde couche de persistance ad hoc |

Conservez les opérations de graphe déterministes et la sémantique portable des tâches dans Xec.
Omnitron fournit les adaptateurs de persistance, de principal et de ressources à ce moteur.
N'implémentez pas un ordonnanceur de nouvelles tentatives pour le canevas, un autre pour les agents et un
troisième pour la CLI. N'interprétez pas un script Xec arbitraire comme un workflow rejouable en toute sécurité :
il s'agit d'une activité explicite avec des effets déclarés.

## Tâche, exécution, tentative et effet {#task-run-attempt-and-effect}

Une **tâche** (task) détient le résultat souhaité et le contrat d'acceptation. Une **exécution** (run) fige un
plan, un instantané des sources, une politique et un budget. Une **tentative** (attempt) est une exécution d'une
étape. Un **effet** (effect) identifie un changement externe prévu à travers les nouvelles tentatives.
Une conversation fournisseur est rattachée à une exécution ; elle ne constitue pas l'état faisant autorité
de l'exécution.

Persistez la déduplication de commande, les vérifications de révision attendue, la transition d'état et
l'intention de boîte d'envoi (outbox) dans une même transaction. Un worker réclame un élément de boîte d'envoi sous un bail
et une génération de cloisonnement (fencing generation). Une commande dupliquée avec la même portée d'acteur et
le même condensat de charge utile retourne son reçu d'origine ; le même identifiant avec une charge utile
différente est rejeté. N'effectuez jamais d'E/S externe à l'intérieur de cette transaction.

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

Une annulation demandée n'est pas une annulation terminée. La compensation est une nouvelle
opération autorisée avec son propre résultat ; elle n'efface pas l'historique
d'origine. Restaurer les sources n'annule pas un e-mail, un paiement ou une migration de base
de données. La reprise doit inspecter le reçu du destinataire avant de retenter un
effet non confirmé. Sans prise en charge d'idempotence ou de réconciliation, arrêtez-vous pour obtenir une
décision au lieu de promettre une exécution exactement une fois.

## Enregistrements durables et frontières protocolaires {#durable-records}

Ce qui suit correspond à des enregistrements sémantiques proposés, pas encore à des types SDK exportés. Définissez
les schémas d'exécution une seule fois et dérivez-en les DTO TypeScript, les formulaires CLI, les formulaires Console et
les adaptateurs de protocoles externes.

| Enregistrement | Identité et liaisons requises |
| --- | --- |
| Contrat de tâche | Identifiant de tâche, principal responsable, révision d'exigence, révision d'acceptation, espace de travail et politique de données |
| Plan d'exécution | Identifiant d'exécution, révision de tâche, condensats de source/artefact, étapes typées, cibles, révision de politique et réservation de budget |
| Autorisation (Grant) | Émetteur, sujet, audience, délégation parente, opérations/ressources autorisées, expiration et génération de révocation |
| Décision | Condensat de plan, acteur, décision, expiration, nonce à usage unique et séparation des tâches requise |
| Intention d'effet | Identifiants d'exécution/étape/tentative, identifiant d'effet stable, destinataire, condensat d'entrée et classe de rejeu |
| Reçu | Identifiant d'effet, identité du destinataire, génération d'autorité, résultat observé et références de preuve |
| Événement | Identifiant de flux, séquence ordonnée, version de schéma, identifiants de causalité/corrélation et référence de charge utile bornée |
| Preuve | Identifiant de critère, identité/version du vérificateur, condensats d'artefact/environnement, résultat, complétude et références d'artefacts conservés |

Un reçu ne peut pas prouver davantage que ce que son destinataire a observé. Utilisez des résultats distincts
pour accepté, démarré, réussi, échoué, annulé et non confirmé. Ne réduisez
jamais un délai d'expiration ou une réponse perdue en un échec sans effet. Les entiers sérialisés,
les unités de temps et les champs absents/inconnus disposent de schémas explicites. Préservez les erreurs
structurées et les diagnostics bornés sans envoyer de secrets au client.

Le protocole initial nécessite les opérations d'inspection, de validation, de préparation, d'admission, d'observation, d'annulation,
de réconciliation et de compensation. Les méthodes en lecture seule ne démarrent pas de travail.
La préparation retourne les effets exacts et les prérequis non résolus. L'admission compare
atomiquement le condensat examiné avec les révisions pertinentes actuelles. La réconciliation
interroge l'opération existante ; elle ne crée pas secrètement une autre exécution.

Persistez l'état des tâches/exécutions, les décisions, les reçus de commande et les effets en attente via
l'abstraction de base de données existante. Des baux de ressources et des contraintes d'unicité
protègent l'admission concurrente. Conservez les journaux volumineux, médias et artefacts hors des lignes d'état
à chaud ; stockez des références contrôlées avec métadonnées de rétention et d'accès.
La réservation de budget est transactionnelle sur tout l'arbre de tâches et restituée lors de la
complétion confirmée, et non sur l'estimation d'un agent. Réservez de la capacité pour la reprise
et les diagnostics afin que des workers surchargés ne puissent pas bloquer leur propre annulation.

Les abonnements reprennent à partir d'une séquence par flux et disposent de tampons bornés.
Lorsque l'historique a été compacté, retournez une frontière d'instantané explicite ; un client
ne doit pas fusionner un rejeu incomplet dans une projection plus récente. Les sauvegardes de base de données,
la restauration et le compactage d'historique doivent préserver les autorisations actives, les effets
en suspens et la déduplication de commande pendant leur horizon de rétention annoncé.

## Les programmes visuels et le code source forment un même artefact {#visual-programs-and-source}

Utilisez une seule représentation intermédiaire versionnée et validée par schéma pour le sous-ensemble de workflows portables. Elle contient des identifiants de nœuds stables, des ports d'entrée/sortie typés, des arêtes de dépendance, la classe d'effet, les références cibles, les délais d'expiration, la politique de nouvelle tentative et de compensation, les versions d'artefacts et les besoins bornés en ressources. Les coordonnées sur le canevas sont des métadonnées de présentation, et non une sémantique exécutable.

Une déclaration TypeScript générée de ce sous-ensemble et l'éditeur visuel doivent effectuer des allers-retours via la même représentation sans perte sémantique. Le code TypeScript arbitraire reste une activité de code épinglée avec des entrées et des sorties explicites ; il n'est pas silencieusement décompilé en un graphe modifiable. Les constructions non prises en charge sont affichées comme telles, jamais approximées.

Nœuds initiaux : entrée, transformation typée, branchement, mappage parallèle borné, tâche Xec, opération Netron, tâche d'agent, vérification, décision humaine, minuteur et sortie. Les boucles exigent un budget d'itérations ou de temps. La sémantique de jointure distingue tous les résultats, le premier résultat réussi et le quorum. Les arêtes d'échec et d'annulation sont explicites. Les secrets utilisent des références résolues côté serveur, jamais des champs texte sur le canevas.

Une révision de flux est immuable une fois admise. Toute modification crée une nouvelle révision. Les exécutions actives conservent leur définition épinglée. La mise à niveau ou la migration d'une exécution en attente est une opération vérifiée s'accompagnant de contrôles de compatibilité du schéma d'état. Les futurs déclencheurs cron, webhook et événementiels nécessiteront, avant leur mise en production, des curseurs durables, une déduplication, une politique de ratés, une gestion des fuseaux horaires/changements d'heure et une gestion de la surcharge.

L'éditeur fournit une liste d'étapes accessible au clavier équivalente au canevas, des erreurs de connexion typées, l'annulation/rétablissement, des diffs lisibles et des preuves par étape. Les grands graphes chargent les détails à la demande. L'interface mobile permet d'abord d'inspecter et de contrôler les exécutions ; un petit écran n'est pas forcé de reproduire un canevas de bureau.

La [conception du moteur d'automatisation](./workflow-runtime.md) spécifie la sémantique des données et du contrôle, les contrats de connecteurs, l'ordonnancement, le débogage et les scénarios d'acceptation comparatifs pour cette représentation partagée.

## La fédération d'agents suit l'autorité humaine {#agent-federation}

Chaque tâche dispose d'un responsable humain ou d'un principal de service explicitement administré. Un agent ne peut créer une tâche enfant que dans le cadre d'une autorisation délégable. L'enfant reçoit l'intersection de l'autorité parente actuelle, de la politique du projet, des destinations autorisées, de la portée d'exécution, de l'expiration et du budget restant. La délégation ne peut ni augmenter les permissions, ni réinitialiser les budgets, ni dissimuler la lignée.

Chaque domaine de confiance valide sa propre admission. Les messages signés lient l'expéditeur, le destinataire, les identifiants de tâche/d'exécution, le condensat de la charge utile, le nonce et l'expiration. L'annonce des capacités d'un nœud distant décrit la compatibilité ; il ne s'agit pas d'une autorisation d'accès. Les nœuds enregistrés épinglent l'identité et maintiennent une protection contre le rejeu. Le comportement en cas de révocation et de partition réseau est explicite : les nouvelles mutations exigent une autorité actuelle acceptable ; les effets déjà admis exigent un confinement borné.

La concurrence s'applique par espace de travail, pile ou autre ressource concernée. Les projets indépendants progressent en parallèle. Deux agents ne peuvent pas promouvoir simultanément des révisions conflictuelles d'un même projet. Ordonnez les verrous de manière cohérente et utilisez une opération compare-and-set lors du commit ; la contention dans la file d'attente doit être visible. Un projet bloqué ne doit pas retenir un verrou de publication à l'échelle de toute la flotte.

MCP expose des outils, [ACP](https://agentclientprotocol.com/get-started/introduction) adapte les agents de codage, et [A2A](https://a2a-protocol.org/latest/specification/) peut assurer l'interopérabilité avec des tâches externes. Ils se terminent au niveau d'un adaptateur sensible aux politiques. La communication interne reste Netron. Les jetons de fournisseurs, les sessions de transport et les capacités Omnitron sont des identifiants distincts ; aucun n'est transmis en substitution d'un autre.

## La confidentialité appartient à chaque arête {#privacy-on-each-edge}

Le code source, les journaux, les captures d'écran, le contexte du modèle et les artefacts générés portent un propriétaire, une classification et des destinations autorisées. La même politique s'applique aux appels de modèles, à la délégation d'agents, au téléversement d'artefacts, aux aperçus et aux exports de support. Les résumés dérivés conservent les restrictions de la source, à moins qu'une opération autorisée d'expurgation ou de déclassification n'établisse une nouvelle forme autorisée.

Les modèles locaux et l'inférence hébergée en privé sont des cibles de premier plan. Un modèle cloud constitue un choix délibéré de sortie réseau affichant le fournisseur, le point de terminaison et le périmètre du contenu. La défaillance d'un modèle local n'exporte jamais silencieusement sa tâche vers un fournisseur cloud. La sortie d'un modèle n'est pas fiable, même lorsque l'inférence est locale.

Les workers d'agents reçoivent un espace de travail délimité et des outils médiés, et non le socket Unix du démon, le socket Docker, le répertoire personnel de l'hôte ou le magasin d'identifiants hérité. Un accès shell sans restriction sous le compte du contrôleur contourne les permissions logiques du projet. Interdisez les montages de l'hôte et les sorties réseau non déclarées dans l'environnement réel du worker ; testez les vecteurs d'évasion par liens symboliques, processus enfants et réseau. La prise en charge de l'isolation au niveau du système d'exploitation et des conteneurs doit être signalée par plateforme.

## Web, bureau et mobile {#clients-and-devices}

Partagez les schémas de protocole, la synchronisation, l'état de domaine normalisé, les identifiants de commande et la sémantique d'erreur. Attribuez à chaque environnement un unique responsable de connexion avec des tentatives bornées et une reprise par rejeu ou instantané. Les clients affichent séparément l'état de la connexion et la fraîcheur des données. Le changement d'environnement ne bascule jamais silencieusement vers un autre nœud.

Le web et le bureau utilisent Prism/MUI. Un moteur de rendu mobile natif doit partager les jetons et contrats d'interaction de Prism tout en utilisant des contrôles natifs de la plateforme ; les composants DOM de MUI ne sont pas des composants React Native. Extrayez le comportement partagé avant de créer un moteur de rendu distinct. Évaluez l'enveloppe bureau selon des critères mesurés de démarrage, de mémoire, de mise à jour et de bac à sable plutôt que de la choisir pour des raisons d'image de marque.

Les exécutions côté serveur survivent à la fermeture ou à la mise en veille du client. Les clients hors ligne peuvent lire l'état mis en cache étiqueté et modifier des brouillons. Les commandes destructrices ne sont pas silencieusement mises en file d'attente pour une exécution ultérieure. L'approbation depuis un téléphone revalide côté serveur le condensat exact du plan, la révision cible, l'autorité de l'appelant et l'expiration.

Les notifications contiennent une référence d'événement opaque, jamais de code source ni de secrets. Les notifications push natives via APNs/FCM introduisent des services de plateforme et une exposition de métadonnées ; rendez-les facultatives et décrivez cette frontière. Les déploiements privés peuvent utiliser des abonnements au premier plan ou une route de notification privée explicitement configurée.

**Gérer un appareil mobile** est distinct d'**utiliser un client mobile**. L'enrôlement et un manifeste de capacités de l'appareil définissent les opérations autorisées. Respectez les permissions et le consentement du système d'exploitation ; les API iOS, Android, de bureau et d'appareils gérés n'offrent pas un contrôle identique. Les opérations d'appareil non prises en charge restent indisponibles.

## La rapidité par la réutilisation des preuves {#speed-through-evidence-reuse}

Une preuve de qualification n'est réutilisable que pour l'artefact exact, la clôture de dépendances, la version du vérificateur et l'environnement d'exécution pertinent qu'elle a testés. Enregistrez ces identités avec le résultat et n'invalidez que le sous-graphe de dépendances concerné. Une arborescence de travail mutable n'est jamais interchangeable avec un artefact scellé. Les vérifications portant sur l'autorité cible actuelle, la version sélectionnée et les effets irréversibles restent fraîches lors de l'admission.

Compilez une seule fois ; transférez des artefacts adressés par le contenu ; réutilisez les clôtures installées vérifiées ; évitez les analyses répétées et les copies de dépendances. Planifiez les opérations de sauvegarde selon la mutation réelle des données et le point de reprise requis. Conservez sa politique de fraîcheur et de cohérence ; ne désactivez pas les sauvegardes pour atteindre un objectif de latence. Préparez le candidat avant toute interruption de service.

Profil de référence proposé : un contrôleur local, dix projets indépendants, 100 exécutions en attente, dix workers actifs, 10 000 enregistrements d'opérations conservés, un SSD local et des chemins LAN/WAN mesurés séparément. Objectifs initiaux, et non engagements actuels :

| Mesure | Objectif d'acceptation |
| --- | --- |
| `--help` / `--version` locaux en cache | p95 inférieur à 100 ms ; aucune analyse du contrôleur ni de l'arborescence de paquets |
| Admission d'une opération locale préparée | p95 inférieur à 250 ms, hors saisie humaine explicitement requise |
| Réponse de l'interface utilisateur à une saisie locale | p95 inférieur à 100 ms ; le traitement des flux ne doit pas bloquer l'interaction |
| Reconnexion et établissement de la fraîcheur sur LAN | p95 inférieur à 2 s avec des tailles d'instantanés bornées |
| Interférence entre projets indépendants | Une exécution bloquée n'ajoute aucune sérialisation globale à une admission sans rapport |
| Petite version qualifiée, du candidat installé à l'acceptation du nœud | Objectif de 1 à 5 minutes, avec des temps distincts pour la sauvegarde, le transfert et le redémarrage |

Consignez les mesures à froid et à chaud, la taille des charges utiles, le matériel, les échecs et les expirations de délai. N'excluez pas les exécutions échouées et ne déplacez pas les travaux préalables hors du chemin chronométré pour fabriquer artificiellement une amélioration.

## Règles de défaillance et de compatibilité {#failure-and-compatibility}

| Situation | Comportement requis |
| --- | --- |
| Un worker disparaît avant réclamation | Un autre worker éligible peut réclamer l'intention inchangée |
| Un worker disparaît après répartition | Isolez son bail ; réconciliez l'identifiant d'effet stable avant toute nouvelle répartition |
| Le contrôleur ne peut pas valider l'admission | Aucun effet ne peut démarrer à partir de cette requête non validée |
| La base de données devient indisponible pendant le travail | N'admettez aucune nouvelle mutation ; conservez les résultats observés pour réconciliation sans fabriquer de succès |
| Un nœud est partitionné | Bornez le travail déjà admis ; ne transférez pas le même effet non idempotent vers un autre nœud sans isoler le destinataire d'origine |
| Le client ou le modèle se déconnecte | Le travail géré par le serveur et son budget se poursuivent selon la politique ; la reconnexion du transport ne crée pas une nouvelle tâche |
| Deux révisions se disputent un espace de travail | Appliquez un compare-and-set sur une révision ; l'autre reçoit un conflit accompagné d'une nouvelle exigence de revue |
| Le moteur d'exécution ou le schéma change | Vérifiez les contrats pris en charge et les migrations avant l'activation ; conservez des artefacts de reprise compatibles |
| L'oracle change pendant une exécution | Conservez les critères d'exécution épinglés ; une nouvelle politique d'acceptation exige une nouvelle évaluation explicite |
| Un rappel ne peut pas reprendre en toute sécurité | Marquez son effet comme non confirmé ou interrompu et utilisez sa réconciliation déclarée ; ne rejouez pas de code arbitraire |

Les portes d'injection de pannes doivent couvrir chaque frontière entre l'intention durable, la répartition, l'effet externe et la validation du reçu. Exécutez-les sur le véritable récepteur et le véritable worker, y compris avec des réponses retardées ou réordonnées et des messages dupliqués. Les tests d'isolation inter-projets, d'annulation, de révocation et de budget doivent également s'exécuter en concurrence. Une validation reposant uniquement sur des mocks ne suffit pas.

## Ordre d'implémentation et portes de publication {#implementation-order}

1. **Socle d'opérations partagé :** qualifier le cycle de vie MCP et l'identité restreinte, centraliser les schémas et les reçus, ajouter la réconciliation durable des effets et l'ordonnancement délimité. Les tests d'injection de pannes précèdent l'accès en écriture des agents.
2. **Studio de projet :** inspection de projets existants et un modèle de nouveau projet ; adaptateur de modèle local/privé ; édition isolée, aperçu et acceptation indépendante. Utilisez le [banc de vérification](./agent-harness.md) comme contrat d'exécution.
3. **Automatisation visuelle :** exposer le même graphe Xec portable via Prism ; la CLI et le canevas produisent des révisions canoniques et des résultats identiques.
4. **Fédération :** ajouter des tests d'admission du destinataire, de réservation de budget, de révocation et de reconnexion entre nœuds Omnitron indépendants. Aucun agent distant sans restriction.
5. **Clients :** d'abord l'état partagé web/bureau, puis l'inspection, les décisions et les notifications mobiles natives ; le contrôle des appareils est livré par capacité validée.

Chaque étape fournit un parcours vertical complet avec diagnostics et reprise. Ne publiez pas de boutons incomplets et ne masquez pas un contrat serveur manquant derrière une vérification uniquement côté client. Les opérations applicatives existantes restent disponibles pendant le développement de ces capacités.

## Des idées à prouver, pas des slogans à livrer {#ideas-to-prove}

- **Examen par les conséquences :** affichez les ressources affectées, les
  destinations des données, les temps d'arrêt et les effets irréversibles avant
  toute modification proposée. Comparez ce modèle au reçu d'opération réel
  après exécution.
- **Re-vérification sélective :** maintenez un graphe de dépendances allant des
  exigences aux artefacts et aux preuves, de sorte qu'un invariant modifié
  invalide précisément les preuves qui en dépendaient. Testez le mécanisme
  d'invalidation avec des arêtes délibérément omises.
- **Preuves portables à contenu privé :** un autre nœud peut vérifier l'identité
  de l'artefact et la provenance de son acceptation sans recevoir ni les sources
  ni les journaux bruts. L'accès au corps de la preuve fait l'objet d'une
  autorisation distincte ; les signatures prouvent la provenance, pas la
  véracité de l'affirmation d'un vérificateur malveillant.
- **Autonomie acquise dans un périmètre délimité :** une évaluation réussie de
  manière répétée peut recommander un playbook plus restreint et préapprouvé.
  Elle n'accorde jamais de nouvelle autorité, ne modifie jamais l'oracle et
  n'augmente jamais un budget d'elle-même.

Il s'agit de combinaisons proposées à partir de techniques éprouvées. Leur
valeur doit être mesurée par rapport à une implémentation plus simple ; ni la
nouveauté ni une supériorité universelle ne sont tenues pour acquises.
