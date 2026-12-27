---
id: "fr/omnitron/studio"
slug: "/fr/docs/omnitron/studio"
title: "Agent Studio et automatisation"
description: "Créez une équipe avec un modèle responsable, connectez des adaptateurs locaux, partagez le travail et examinez les propositions d'automatisation en direct dans l'éditeur de flux."
locale: "fr"
canonicalId: "omnitron/studio"
canonicalSha256: "b7313d14fbd492fa"
---

# Agent Studio et automatisation {#agent-studio-and-automation}

:::info{title="Disponibilité"}
Omnitron 0.4.15 inclut les salons d'équipe, les connecteurs d'abonnement locaux, l'éditeur visuel de flux et les modèles de démarrage de projet que vous pouvez examiner avant leur création. La délégation d'agents entre contrôleurs, les clients mobiles natifs et les opérations sur les appareils sont des objectifs de conception. [Notes de version](../community/changelog.md)
:::

Le point d'entrée `@omnitron-dev/omnitron/studio/mcp` expose `openStudioMcp` pour un point de terminaison d'outils local limité au tour. Le connecteur fournit la fonction d'invocation et le signal d'abandon. Le salon et son tour délégué déterminent quelles requêtes sont autorisées. [Index de l'API](../reference/api-index.mdx)

## Travailler en équipe {#team-room}

Ouvrez **Agent Studio → New team** dans l'espace de travail du projet. Donnez un nom au salon. Sélectionnez un responsable prenant en charge les outils de salon et choisissez quels autres fournisseurs peuvent participer. Définissez un nombre maximal de membres, un nombre maximal de délégations et un palier de coût. Vous pouvez inspecter l'équipe vide avant d'envoyer le premier message.

Connectez un adaptateur installé avec `omnitron studio connect <project> --account <id> --provider <name>`. Studio affiche la commande correspondant au compte et à l'espace de travail sélectionnés. Exécutez `omnitron studio doctor` sur le contrôleur pour inspecter leur disponibilité. Codex et les installations Claude Code connectées et prises en charge peuvent diriger un salon. Antigravity peut accomplir une tâche assignée à l'aide de son adaptateur strict sans interface graphique. La vérification intégrée de Kimi indique si une installation est disponible. L'exécution de Kimi dans un salon nécessite un connecteur qualifié pour cette installation.

Pour connecter votre propre service d'inférence, exécutez un connecteur sur le contrôleur sous l'autorité de son administrateur. Le connecteur appelle `OmnitronStudio.connectAdapter` et annonce ses modèles pour un compte Console et un projet sous un nom tel que `example.org/research`. Sélectionnez-le comme responsable lorsqu'il fournit des outils de salon, ou activez-le sous **Team limits → Allowed adapters** avant de lui assigner du travail. Les équipes existantes conservent leurs fournisseurs approuvés à mesure que de nouveaux connecteurs arrivent.

| Ce que vous souhaitez faire | Où l'effectuer | Ce que vous pouvez vérifier |
| --- | --- | --- |
| Envoyer une question à un membre | Sélectionnez le destinataire dans **Chat** | Le journal indique l'expéditeur, le destinataire et le résultat du fournisseur |
| Répartir le travail entre deux modèles | **Members → Add member**, puis **Tasks**, ou demandez au responsable de déléguer | Attributions indépendantes, statut et résultats retournés |
| Conserver une contrainte convenue | **Memory → Add note** | Auteur et révision, y compris un conflit si quelqu'un a modifié la note en premier |
| Transformer une suggestion en automatisation | **Flows → Open in flow editor** | Espace de travail d'origine, graphe modifiable, événement d'exemple et livraisons proposées |

Un responsable peut inspecter les catalogues de modèles connectés et demander au contrôleur de recruter un spécialiste qualifié. Le choix du modèle respecte les limites de fournisseur et de prix du salon. Le seul nom de modèle annoncé par un connecteur ne donne aucune information sur son coût ou ses compétences. Lorsque les intervenants assignés ont terminé, leurs résultats deviennent disponibles pour le responsable afin qu'il en fasse une synthèse dans sa conversation d'origine avec le fournisseur.

Les coéquipiers peuvent lire les tours et les notes explicitement partagés. Les abonnements locaux, les conversations avec les fournisseurs et la session de l'opérateur restent privés. Pour transmettre une proposition à un autre administrateur, choisissez **Submit for administrator review** dans le salon et copiez le lien de révision. Celui-ci ouvre le graphe partagé dans l'espace de travail du projet. L'administrateur peut inspecter ses paramètres et ses effets sur un exemple avant l'activation. [Construire un flux d'espace disque](./flows.md)

## Essayer Agent Studio {#try-agent-studio}

1. Ouvrez **Workspace → Agent Studio** en tant qu'opérateur ou administrateur. Sélectionnez Codex ou Antigravity. Sous **Connection details**, copiez la commande de connexion et exécutez-la sur l'hôte du démon en tant qu'utilisateur du système d'exploitation propriétaire de l'abonnement. Laissez ce processus en cours d'exécution.
2. Choisissez **Plan a project** dans l'espace de travail système. Décrivez le travail et un résultat que vous pourriez observer. Par exemple : « Enregistrer le résultat d'une vérification locale afin que je puisse l'inspecter demain. » L'analyste demande les détails manquants, par exemple si la vérification s'exécute à la demande ou nécessite un service résident.
3. Ouvrez **Review project starter** lorsque la recommandation est prête. Le formulaire affiche la destination de l'espace de travail, les dépendances exactes, les commandes, les effets et les fichiers source. Vous pouvez modifier n'importe quelle sélection. Le serveur génère une nouvelle révision lorsque le plan change.
4. Un administrateur peut sélectionner **Create project** pour écrire et enregistrer les fichiers révisés. Le fichier README généré indique les commandes d'installation et de premier lancement. Le même formulaire est disponible directement dans **Projects**.

Pour un projet enregistré existant, sélectionnez son espace de travail et ouvrez-y une conversation. Le connecteur découvre les modèles à partir de la CLI du fournisseur installée. Choisissez un modèle explicitement ou fournissez une politique qualifiée pour un routage automatique selon la tâche et le budget. Chaque tour terminé enregistre les décomptes de jetons signalés par le fournisseur. Un répertoire de travail temporaire privé sépare la conversation des fichiers du projet. **Attach text** ajoute le texte sélectionné à l'invite modifiable. Le fournisseur reçoit le texte soumis via le compte de l'abonné.

[Choisir entre Xec, Kysera et un service](./projects.md#choose-a-project) explique exactement ce que chaque modèle de démarrage exécute.

## Envoyer un flux à un autre contrôleur pour révision {#peer-flow-review}

Omnitron 0.4.15 inclut ce workflow. Les deux contrôleurs doivent héberger **Flows**, et le contrôleur émetteur doit avoir enrôlé le destinataire et approuvé sa clé d'hôte SSH.

Le transfert accepte les graphes enregistrés jusqu'à 64 KiB contenant des nœuds **Manual input** et **Local notification**. Il partage le nom du flux, les nœuds, le texte de notification et les connexions. Les messages Studio, la mémoire et les identifiants des fournisseurs restent sur le contrôleur d'origine. Pour une proposition Studio privée, utilisez d'abord **Submit for administrator review** afin qu'un administrateur local puisse ouvrir la révision enregistrée.

1. **Administrateur émetteur.** Ouvrez le flux enregistré dans son projet et choisissez **Share with a controller**. Sélectionnez le nœud destinataire, examinez le graphe, puis choisissez **Prepare public offer**. Transmettez l'offre publique à l'administrateur destinataire via votre canal établi.
2. **Administrateur destinataire.** Ouvrez **Flows** dans le projet portant le même nom et sélectionnez la même pile si la source en utilise une. Choisissez **Receive a flow**, collez l'offre et vérifiez l'identifiant de transfert, l'enregistrement source et l'empreinte du graphe auprès de l'émetteur. Choisissez **Issue invitation** et renvoyez l'invitation publique. Elle est valable pendant dix minutes et peut être retirée avec **Revoke invitation** jusqu'à l'arrivée du brouillon.
3. **Administrateur émetteur.** Collez l'invitation, vérifiez l'enregistrement destinataire et choisissez **Send reviewed graph**. L'émetteur vérifie l'installation émettrice sur la connexion Netron authentifiée avant d'envoyer le graphe chiffré. Chaque côté vérifie son propre enregistrement de projet.
4. **Administrateur destinataire.** Utilisez l'offre d'origine avec **Check incoming transfer**, puis **Open received draft**. La destination enregistre ensemble un brouillon inactif et son reçu. Prévisualisez le graphe et approuvez séparément l'activation dans le cadre d'une session locale. Chaque contrôleur peut désormais modifier et exploiter sa propre copie de manière indépendante.

Si la réponse est perdue, rouvrez le flux enregistré d'origine, sélectionnez le même nœud, collez l'invitation d'origine et choisissez **Check receipt**. Une fois accepté, un transfert renvoie son premier identifiant de brouillon de destination et sa première révision à travers les redémarrages, l'expiration de l'invitation et les modifications ultérieures. Si la livraison n'est toujours pas confirmée, conservez l'invitation d'origine pour la vérification suivante. Une invitation inutilisée révoquée ou expirée nécessite une nouvelle offre.

## Workflows et leurs limites actuelles {#the-everyday-experience}

| Workflow | Disponible dans la 0.4.15 | Ce qu'il reste à implémenter |
| --- | --- | --- |
| Démarrer un projet | Discuter des exigences, inspecter les fichiers et les dépendances du modèle de démarrage, et approuver la création dans Projects | Modifications par l'agent dans une copie de travail isolée avec acceptation indépendante |
| Modifier un projet existant | Ouvrir son salon Studio, joindre du texte sélectionné, assigner un réviseur et enregistrer le résultat | Application d'un correctif proposé par un agent à l'arborescence de travail |
| Automatiser une opération | Dessiner un graphe, prévisualiser un exemple, réviser la version et suivre les accusés de livraison | Modification et activation du graphe d'un autre contrôleur depuis le même éditeur |
| Observer un maillage | Sélectionner un nœud enrôlé et un point de montage, observer l'espace libre et inspecter les lacunes après reconnexion | Relecture des échantillons qui n'ont jamais été reçus par le contrôleur de surveillance |
| Travailler depuis un téléphone | Utiliser la Console adaptative pour suivre les tâches et réviser les propositions | Clients mobiles natifs et opérations consenties sur les appareils |

## Fondations et travail restant {#implementation-baseline}

Examiné par rapport à [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
et [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
le 16 novembre 2026. Le tableau décrit cette implémentation historique. Les guides ci-dessus décrivent les salons d'équipe, le MCP limité au tour et la boîte de réception persistante des flux publiés ultérieurement.

| Implémentation existante | Réutilisation | Écart à combler avant la mise en production de cette conception |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) et Xec Pipeline | Validation de graphe, exécution, annulation, vérifications de révision et journaux d'exécution | Déclencheurs manuels uniquement ; un redémarrage marque les tâches inachevées comme interrompues ; ce n'est pas un moteur de workflow arbitraire durable |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Passage de données, ordonnancement des dépendances et portées de commande détenues | L'état des tâches est conservé en mémoire ; les callbacks JavaScript ne sont pas automatiquement rejouables |
| Opérations de publication et de sauvegarde d'Omnitron | Plans cloisonnés, identités d'artefacts, journaux d'opérations sélectionnées et réconciliation | Aucun contrat universel « exactement une fois » pour les effets externes arbitraires |
| Netron, Titan et Access | Primitives de communication, de cycle de vie, de principal et de politique | Délégation d'agent limitée à l'exécution et application des contrôles à chaque frontière d'outil |
| [Pont MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Outils d'opérateur locaux existants | Le cycle de vie du protocole, la validation, l'annulation et la concurrence bornée doivent être qualifiés avant une utilisation comme courtier d'agent restreint |
| Prism et Lumen | Interface partagée, documentation interactive, recherche locale et publication statique | Moteurs de rendu mobiles natifs et création visuelle pour d'autres opérations de workflow |

À cette révision, le pont MCP annonce un protocole et une version plus anciens fixes, envoie
lui-même la notification d'initialisation et ignore les notifications d'annulation.
L'accès existant d'un opérateur local ne doit pas être représenté comme une identité d'agent
en bac à sable. La [conception de la sécurité des agents](./agents.md) demeure l'autorité pour
la délégation et l'isolation ; ce document ajoute des sémantiques de création, de fédération et de workflow
sans définir un second système de permissions.

## Références de coordination et d'automatisation {#reference-systems}

| Référence | Apport de conception utile | Décision Omnitron |
| --- | --- | --- |
| [Architecture de T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Espaces de travail gérés par le serveur, état client partagé, gestion transactionnelle des intentions et des effets | Conserver ces limites ; utiliser Netron/Titan et le modèle d'opérations existant |
| [Runtime de connexion T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Un cycle de vie de connexion par environnement ; séparer l'état de santé du transport de la fraîcheur des données | Placer la synchronisation partagée dans la couche cliente Netron, et non dans les vues individuelles |
| [Impeccable](https://impeccable.style/docs/) | Contexte produit, contexte de système de design, critique ciblée et vérifications déterministes de conception | Recommandations de qualité intégrées et versionnées plus des vérifications indépendantes ; la critique subjective reste qualifiée de jugement |
| [Équipes Claude Code](https://code.claude.com/docs/en/agent-teams) | Un responsable, des coéquipiers nommés, une liste de tâches et des messages adressés | Chaque membre d'une salle peut utiliser un adaptateur local et une conversation fournisseur différents |
| [Orchestration d'agents OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Un gestionnaire peut conserver la responsabilité pendant que les spécialistes travaillent | Rassembler les résultats d'un groupe d'affectation en un seul suivi pour le même responsable |
| [Équipes sélectives AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) et [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Sélection des rôles et terminaison explicite | Lier la participation à des catalogues vérifiés et borner le travail enfant par requête d'opérateur |
| [Concepts Node-RED](https://nodered.org/docs/user-guide/concepts) | Flux pilotés par messages, sous-flux réutilisables et composition compréhensible | Ports typés et persistance explicite, contre-pression et politique d'effets |
| [Mode file d'attente n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Séparer l'entrée, le travail en file d'attente et les workers | Files d'attente de projet bornées et admission explicite ; l'exécution reste dans Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Étapes d'agent explicites, état du flux et décisions humaines | Les étapes d'agent utilisent le même contrat de tâche et le même vérificateur que les autres points d'entrée |
| [Exécution Temporal](https://docs.temporal.io/workflow-execution) et [actions Restate](https://docs.restate.dev/foundations/actions) | Transitions d'état durables et résultats externes enregistrés | Adopter une sémantique de durabilité explicite, sans ajouter silencieusement un autre service d'exécution |

T3 Code dispose de véritables [clients mobiles Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
et d'un [conteneur de bureau Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Ses [statistiques produit](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
et sa [limite de système de fichiers au compte serveur](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
ne correspondent pas aux valeurs par défaut proposées ici. L'espace de travail des agents d'Omnitron doit être isolé
du compte contrôleur et des autres projets. Aucun service d'analyse tiers n'est
requis par cette conception.

Il s'agit d'études de référence, et non de dépendances sélectionnées pour être copiées. T3 Code est
[sous licence MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
La [licence Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) d'Impeccable
et ses mentions légales s'appliquent aux éléments réutilisés. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
et [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) présentent des
limites de licence qui diffèrent selon les composants. Toute réutilisation de code nécessite un
examen de licence spécifique à chaque fichier ainsi que la conservation des mentions.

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
| Netron | Transport typé, requêtes authentifiées, abonnements et contre-pression ; les protocoles externes s'adaptent en périphérie |
| Titan et Access | Cycle de vie des services, propagation des principaux et évaluation partagée des politiques |
| Xec Core/Ops | Portées d'exécution, annulation, cibles, validation de graphe et primitives d'exécution de workflows réutilisables |
| Omnitron | Projets, placement, admission des tâches, orchestration durable, reçus d'opérations et réconciliation spécifique au domaine |
| Prism | Contrôles d'atelier cohérents, édition de graphes, surfaces de revue, accessibilité et jetons de design partagés |
| Lumen | Documentation versionnée pour humains et agents, exemples et recommandations d'ingénierie |
| Base de données Kysera/Titan | Dépôts transactionnels et évolution de schéma ; aucune seconde couche de persistance ad hoc |

Conservez les opérations de graphe déterministes et la sémantique de tâche portable dans Xec.
Omnitron fournit la persistance ainsi que les adaptateurs de principaux et de ressources à ce moteur.
N'implémentez pas un planificateur de nouvelles tentatives pour le canevas, un autre pour les agents et un
troisième pour la CLI. N'interprétez pas un script Xec arbitraire comme un workflow rejouable en toute
sécurité : il s'agit d'une activité explicite aux effets déclarés.

## Tâche, exécution, tentative et effet {#task-run-attempt-and-effect}

Une **tâche** détient le résultat souhaité et le contrat d'acceptation. Une **exécution** fige un
plan, un instantané de source, une politique et un budget. Une **tentative** correspond à un lancement d'une
étape. Un **effet** identifie un changement externe prévu d'une tentative à l'autre.
Une conversation fournisseur est rattachée à une exécution ; elle ne constitue pas l'état faisant autorité de cette exécution.

Persistez la déduplication des commandes, les vérifications de révision attendue, la transition d'état et
l'intention de boîte d'envoi dans une seule transaction. Un worker réclame un élément de la boîte d'envoi sous un bail
et une génération d'isolation (*fencing*). Une commande dupliquée avec la même portée d'acteur et le même
condensat de charge utile renvoie son reçu d'origine ; le même identifiant avec une charge utile différente
est rejeté. N'effectuez jamais d'E/S externes à l'intérieur de cette transaction.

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
autorisée avec son propre résultat ; elle n'efface pas l'historique d'origine.
Restaurer les sources n'annule ni un e-mail, ni un paiement, ni une migration de base de données.
La reprise doit inspecter le reçu du destinataire avant de retenter un
effet non confirmé. Sans prise en charge d'idempotence ou de réconciliation, interrompez-vous pour demander une
décision plutôt que de promettre une exécution exactement une fois.

## Enregistrements durables et limites de protocole {#durable-records}

Ce qui suit présente des enregistrements sémantiques proposés, et non encore des types SDK exportés. Définissez
les schémas d'exécution une seule fois et dérivez-en les DTO TypeScript, les formulaires CLI, les formulaires Console et
les adaptateurs de protocoles externes.

| Enregistrement | Identité et liaisons requises |
| --- | --- |
| Contrat de tâche | ID de tâche, principal responsable, révision des exigences, révision d'acceptation, espace de travail et politique de données |
| Plan d'exécution | ID d'exécution, révision de tâche, condensats de source/d'artefact, étapes typées, cibles, révision de politique et réservation de budget |
| Autorisation | Émetteur, sujet, audience, délégation parente, opérations/ressources autorisées, expiration et génération de révocation |
| Décision | Condensat du plan, acteur, décision, expiration, nonce à usage unique et séparation des tâches requise |
| Intention d'effet | ID d'exécution/d'étape/de tentative, ID d'effet stable, destinataire, condensat d'entrée et classe de rejeu |
| Reçu | ID d'effet, identité du destinataire, génération d'autorité, résultat observé et références de preuve |
| Événement | ID de flux, séquence ordonnée, version de schéma, ID de causalité/corrélation et référence de charge utile bornée |
| Preuve | ID de critère, identité/version du vérificateur, condensats d'artefact/d'environnement, résultat, complétude et références d'artefacts conservés |

Un reçu ne peut pas prouver davantage que ce que son destinataire a observé. Utilisez des résultats distincts
pour accepté, démarré, réussi, échoué, annulé et non confirmé. Ne réduisez jamais
un dépassement de délai ou une réponse perdue à un échec sans effet. Les entiers sérialisés,
les unités de temps et les champs absents ou inconnus disposent de schémas explicites. Préservez les erreurs
structurées et les diagnostics bornés sans envoyer de secrets au client.

Le protocole initial nécessite des opérations d'inspection, de validation, de préparation, d'admission, d'observation, d'annulation,
de réconciliation et de compensation. Les méthodes en lecture seule ne déclenchent pas de travail.
La préparation renvoie les effets exacts et les exigences non résolues. L'admission compare
atomiquement le condensat examiné avec les révisions pertinentes actuelles. La réconciliation
interroge l'opération existante ; elle ne crée pas secrètement une autre exécution.

Persistez l'état des tâches et des exécutions, les décisions, les reçus de commandes et les effets en attente via
l'abstraction de base de données existante. Les baux de ressources et les contraintes d'unicité
protègent l'admission concurrente. Conservez les journaux volumineux, les médias et les artefacts hors des lignes d'état
à chaud ; stockez des références contrôlées accompagnées de métadonnées de rétention et d'accès.
La réservation de budget est transactionnelle à travers l'arborescence des tâches et restituée lors de l'achèvement
confirmé, et non selon l'estimation d'un agent. Réservez de la capacité pour la reprise
et les diagnostics afin que des workers surchargés ne puissent pas bloquer leur propre annulation.

Les abonnements reprennent à partir d'une séquence par flux et disposent de tampons bornés.
Lorsque l'historique a été compacté, renvoyez une limite d'instantané explicite ; un client
ne doit pas fusionner un rejeu incomplet dans une projection plus récente. Les sauvegardes de base de données,
la restauration et le compactage de l'historique doivent préserver les autorisations actives, les effets en cours
et la déduplication des commandes pendant toute leur durée de rétention annoncée.

## Les programmes visuels et le code source forment un même artefact {#visual-programs-and-source}

Utilisez une représentation intermédiaire unique, versionnée et validée par schéma pour le
sous-ensemble portable de workflows. Elle contient des identifiants de nœuds stables, des ports d'entrée/sortie
typés, des arêtes de dépendance, la classe d'effet, des références cibles, des délais d'expiration, une politique de nouvelle tentative et de
compensation, des versions d'artefacts et des besoins en ressources bornés.
Les coordonnées du canevas sont des métadonnées de présentation, et non une sémantique exécutable.

Une déclaration TypeScript générée de ce sous-ensemble et l'éditeur visuel doivent effectuer
des allers-retours via la même représentation sans perte sémantique. Le TypeScript arbitraire
reste une activité de code figée avec des entrées et sorties explicites ;
il n'est pas décompilé silencieusement en un graphe modifiable. Les constructions non prises en charge
sont affichées comme telles, sans jamais être approximées.

Nœuds initiaux : entrée, transformation typée, branchement, mappage parallèle borné, tâche Xec,
opération Netron, tâche d'agent, vérification, décision humaine, minuteur et sortie.
Les boucles exigent un budget d'itérations ou de temps. Les sémantiques de jointure distinguent tous les résultats,
le premier résultat réussi et le quorum. Les arêtes d'échec et d'annulation sont
explicites. Les secrets utilisent des références résolues côté serveur, jamais des champs texte du canevas.

Une révision de flux est immuable une fois admise. Toute modification crée une nouvelle révision.
Les exécutions actives conservent leur définition figée. La mise à niveau ou la migration d'une exécution
en attente est une opération soumise à revue avec des vérifications de compatibilité du schéma d'état. Les futurs
déclencheurs cron, webhook et événementiels exigeront des curseurs durables, une déduplication,
une politique de raté (*misfire*), une gestion des fuseaux horaires et du passage à l'heure d'été, ainsi qu'un traitement des surcharges avant publication.

L'éditeur fournit une liste d'étapes accessible au clavier équivalente au canevas,
des erreurs de connexion typées, l'annulation/rétablissement, des diffs lisibles et des preuves par étape.
Les graphes volumineux chargent les détails à la demande. Le mobile permet initialement d'inspecter et de contrôler
les exécutions ; un petit écran n'est pas contraint de reproduire un canevas de bureau.

La [conception du runtime d'automatisation](./workflow-runtime.md) spécifie la sémantique des données et du
contrôle, les contrats de connecteurs, la planification, le débogage et les scénarios d'acceptation comparatifs
pour cette représentation partagée.

## La fédération d'agents suit l'autorité humaine {#agent-federation}

Chaque tâche possède un responsable humain ou un principal de service
explicitement administré. Un agent ne peut créer une tâche enfant que dans le
cadre d'une autorisation délégable. L'enfant reçoit l'intersection de
l'autorité parente actuelle, de la politique du projet, des destinations
autorisées, du périmètre d'exécution, de l'expiration et du budget restant. La
délégation ne peut ni accroître les permissions, ni réinitialiser les budgets,
ni dissimuler la lignée.

Chaque domaine de confiance valide sa propre admission. Les messages signés
lient l'expéditeur, le destinataire, les identifiants de tâche et d'exécution,
l'empreinte de la charge utile, le nonce et l'expiration. L'annonce des
capacités d'un nœud distant décrit la compatibilité ; ce n'est pas une
autorisation d'accès. Les nœuds enrôlés épinglent l'identité et maintiennent
une protection contre le rejeu. Le comportement en cas de révocation et de
partition réseau est explicite : les nouvelles mutations exigent une autorité
actuellement recevable ; les effets déjà admis exigent un confinement borné.

La concurrence s'applique par espace de travail, pile ou autre ressource
concernée. Les projets indépendants progressent de manière concurrente. Deux
agents ne peuvent pas promouvoir simultanément des révisions conflictuelles d'un
même projet. Ordonnez les verrous de façon cohérente et utilisez une opération
de comparaison-et-remplacement (*compare-and-set*) au moment de la validation ;
la contention de file doit être visible. Un projet bloqué ne doit pas retenir
un verrou de publication à l'échelle de toute la flotte.

MCP expose les outils, [ACP](https://agentclientprotocol.com/get-started/introduction)
adapte les agents de développement et [A2A](https://a2a-protocol.org/latest/specification/)
peut assurer l'interopérabilité externe des tâches. Ils aboutissent tous à un
adaptateur tenant compte des politiques. La communication interne reste assurée
par Netron. Les jetons de fournisseur, les sessions de transport et les
capacités Omnitron sont des justificatifs distincts ; aucun n'est transmis en
remplacement d'un autre.

## La confidentialité appartient à chaque périphérie {#privacy-on-each-edge}

Le code source, les journaux, les captures d'écran, le contexte du modèle et
les artefacts générés portent un propriétaire, une classification et des
destinations autorisées. La même politique s'applique aux appels de modèles, à
la délégation d'agents, au téléversement d'artefacts, aux prévisualisations et
aux exports de support. Les résumés dérivés conservent les restrictions de la
source, sauf si une opération autorisée d'expurgation ou de déclassification
établit une nouvelle forme autorisée.

Les modèles locaux et l'inférence hébergée en privé sont des cibles de premier
plan. Un modèle cloud constitue un choix de sortie délibéré affichant le
fournisseur, le point de terminaison et le périmètre de contenu. La défaillance
d'un modèle local n'exporte jamais silencieusement sa tâche vers un fournisseur
cloud. La sortie d'un modèle reste non fiable même lorsque l'inférence est
locale.

Les workers d'agents reçoivent un espace de travail cloisonné et des outils
médiatisés, et non le socket Unix du démon, le socket Docker, le répertoire
personnel de l'hôte ou le magasin d'identifiants hérité. Un accès shell sans
restriction sous le compte du contrôleur contourne les permissions logiques du
projet. Refusez les montages de l'hôte et les sorties réseau non déclarées
dans l'environnement réel du worker ; testez les vecteurs d'évasion par liens
symboliques, processus enfants et réseau. La prise en charge de l'isolation par
le système d'exploitation et les conteneurs doit être signalée par plateforme.

## Web, bureau et mobile {#clients-and-devices}

Partagez les schémas de protocole, la synchronisation, l'état de domaine
normalisé, les identifiants de commande et la sémantique d'erreur. Attribuez à
chaque environnement un seul propriétaire de connexion doté de tentatives
bornées et d'une reprise par rejeu ou instantané. Les clients affichent
séparément l'état de santé de la connexion et la fraîcheur des données. Changer
d'environnement ne bascule jamais silencieusement vers un autre nœud.

Le web et le bureau utilisent Prism/MUI. Un moteur de rendu mobile natif doit
partager les jetons et les contrats d'interaction de Prism tout en utilisant
des contrôles natifs de la plateforme ; les composants DOM de MUI ne sont pas
des composants React Native. Extrayez le comportement partagé avant de créer un
moteur de rendu distinct. Évaluez l'enveloppe applicative de bureau selon des
mesures de démarrage, de mémoire, de mise à jour et de bac à sable plutôt que
de la choisir pour son image de marque.

Les exécutions côté serveur survivent à la fermeture ou à la mise en veille du
client. Les clients hors ligne peuvent lire l'état mis en cache étiqueté et
modifier des brouillons. Les commandes destructrices ne sont pas mises
silencieusement en file d'attente pour une exécution ultérieure. L'approbation
depuis un téléphone revalide côté serveur l'empreinte exacte du plan, la
révision cible, l'autorité de l'appelant et l'expiration.

Les notifications contiennent une référence d'événement opaque, jamais de code
source ni de secrets. Les notifications push natives via APNs/FCM introduisent
des services de plateforme et une exposition de métadonnées ; rendez-les
optionnelles et décrivez cette frontière. Les déploiements privés peuvent
utiliser des abonnements au premier plan ou une route de notification privée
explicitement configurée.

**Gérer un appareil mobile** est distinct d'**utiliser un client mobile**.
L'enrôlement et un manifeste des capacités de l'appareil définissent les
opérations autorisées. Respectez les permissions du système d'exploitation et
le consentement ; les API d'iOS, d'Android, de bureau et des appareils gérés
n'offrent pas un contrôle identique. Les opérations non prises en charge par
l'appareil restent indisponibles.

## La rapidité par la réutilisation des preuves {#speed-through-evidence-reuse}

Les preuves de qualification ne sont réutilisables que pour l'artefact exact,
la clôture de dépendances, la version du vérificateur et l'environnement
d'exécution pertinent qu'elles ont testés. Stockez ces identités avec le
résultat et n'invalidez que le sous-graphe de dépendances affecté. Une
arborescence de travail mutable n'est jamais interchangeable avec un artefact
scellé. Les vérifications de l'autorité cible actuelle, de la version
sélectionnée et des effets irréversibles restent à jour lors de l'admission.

Construisez une fois ; transférez des artefacts adressés par le contenu ;
réutilisez les clôtures installées vérifiées ; évitez les analyses répétées et
les copies de dépendances. Planifiez les sauvegardes selon la mutation réelle
des données et le point de reprise requis. Conservez leur politique de fraîcheur
et de cohérence ; ne désactivez pas les sauvegardes pour atteindre un objectif
de latence. Pré-positionnez le candidat avant toute interruption de service.

Profil de référence proposé : un contrôleur local, dix projets indépendants,
100 exécutions en attente, dix workers actifs, 10 000 enregistrements
d'opérations conservés, un SSD local et des chemins LAN/WAN mesurés séparément.
Objectifs initiaux, et non engagements actuels :

| Mesure | Objectif d'acceptation |
| --- | --- |
| `--help` / `--version` local en cache | p95 inférieur à 100 ms ; aucune analyse du contrôleur ni de l'arborescence de paquets |
| Admettre une opération locale préparée | p95 inférieur à 250 ms, hors saisie humaine explicitement requise |
| Réponse de l'interface utilisateur à une entrée locale | p95 inférieur à 100 ms ; le traitement du flux ne doit pas bloquer l'interaction |
| Reconnexion et établissement de la fraîcheur sur LAN | p95 inférieur à 2 s avec des tailles d'instantanés bornées |
| Interférence entre projets indépendants | Une exécution bloquée n'ajoute aucune sérialisation globale aux admissions non liées |
| Petite publication qualifiée, du candidat installé à l'acceptation par le nœud | Cible de 1 à 5 minutes, avec des mesures distinctes pour la sauvegarde, le transfert et le redémarrage |

Consignez les mesures à froid et à chaud, les tailles de charge utile, le
matériel, les échecs et les expirations de délai. N'excluez pas les exécutions
infructueuses et ne déplacez pas les tâches préalables hors du chemin
chronométré pour fabriquer artificiellement une amélioration.

## Règles de défaillance et de compatibilité {#failure-and-compatibility}

| Situation | Comportement requis |
| --- | --- |
| Le worker disparaît avant la prise en charge | Un autre worker éligible peut prendre en charge l'intention inchangée |
| Le worker disparaît après la distribution | Clôturez son bail (*fence*) ; réconciliez l'identifiant d'effet stable avant toute nouvelle distribution |
| Le contrôleur ne peut pas valider l'admission | Aucun effet ne peut démarrer à partir de cette requête non validée |
| La base de données devient indisponible pendant le travail | N'admettez aucune nouvelle mutation ; conservez les résultats observés pour réconciliation sans fabriquer de succès |
| Un nœud est partitionné | Bornez le travail déjà admis ; ne transférez pas le même effet non idempotent vers un autre nœud sans clôturer le destinataire initial |
| Le client ou le modèle se déconnecte | Le travail détenu par le serveur et son budget continuent selon la politique ; la reconnexion du transport ne crée pas de nouvelle tâche |
| Deux révisions se disputent un espace de travail | Validez une révision par comparaison-et-remplacement ; l'autre reçoit un conflit avec une nouvelle exigence de révision |
| Le moteur d'exécution ou le schéma change | Vérifiez les contrats pris en charge et les migrations avant l'activation ; conservez des artefacts de reprise compatibles |
| L'oracle change pendant une exécution | Conservez les critères d'exécution épinglés ; une nouvelle politique d'acceptation nécessite une nouvelle évaluation explicite |
| Un rappel (*callback*) ne peut pas être repris en toute sécurité | Marquez son effet comme non confirmé ou interrompu et utilisez sa réconciliation déclarée ; ne rejouez pas de code arbitraire |

Les jalons d'injection de fautes doivent couvrir chaque frontière entre
l'intention durable, la distribution, l'effet externe et la validation du reçu.
Exécutez-les contre le récepteur et le worker réels, y compris avec des
réponses retardées ou réordonnées et des messages dupliqués. Les tests
d'isolation inter-projets, d'annulation, de révocation et de budget doivent
également s'exécuter en concurrence. Une passe reposant uniquement sur des
bouchons (*mocks*) ne suffit pas.

## Ordre d'implémentation et jalons de publication {#implementation-order}

1. **Socle opérationnel partagé :** qualifier le cycle de vie MCP et l'identité
   restreinte, centraliser les schémas et les reçus, ajouter la réconciliation
   durable des effets et la planification cloisonnée. Les tests d'injection de
   fautes précèdent l'accès en écriture des agents.
2. **Studio de projet :** inspection de projets existants et un modèle de
   nouveau projet ; adaptateur de modèle local/privé ; édition isolée,
   prévisualisation et acceptation indépendante. Utilisez le
   [harnais de vérification](./agent-harness.md) comme contrat d'exécution.
3. **Automatisation visuelle :** exposer le même graphe Xec portable via Prism ;
   la CLI et le canevas produisent des révisions canoniques et des résultats
   identiques.
4. **Fédération :** ajouter des tests d'admission des destinataires, de
   réservation de budget, de révocation et de reconnexion entre nœuds Omnitron
   indépendants. Aucun agent distant sans restriction.
5. **Clients :** état partagé web/bureau en premier, puis inspection mobile
   native, décisions et notifications ; le contrôle des appareils est livré par
   capacité validée.

Chaque étape livre un parcours vertical complet avec diagnostics et reprise.
Ne publiez pas de boutons incomplets et ne masquez pas un contrat serveur
manquant derrière une vérification uniquement côté client. Les opérations
applicatives existantes restent disponibles pendant le développement de ces
capacités.

## Idées à prouver, et non slogans à livrer {#ideas-to-prove}

- **Révision par conséquences :** afficher les ressources affectées, les
  destinations de données, les temps d'arrêt et les effets irréversibles avant
  un changement proposé. Comparer ce modèle avec le reçu réel de l'opération
  après exécution.
- **Re-vérification sélective :** maintenir un graphe de dépendances des
  exigences vers les artefacts et les preuves, de sorte qu'un invariant modifié
  n'invalide précisément que les preuves qui en dépendaient. Tester
  l'invalidateur avec des arêtes volontairement omises.
- **Preuves portables à contenu privé :** un autre nœud peut vérifier
  l'identité de l'artefact et la provenance de l'acceptation sans recevoir le
  code source brut ni les journaux. L'accès au corps de la preuve fait l'objet
  d'une autorisation distincte ; les signatures prouvent la provenance, pas la
  véracité de l'affirmation d'un vérificateur malveillant.
- **Autonomie gagnée dans un périmètre :** des évaluations réussies répétées
  peuvent recommander un guide d'exécution plus restreint et préapprouvé. Cela
  n'accorde jamais une nouvelle autorité, ne modifie pas l'oracle et n'augmente
  pas un budget de lui-même.

Il s'agit de combinaisons proposées de techniques éprouvées. Leur valeur doit
être mesurée par rapport à une implémentation plus simple ; ni la nouveauté ni
une supériorité universelle ne sont présupposées.
