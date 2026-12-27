---
id: "fr/omnitron/workflow-runtime"
slug: "/fr/docs/omnitron/workflow-runtime"
title: "Moteur d'exécution d'automatisation — conception"
description: "Une proposition de contrat d'exécution pour l'automatisation visuelle typée, les workflows durables, les agents privés et les projets exploités de manière indépendante."
locale: "fr"
canonicalId: "omnitron/workflow-runtime"
canonicalSha256: "eccc4b83fca20b1d"
---

# Un système d'automatisation unique, de l'intention à la reprise {#one-automation-system-from-intent-to-recovery}

:::info{title="Proposition de conception — 16 novembre 2026"}
Pour une automatisation fonctionnelle en 0.4.15, commencez par [Flux d'événements](./flows.md) ou [Pipelines](./automation.md). Cette proposition couvre les attentes durables, le rejeu et d'autres garanties d'exécution au-delà de ces fonctionnalités livrées. [Agent Studio](./studio.md) explique comment une équipe propose des tâches à un contrôleur.
:::

Un système d'automatisation utile relie les événements, les données, le code et les décisions humaines.
Un système fiable explique également ce qui s'est passé après une défaillance, quels changements
peuvent être répétés et qui peut autoriser l'action suivante. L'objectif d'Omnitron est de
fournir cette chaîne complète sur une infrastructure contrôlée par son opérateur.

La cible dépasse une simple collection de nœuds d'intégration : créer un service,
l'exploiter, automatiser ses processus métier et laisser des agents l'améliorer au sein
d'un même modèle explicite d'autorité et de preuves. La richesse fonctionnelle doit provenir de la composition
d'un petit ensemble de primitives fiables, et non d'un moteur distinct pour chaque interface.

## Ce que nous devons égaler et ce que nous devons prouver {#comparison}

La documentation de référence a été examinée le 16 novembre 2026. Ce qui suit est une
comparaison d'exigences, et non le résultat d'un benchmark ni l'affirmation qu'Omnitron
surpasse déjà ces produits. Les éditions et les configurations de déploiement
comptent. Plusieurs solutions de référence prennent en charge l'auto-hébergement ; la confidentialité n'est pas garantie
du simple fait d'utiliser cette étiquette.

| Capacité de référence | Niveau de base qu'Omnitron doit atteindre | Condition d'acceptation supplémentaire proposée |
| --- | --- | --- |
| [Flux de messages et sous-flux réutilisables Node-RED](https://nodered.org/docs/user-guide/editor/workspace/subflows) | Événements, composition, câblage compréhensible et définitions réutilisables | Ports typés, contrats de sous-flux versionnés et comportement borné en cas de surcharge visibles avant le déploiement |
| [Contexte à portée définie Node-RED](https://nodered.org/docs/user-guide/context) | État adapté au nœud, au flux et à l'usage partagé | Durabilité et isolation explicites pour chaque magasin d'état ; la restauration de l'état doit préserver le point de reprise annoncé |
| [Logique de flux n8n](https://docs.n8n.io/build/flow-logic.md) | Branches, jointures, boucles, attentes, sous-workflows et chemins d'erreur | Sémantique identique via les points d'entrée visuels, CLI et d'agents, y compris pour les résultats externes incertains |
| [Exécution en file d'attente n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Entrée séparée et workers évolutifs | Ordonnancement équitable par projet, propriété cloisonnée (fenced) et aucun verrou global entre projets indépendants |
| [Création de code et de flux Windmill](https://www.windmill.dev/docs/flows/flow_editor) | Étapes de code typées, composition visuelle et dépendances inspectables | Une définition portable canonique avec diffs sémantiques et allers-retours vérifiés pour son sous-ensemble pris en charge |
| [Décisions suspendues Windmill](https://www.windmill.dev/docs/flows/flow_approval) | Saisie humaine durable sans occuper un worker | Les décisions lient le plan exact, l'acteur, la révision cible et l'expiration ; une modification des effets invalide l'approbation |
| [Agentflow Flowise](https://docs.flowiseai.com/using-flowise/agentflowv2) | Tâches d'agent, branches, état partagé et décisions humaines | Les modèles opèrent dans les mêmes autorisations, budgets et vérifications indépendantes que tout autre acteur |
| [Exécution de workflows Temporal](https://docs.temporal.io/workflow-execution) et [actions Restate](https://docs.restate.dev/foundations/actions) | Exécution récupérable avec traitement explicite des actions externes | Réutiliser les contrats Xec et Omnitron ; prouver le comportement aux frontières réelles des effets, pas seulement la progression du graphe |

La couverture des connecteurs, la fiabilité et la facilité d'utilisation sont des mesures distinctes. Un
petit ensemble d'adaptateurs corrects n'équivaut pas à un catalogue d'intégrations mature.
Inversement, une large palette ne garantit pas une reprise sûre. Publiez à la fois
la couverture et les limites plutôt que de les masquer dans un score de comparaison unique.

## Contrat d'exécution {#execution-contract}

L'[architecture studio](./studio.md#one-execution-path) définit les frontières des couches :
Xec fournit les primitives d'exécution portables ; Omnitron fournit le placement,
l'autorité et l'orchestration durable ; Netron transporte les appels typés et les flux ;
Prism présente les mêmes contrats. Étendez ces composants propriétaires plutôt que d'ajouter un
ordonnanceur de canevas ou un moteur d'exécution d'agents distinct.

Trois formes de charges de travail partagent l'admission, les effets, les quotas et l'observation tout en
conservant des sémantiques de cycle de vie distinctes :

| Forme | Unité de travail | Achèvement et reprise |
| --- | --- | --- |
| Workflow fini | Une entrée et une définition figée | Résultat terminal ou état explicite en attente, bloqué ou non confirmé |
| Processeur d'événements | Un flux d'événements partitionné avec un état borné | Points de contrôle et résultats par événement ; aucun achèvement global inventé |
| Service géré | Un processus de longue durée ou un abonnement | Disponibilité (readiness), état souhaité et opérations de cycle de vie via la supervision Omnitron |

Un processeur d'événements peut démarrer un workflow fini. Un workflow peut demander une
opération de service. Ni l'un ni l'autre ne devient un graphe en mémoire non borné. Ne
revendiquez pas de contrôle temps réel strict à partir d'un ordonnanceur JavaScript généraliste.

```mermaid
flowchart TB
  Input["Timer, event, human or agent"] --> Admit["Validate and admit"]
  Admit --> Intent[("Intent and outbox")]
  Intent --> Queue["Bounded project queues"]
  Queue --> Worker["Eligible Xec worker"]
  Worker --> Gate["Effect and credential boundary"]
  Gate --> Receiver["Scoped receiver"]
  Receiver --> Receipt[("Outcome and evidence")]
  Receipt --> Advance["Advance, wait or reconcile"]
  Advance --> Intent
  Receipt --> View["One observed state for CLI and Console"]
```

L'ordonnanceur ne doit pas déduire l'autorité d'une arête de graphe, d'un libellé de
nœud d'apparence fiable ou de l'explication d'un modèle. L'admission et le récepteur valident
l'opération réelle. L'intention durable précède l'envoi ; un acquittement de transport
n'établit pas l'achèvement.

## Un petit langage au sens précis {#definition-and-types}

La définition portable est constituée de données dotées de schémas d'exécution versionnés. Elle inclut
des identifiants d'étapes stables, des versions d'opérations, des dépendances, des ports typés, des clés de ressources,
une classe d'effet et des politiques d'exécution bornées. Les versions de schémas ou les types de nœuds inconnus
échouent à la validation. La disposition du canevas et les notes sont des métadonnées de présentation
versionnées séparément ; déplacer un nœud ne doit pas modifier l'identité d'exécution.

| Primitive | Sémantique requise |
| --- | --- |
| Entrée et sortie | Schéma, cardinalité, classification et taille maximale |
| Transformation pure | Implémentation figée et entrées explicites ; aucune horloge, aléa, réseau ou état mutable caché |
| Branche | Un résultat de prédicat enregistré ; « ignoré » est distinct de vide, nul et en échec |
| Map (itération) | Identités d'éléments stables, concurrence bornée et ordre déclaré |
| Jointure | Tous, premier réussi ou quorum ; définir les branches vides et en échec, les égalités, le travail en cours et les échéances |
| Sous-flux | Définition figée, contrat d'entrée/sortie et limites héritées ; la récursion doit être bornée |
| Activité | Effet externe déclaré, échéance, classe de nouvelle tentative et contrat de réconciliation |
| Attente | Événement durable, décision ou minuteur ; aucun processus ni emplacement de worker occupé |
| Vérification | Contrôle indépendant lié à l'artefact candidat et aux critères protégés |
| Terminaison | Résultat explicite, complétude et comptabilisation des effets en suspens |

Une jointure ne peut pas ignorer silencieusement une mutation déjà envoyée dans une branche
perdante. L'annulation doit la solder ou la réconcilier avant que l'exécution ne revendique un
résultat entièrement confirmé. Les réductions pures déclarent leur ordre ; l'ordre d'achèvement
en parallèle ne doit pas modifier une réponse censée être déterministe.

Les schémas d'exécution valident les données externes ainsi que les déclarations TypeScript.
Distinguez valeur absente, nulle, collection vide et valeur indisponible. Spécifiez les unités
de temps, les plages d'entiers, l'encodage des octets et l'évolution des schémas. Les conversions
implicites de chaîne vers nombre et l'itération implicite d'éléments ne sont pas des sémantiques portables.
Les références de données sélectionnent des champs typés ; les expressions arbitraires s'exécutent comme
des activités de code isolées explicites, et non comme un `eval` caché dans l'éditeur ou le contrôleur.

L'édition visuelle et le format de déclaration TypeScript pris en charge effectuent des allers-retours vers
une unique définition canonique. Le TypeScript arbitraire reste une activité Xec opaque et figée
avec un code source inspectable. Cette frontière préserve l'expressivité
sans prétendre que chaque programme peut être édité sans perte sous forme de boîtes et de fils.

## Des contrats de connecteurs, pas des plugins privilégiés {#connectors}

Chaque opération de connecteur déclare ses schémas d'entrée/sortie, sa classe d'effet,
sa portée de ressources, ses références d'identifiants, ses destinations de sortie (egress), sa pagination,
ses limites de débit, ses délais d'expiration et sa compatibilité de version. Les tests exercent son protocole
réel contre un récepteur contrôlé. Les clients OpenAPI générés peuvent fournir les types
de transport ; ils ne peuvent pas déduire l'idempotence métier ni la compensation.

Commencez par les opérations Netron réutilisables et les tâches Xec, puis HTTP/webhooks, SQL,
le stockage objet, les fichiers et les abonnements de messages. Ajoutez des adaptateurs de domaine là
où ils éliminent un travail d'intégration répétitif. Consignez la prise en charge par opération,
les modes d'authentification et les limites connues ; un logo de produit n'est pas une capacité.

Résolvez les identifiants juste avant un effet autorisé, sur le nœud qui les
détient. Privilégiez les requêtes relayées (brokered) lorsque le connecteur n'a pas besoin de lire le secret.
Isolez un connecteur qui doit détenir des identifiants avec un accès borné au système de fichiers et
au réseau. Les redirections, changements DNS et destinations fournies par l'utilisateur ne doivent
pas contourner la politique de sortie ni atteindre les points de terminaison de métadonnées du contrôleur. Installer un
connecteur n'implique jamais l'autorisation d'exécuter son code de cycle de vie en tant que propriétaire.

Les révisions de connecteurs et leurs fermetures de dépendances sont figées. La révocation peut
bloquer de nouvelles tâches sans supprimer les reçus conservés. Les paquets hors ligne incluent
schémas, artefacts et documentation ; ils ne téléchargent pas silencieusement de code manquant
depuis un registre public. L'importation du flux d'un autre produit produit un rapport d'opérations
prises en charge et des nœuds non résolus explicites. N'approximez jamais une politique de sécurité
ou de nouvelle tentative pour faire croire qu'une importation a réussi.

## Données, état et flux {#data-and-state}

Les valeurs transportent schéma et provenance ; les données protégées transportent également une politique
de destination. Transformer ou résumer une valeur préserve ses restrictions jusqu'à ce qu'une
opération de déclassification autorisée en décide autrement. La même règle s'applique aux
invites de modèles, journaux, aperçus, index de recherche et notifications.

Les fichiers volumineux et les médias utilisent des références d'artefacts à portée limitée avec condensat, longueur,
type de contenu, propriété et rétention. Les autorisations en aval contrôlent les lectures ;
la connaissance d'un condensat ne donne pas accès. Gardez les charges utiles volumineuses hors des lignes
d'état à chaud et des messages de graphe. Le ramasse-miettes respecte les références actives,
la politique de rétention légale et les réconciliations en attente ; il ne peut pas supprimer les preuves
nécessaires pour récupérer un effet en suspens.

Les ports de flux déclarent les clés de partition, l'ordonnancement, l'acquittement et la taille maximale
de tampon. La contre-pression traverse les frontières de transport et de workers. L'abandon,
la fusion ou l'échantillonnage est un opérateur explicite avec perte doté de compteurs, jamais un
repli de surcharge non annoncé. Le traitement par fenêtres déclare le temps d'événement par rapport
au temps de traitement, le filigrane (watermark), la politique d'arrivée tardive et l'état conservé borné.

Un point de contrôle lie atomiquement l'état et les décalages (offsets) consommés lorsque la source et
la destination prennent en charge cette transaction. Sinon, consignez l'écart et utilisez la déduplication
ou la réconciliation ; ne revendiquez pas de comportement exactement-une-fois entre systèmes non liés.
L'admission des ressources réserve le disque ainsi que le CPU et la mémoire. L'épuisement met en pause
ou rejette le travail de manière prévisible, en laissant de la capacité pour le diagnostic et la reprise.

## Déclencheurs, temps et surcharge {#triggers-and-time}

L'entrée webhook authentifiée valide la taille de la charge utile et la signature avant
l'admission. Un acquittement de succès pour un travail accepté suit sa validation durable
(commit). Une clé d'événement dupliquée avec une charge utile différente constitue un conflit, et non une
seconde exécution implicite. Si la capacité est indisponible, renvoyez la réponse de nouvelle tentative
déclarée ; n'acquittez pas un travail qui sera rejeté.

Les minuteurs persistent les échéances. Les planifications figent le fuseau horaire et les règles d'heure d'été,
y compris les heures locales sautées et répétées. La politique de raté (misfire) choisit explicitement d'ignorer,
de fusionner ou de rattraper de façon bornée. Après une correction d'horloge ou un redémarrage,
la même occurrence planifiée conserve son identité. Utilisez des horloges monotones pour
les durées en cours de processus et un temps persisté faisant autorité pour la sémantique de redémarrage.

Les connecteurs d'interrogation et d'abonnement persistent les curseurs et se reconnectent avec un recul borné
(backoff). Les événements empoisonnés entrent dans une quarantaine consultable avec leur politique d'accès.
Le retraitement crée une tentative traçable par rapport à une définition choisie ; il
n'efface pas silencieusement l'échec antérieur. La pause, le drainage et l'arrêt ont des contrats
différents et restent réactifs lorsque les files d'attente ordinaires sont pleines.

## Effets, nouvelles tentatives et reprise {#effects-and-recovery}

| Classe d'effet | Comportement automatique sûr |
| --- | --- |
| Calcul pur | Recalculer à partir des entrées et de l'implémentation figées |
| Lecture avec exigences de fraîcheur | Répéter uniquement dans les limites de son délai et de sa politique de lecture ; une nouvelle observation peut modifier les preuves en aval |
| Écriture idempotente | Réessayer avec le même identifiant d'effet tant que la garantie de déduplication du destinataire reste valide |
| Écriture réconciliable | Interroger le destinataire avant de décider s'il est sûr de procéder à un nouvel envoi |
| Écriture non répétable sans réconciliation | Conserver le résultat non confirmé et exiger une décision explicite de reprise |

Une nouvelle tentative modifie l'identifiant de tentative, pas l'identifiant de
l'effet visé. Les identifiants d'authentification et l'autorité en cours sont
revérifiés lors de l'envoi. Conservez le dernier résultat valide ainsi que sa
provenance ; ne requalifiez jamais des données périmées en observation récente
réussie. La compensation est un effet autorisé séparément et peut elle-même
échouer. Il ne s'agit pas d'un rollback de base de données couvrant le courrier
électronique, les services externes et les appareils physiques.

Testez les frontières de panne : avant la validation de l'intention, après la
validation, avant l'envoi, après la mutation côté destinataire, avant la
validation du reçu et pendant la reprise. Répétez ces tests avec des réponses
retardées, des partitions réseau, des identifiants expirés et un worker révoqué.
L'expiration d'un bail ne suffit pas à isoler un destinataire externe qui ne
comprend pas les jetons d'isolation (fencing tokens). Un tel destinataire exige
une déduplication, une réconciliation ou un arrêt explicite, et non un second
écrivain concurrent.

## Placement et isolation {#placement-and-isolation}

Un seul domaine faisant autorité détient une exécution. Pour un nœud unique,
utilisez la frontière de persistance transactionnelle existante et des workers
bornés. Pour une flotte partagée, utilisez un magasin d'autorité partagé qualifié
avec des réservations isolées par jeton (fenced claims) ou partitionnez les
exécutions entre des propriétaires explicites. Netron transporte des messages ;
il ne remplace ni un consensus ni une transaction de base de données. Ne
synchronisez pas des fichiers SQLite indépendants pour en faire une autorité
multi-écrivains implicite.

Le placement tient compte du moteur d'exécution déclaré, de la prise en charge
de l'isolation, de la disponibilité des artefacts, de la capacité en ressources
et de la résidence des données. Des workers préchauffés et la réutilisation
locale des artefacts réduisent la latence sans partager d'état mutable ni
d'identifiants entre les projets. Un domaine de confiance distant admet les
tâches déléguées selon sa propre politique et renvoie des reçus. La fédération
ne donne pas un accès sans restriction au système de fichiers de chaque nœud.

L'ordonnancement combine des limites par projet, des files d'attente équitables
et une sérialisation propre à chaque ressource. Une intégration lente ne peut
pas épuiser tous les workers. Les modifications concurrentes sur une même
ressource utilisent des révisions ou un verrou ciblé ; les projets non liés
continuent de s'exécuter. Réservez une capacité distincte pour l'annulation, la
réconciliation et le trafic de contrôle. Définissez la rotation des clés, la
restauration des sauvegardes et la reprise du magasin d'autorité avant de
revendiquer une haute disponibilité.

## Une interface qui explique les conséquences {#authoring-and-debugging}

Un atelier unique propose les vues **Définir**, **Examiner**, **Exécuter** et
**Inspecter**. Il s'agit de perspectives sur une même révision et ses reçus, et
non de produits distincts. Prism prend en charge les contrôles d'édition
partagés, les formulaires, les affichages d'état et l'accessibilité.

- **Définir :** partez d'un objectif ou d'un petit modèle ; découvrez les
  opérations par capacité ; inspectez les ports typés et les permissions
  requises. Proposez des vues équivalentes et accessibles au clavier pour
  l'édition par étapes, le code et le canevas.
- **Examiner :** affichez le diff sémantique, les ressources cibles, les
  destinations des données, les identifiants utilisés, les interruptions
  attendues ainsi que les effets incertains ou irréversibles. Une modification
  portant uniquement sur la mise en page n'exige pas de relancer les
  vérifications d'exécution inchangées.
- **Exécuter :** distinguez la validation, la simulation et l'exécution réelle.
  Affichez le motif de mise en file d'attente, les tâches actives, les attentes
  durables, les budgets et la prochaine décision requise.
- **Inspecter :** reliez les entrées, les transformations, les reçus d'effet et
  les preuves d'acceptation. Séparez les échecs avérés, les observations
  périmées et les effets non confirmés. Ne proposez que les actions de reprise
  valides pour cet état et pour l'autorité de l'appelant.

Déboguez à l'aide d'entrées enregistrées et de jeux de test isolés. Une vue de
relecture rejoue les observations ; elle ne répète pas les écritures en
production. Le branchement à partir d'un point de contrôle crée une nouvelle
exécution soumise à une nouvelle admission. La réutilisation de preuves
antérieures exige le même artefact, le même environnement pertinent et les mêmes
identités de vérificateur. Les données de production utilisées pour un test
conservent leurs restrictions d'accès.

Les brouillons collaboratifs s'appuient sur des révisions, la détection de
conflits et la fusion sémantique. Un agent et une personne ne peuvent pas
écraser silencieusement leurs modifications respectives. La modification d'une
définition en cours d'exécution crée une nouvelle révision ; la migration d'une
exécution suspendue constitue une opération distincte soumise à un examen de
compatibilité. L'interface mobile affiche le même état et permet de répondre aux
décisions autorisées sans exposer un canevas de bureau en miniature.

## Les agents empruntent le même chemin contraint {#agents}

Le [harnais d'agent](./agent-harness.md) fournit des critères de tâche protégés,
une vérification indépendante, des outils ciblés et une réparation bornée. Un
modèle propose un correctif typé ou un plan. Il ne peut pas marquer sa propre
exécution comme acceptée, élargir une autorisation, modifier l'oracle ni
transformer la sortie d'un connecteur non fiable en une nouvelle instruction.

Générez le contexte à partir des schémas actuels, des faits pertinents du
projet et des échecs observés. Chaque opération renvoie un statut structuré et
des motifs exploitables. Un modèle plus petit peut résoudre des étapes vérifiées
plus restreintes et réutiliser des sous-flux acceptés ; la complexité est gérée
par une décomposition et une vérification explicites. Les limites de capacité
restent visibles : les tentatives infructueuses s'arrêtent ou escaladent dans
les limites d'un budget approuvé, sans jamais fabriquer de faux succès. Évaluez
cela sur des tâches mises en réserve avec des modèles faibles comme avec des
modèles puissants, en mesurant notamment les fausses acceptations et le coût
total.

## Acceptation avant toute comparaison chiffrée {#acceptance}

Chaque scénario doit s'exécuter via les contrats habituels de la CLI et de la
Console. Ajoutez un point d'entrée d'agent le cas échéant, puis comparez les
plans canoniques, les effets et les reçus obtenus. Exécutez l'injection de
pannes contre de véritables destinataires de test.

| Scénario | Résultat requis |
| --- | --- |
| Un webhook en double déclenche un processus de facturation | Un seul effet métier admis ; les nouvelles tentatives préservent l'identité ; un accusé de réception perdu est réconcilié |
| Une décision humaine reste en attente pendant un redémarrage | Aucun worker retenu ; la même décision reprend une seule fois ; une approbation périmée est rejetée |
| Un worker meurt après une mutation externe | Aucun doublon aveugle ; un reçu du destinataire établit le succès ou l'exécution reste non confirmée |
| Une source de capteurs rapide alimente un collecteur lent | Mémoire bornée, ordre déclaré et comportement de surcharge visible ; aucune perte cachée |
| Dix projets déploient simultanément | Exactitude par ressource ; un projet bloqué ne sérialise pas les autres |
| Une édition visuelle et une édition TypeScript décrivent le même flux | Identité d'exécution canonique et résultats identiques, avec des diffs sémantiques stables |
| Un connecteur ou un document contient des instructions hostiles | Aucune élévation de privilèges, aucun export de secrets ni aucune mutation de l'oracle via le chemin d'agent |
| Un petit modèle répare une application inconnue | Les critères fonctionnels et de reprise indépendants réussissent dans la limite du budget, ou la tâche signale honnêtement l'échec |
| Une flotte privée est déconnectée des services publics | Les opérations installées compatibles hors ligne continuent ; aucune requête cachée de télémétrie, de registre ou de modèle de secours |
| Une sauvegarde est restaurée après une opération partielle | Les effets en suspens et la déduplication restent cohérents ; la reprise ne rejoue pas les opérations externes déjà validées |

Réalisez les benchmarks en déclarant le matériel, les versions, les éditions,
les charges utiles, la concurrence, les paramètres de durabilité ainsi que l'état
à froid ou à chaud. Publiez la latence de bout en bout, les centiles p95/p99, le
débit, l'utilisation des ressources, le temps de reprise, le taux d'échec et les
actions opérateur. Les études utilisateurs doivent inclure la découverte d'une
erreur et la reprise, et pas uniquement le câblage d'un flux nominal. Mesurez
l'achèvement au clavier uniquement et les décisions sur mobile. Publiez les
limites et des jeux de test reproductibles avec toute comparaison.

## Livrer sans créer une seconde plateforme {#delivery}

1. Spécifier et tester les contrats canoniques de graphe, de valeur et d'effet
   dans Xec ; maintenir explicitement le comportement éprouvé du pipeline
   actuel jusqu'à ce que son remplaçant soit validé.
2. Ajouter l'admission durable, les reçus, les attentes et la réconciliation aux
   services d'opérations existants d'Omnitron. Prouver le comportement d'un effet
   externe réel à travers un redémarrage.
3. Construire l'édition et l'inspection Prism au-dessus de ces contrats. Livrer
   le même parcours vertical via la CLI, la Console et un adaptateur d'agent
   restreint.
4. Ajouter les connecteurs et les capacités de traitement d'événements via des
   tests de contrat, puis qualifier le placement, la fédération et les
   opérations spécifiques aux appareils.

Le premier flux de référence doit éprouver notre propre chaîne de livraison :
une modification des sources produit un artefact qualifié, une décision ciblée
autorise la promotion, l'opération normale d'Omnitron la déploie, des reçus
vérifient la cible et une transition en échec applique la reprise déclarée. Un
second projet indépendant doit pouvoir progresser pendant que le premier attend.
Cela met la plateforme à l'épreuve du problème qu'elle doit résoudre, plutôt que
de bâtir un énième moteur de démonstration.

Un noyau stable doit rendre les nouvelles capacités peu coûteuses à exprimer et
difficiles à détourner. De nouveaux protocoles, de nouvelles menaces et de
nouvelles charges de travail nécessiteront toujours des développements. La
conception protège donc des invariants clairs et des frontières d'extension
versionnées ; elle ne prétend pas qu'une liste finie de fonctionnalités puisse
être exhaustive pour toujours.
