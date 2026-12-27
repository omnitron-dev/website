---
id: "fr/omnitron/resilient-control-plane"
slug: "/fr/docs/omnitron/resilient-control-plane"
title: "Plan de contrôle résilient"
description: "Architecture cible pour les environnements, la promotion vérifiée, le placement, la reprise, la mise à l’échelle et les opérations d’infrastructure déléguées."
locale: "fr"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "2c27fb0ba0b39d4e"
---

# Plan de contrôle résilient {#resilient-control-plane}

Omnitron doit transformer l’intention opérationnelle en un état d’infrastructure vérifié. Un développeur, un opérateur, un ingénieur sécurité ou un agent choisit le résultat souhaité et ses contraintes autorisées. La plateforme prend en charge la planification, l’admission, l’exécution, la reprise et les preuves. Ajouter un bouton pratique autour d’une commande shell non suivie ne satisfait pas ce contrat.

:::info{title="État de la conception — 31 octobre 2026"}
Il s’agit de l’architecture cible et du contrat d’acceptation de l’implémentation. L’[espace de travail de topologie](./topology.md) implémente l’observation, les brouillons de cibles portables, la validation et l’acceptation durable. La vérification des versions existante, la propriété des processus résidents, l’exécution Xec et la surveillance constituent des bases réutilisables.

Le placement automatique à l’échelle du parc, les migrations de topologie admises, l’exécution déléguée par des agents et le basculement avec état ne sont pas implémentés par cet espace de travail. Les modèles et politiques suivants spécifient leur développement ; ce ne sont pas de nouvelles options de configuration déjà activables dans `omnitron.config.ts`.
:::

## Un seul cycle de vie, des responsabilités explicites {#one-lifecycle-explicit-responsibility}

```mermaid
flowchart LR
  Sources["Code, Console, CLI, agents"] --> Intent["Versioned target intent"]
  Intent --> Plan["Validate and plan"]
  Evidence["Inventory, health, capacity, receipts"] --> Plan
  Policy["Identity, policy, budgets"] --> Admission["Admit exact plan"]
  Plan --> Admission
  Admission --> Journal["Durable operation and reservations"]
  Journal --> Execute["Fenced node and service adapters"]
  Execute --> Verify["Readiness and effect verification"]
  Verify --> Evidence
  Evidence --> Reconcile["Explain drift or propose repair"]
  Reconcile --> Plan
```

La boucle de réconciliation est pilotée par les événements, avec une réparation périodique bornée de l’inventaire. Un événement manqué doit retarder la convergence, et non masquer durablement une dérive. Les événements réveillent le contrôleur ; l’état faisant autorité et le journal des opérations décident de ce qu’il est autorisé à faire.

Chaque mutation suit le même cycle de vie. Les adaptateurs de domaine déterminent ce que signifient l’exécution et la vérification. Un redémarrage de processus, une promotion PostgreSQL et un changement de route partagent l’autorisation, la journalisation et l’observabilité ; ils ne partagent pas une restauration universelle fictive.

| Couche | Responsabilités | Ne doit pas dupliquer |
| --- | --- | --- |
| Kysera | Transactions de base de données, outils de requête et mécanismes de migration | Le placement d’infrastructure ou le cycle de vie des nœuds |
| Titan database | Intégration applicative, cycle de vie de la base de données, façade de migration et capacités des fournisseurs | Un second moteur de migration |
| Titan core / Netron | Contrats, propagation du principal, transport, cycle de vie, diagnostics et planification réutilisable des dépendances | La politique de projet ou d’environnement |
| Titan PM | Processus locaux, pools, supervision, disponibilité et workflows en processus | L’ordonnancement de parc ou le basculement de données |
| Mécanisme optionnel de workflow durable | Transitions d’opérations persistées, réconciliation des effets, contrats d’annulation et de compensation | La gestion SSH, SQL ou de conteneurs spécifique à un fournisseur |
| Xec | Exécution locale/distante, SSH, streaming, scripts et annulation | L’admission au déploiement ou la politique de permissions |
| Omnitron | Intention d’environnement, ressources, placement, admission des versions, politique de réparation, adaptateurs et modèles de lecture opérateur | Un autre superviseur de processus, une pile SSH ou un moteur de rôles générique |
| Prism / Console / CLI | Interaction accessible, revue, progression et preuves | Des décisions indépendantes d’ordonnancement ou d’autorisation |
| Application | Déclarations de charges de travail/ressources, disponibilité, reprise métier et contrats de compatibilité | Des frameworks privés de déploiement ou de nouvelle tentative |

Conservez les capacités optionnelles importables indépendamment. Le démon local de base ne doit pas nécessiter de service de consensus, de SDK d’agent, de compte cloud ou d’environnement d’exécution de conteneurs. Les capacités non prises en charge sont découvrables et entraînent un refus précis du plan.

## Audit des fondations existantes {#audit-of-the-existing-foundations}

Ces constats déterminent la séquence d’implémentation plutôt qu’une plateforme de remplacement parallèle.

| Implémentation existante | Réutilisation | Limite à lever avant l’exécution autonome |
| --- | --- | --- |
| Manifestes de version, jalons, `verifiedOn`, attestations et sommes de contrôle d’artefacts | Promouvoir des artefacts immuables vérifiés | Attester la combinaison complète placement/runtime ; l’attestation actuelle sur nœud refuse délibérément une couverture multi-nœuds qu’elle n’a pas mesurée |
| Propriétaire résident et transfert du backend | Maintenir les processus applicatifs en vie pendant le remplacement du backend | L’isolation du propriétaire local ne prouve pas qu’un serveur distant perdu a cessé d’écrire |
| Déploiement de stacks et baux d’exécution sur nœud | Sérialiser les effets de déploiement existants sur l’hôte | L’identité historique `project/deployed/app` et la configuration de nœud par projet ne peuvent pas isoler des stacks ou allocations arbitraires sur un même hôte |
| Pools Titan PM | Concurrence locale, temporisation exponentielle et santé | Les pools d’hôte ne décident ni de la capacité du parc ni du placement par domaine de défaillance |
| Workflows Titan PM | Étapes, ordonnancement des dépendances et compensation | L’état d’exécution est en mémoire ; ce n’est pas un journal de reprise durable |
| Exécution de pipelines | Révisions examinées, sortie bornée, annulation et signalement des exécutions interrompues | Les effets externes interrompus ne sont pas automatiquement rejouables |
| Magasin d’état SQLite et boîtes d’envoi de télémétrie | Durabilité locale et livraison acquittée de manière indépendante | Un accusé de réception de télémétrie n’est ni un quorum de plan de contrôle ni une preuve de reprise de la base de données d’une charge de travail |
| Bail de cluster et synchronisation de configuration | Époques PostgreSQL, transfert du leadership administrateur, arrêts de stacks gérées vérifiés par le destinataire et reprise des applications conservées | Chaque effet supplémentaire requiert l’admission par le propriétaire de sa ressource. La distribution de la configuration et de l’historique des commandes répond à des exigences distinctes. |
| Rôles existants et `@omnitron-dev/access` | Hiérarchie de rôles partagée et correspondance des permissions | La délégation limitée aux ressources, les budgets actifs et les autorisations par étape doivent être appliqués ; les noms de rôles seuls ne les fournissent pas |

Les frontières sources concernées sont `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
et `packages/titan-pm/src/process-workflow.ts`.

Le chemin actuel d’arrêt à distance nécessite également un contrat de cycle de vie confirmé par le nœud : déconnecter le pair du maître ou effacer son statut local ne peut pas compter comme un arrêt des processus distants. Aucune migration automatique ne doit dépendre de ce raccourci. Toutes les modifications de cibles acceptées sont isolées de la configuration exécutable tant qu’un chemin d’exécution ne satisfait pas ces limites.

## Modèle de ressources {#resource-model}

Utilisez un seul modèle d’environnement canonique. Les stacks existantes deviennent sa surface de compatibilité ; ne maintenez pas un ordonnanceur d’environnement distinct à côté du gestionnaire de stacks.

| Ressource | Identité stable et signification |
| --- | --- |
| Projet | Frontière de propriété ; les noms d’affichage peuvent changer sans modifier l’identité |
| Environnement | `dev`, `test`, `stage`, `prod` ou un autre nom ; politique de version, quotas, liaisons et objectifs de disponibilité |
| Charge de travail | Application ou service logique, référence d’artefact, adaptateur d’exécution, ressources, disponibilité et contrat d’état |
| Réplica / allocation | Révision particulière d’une charge de travail placée sur une incarnation de nœud avec des réservations de ressources |
| Nœud | Identité de machine enregistrée, incarnation actuelle, capacités vérifiées et capacité mesurée ; son adresse est remplaçable |
| Pool de nœuds | Ressources éligibles, domaines de défaillance, politique de réserve, frontières de confiance et budget d’acquisition |
| Liaison de service | Relation logique consommateur/fournisseur résolue vers des points de terminaison réels et des références de secrets à l’exécution |
| Ressource de données | Identité de stockage, propriété de réplication/sauvegarde, preuves de reprise, RPO et RTO |
| Route | Relation de trafic ou de publication, stratégie de mise à jour et conditions de disponibilité |
| Opération | Tentative durable de réalisation d’un plan examiné, avec étapes, reçus et état de reprise |

L’identifiant de nœud, l’incarnation de nœud, l’identifiant de charge de travail, l’emplacement de réplica et le PID de processus sont distincts. La réutilisation d’une adresse IP ne doit pas hériter de l’autorité d’exécution ou de l’identité d’écrivain d’un serveur hors service. Un nœud de remplacement s’enrôle en tant que nouvelle incarnation et est vérifié avant son admission.

Les états souhaité, admis et observé constituent des révisions distinctes :

- **Souhaité** décrit la cible acceptée par un acteur autorisé.
- **Admis** identifie le plan exact, l’ensemble d’artefacts, la révision de politique et les réservations de ressources autorisés à produire des effets.
- **Observé** contient les preuves provenant d’un propriétaire ou d’un runtime, son heure d’observation et sa fraîcheur. Une preuve manquante vaut `unknown`, et non zéro, sain ou arrêté.

Chaque ressource dispose d’une propriété explicite de ses champs. Une intention gérée par Git ne peut pas être réécrite silencieusement par la Console ou par un agent. La Console peut y proposer une modification ou agir sur les champs attribués à la politique d’exécution. L’admission résout les conflits plutôt que de s’en remettre au dernier contrôleur ayant écrit.

## Du poste de travail à la production {#from-a-laptop-to-production}

Le développement utilise les sources locales et un retour rapide. Les environnements test, stage et prod consomment des versions immuables soumises à la politique d’environnement. La promotion en production référence la même identité d’artefact vérifiée au lieu de reconstruire à partir de l’arbre de travail courant du développeur. Réutilisez les contrats existants de [manifeste de version et de vérification](./releases.md).

Un ensemble d’artefacts doit identifier les révisions sources, le verrouillage des dépendances, la plateforme/architecture, la compatibilité du runtime, les artefacts applicatifs, l’ensemble de migrations et le schéma de configuration. Les secrets restent des références versionnées. Une rotation de secret ou un changement de politique peut invalider un plan en attente sans exposer de valeurs dans son condensat ou son interface.

Les frontends statiques exigent un choix explicite : une configuration à l’exécution avec un unique bundle immuable, ou des variantes construites et attestées séparément au sein d’un même manifeste de version. Un bundle de test contenant des points de terminaison intégrés en dur ne peut pas être déclaré identique octet pour octet à un bundle de production différent. Les builds multi-architectures conservent de même des sommes de contrôle distinctes dans la même version.

La promotion progresse à travers des jalons propres à chaque environnement : vérification des artefacts, capacité, compatibilité des données, disponibilité des candidats, tests de fumée et contrôles de trafic. Un résultat provenant d’un seul nœud ne peut pas attester tous les réplicas. Persistez les mesures exactes et les conditions de fraîcheur utilisées pour admettre l’environnement suivant.

Exécutez les migrations de schéma une seule fois selon le contrat de coordination existant entre Titan database et Kysera, et non une fois par réplica. Privilégiez les changements de type expand/contract qui permettent aux anciennes et nouvelles révisions applicatives de coexister. Une restauration de version doit évaluer explicitement la compatibilité du schéma et des données ; modifier un lien symbolique applicatif ne peut pas annuler une migration irréversible.

## Placement et capacité de réserve {#placement-and-reserve-capacity}

Séparez la faisabilité du classement. Une machine faiblement chargée mais incompatible n'est pas candidate. Cette distinction apparaît également dans le [modèle d'ordonnancement de Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works) : le travail logique et les allocations de nœuds sont séparés, les contraintes des candidats précèdent la notation, et les plans concurrents nécessitent des vérifications de conflits à l'admission.

Les vérifications de faisabilité comprennent :

- Les autorisations d'environnement/de pool, l'identité et l'incarnation du nœud, ainsi que son état de maintenance ou de quarantaine.
- Le système d'exploitation, l'architecture, la version du runtime et les capacités d'exécution, de stockage et de réseau requises.
- Le CPU, la mémoire, le disque, les E/S et les autres ressources déclarées, y compris les réservations en cours.
- L'accessibilité des services requis, la localité des données et les contraintes d'attachement du stockage.
- La répartition par domaine de panne, l'anti-affinité, la colocalisation requise, les ports et le budget de disponibilité.
- Des preuves de capacité et de santé suffisamment récentes ; des mesures manquantes ne signifient pas que le nœud est inactif.

Classez uniquement les candidats réalisables à l'aide d'une politique versionnée et déterministe. Tenez compte de la marge disponible effective, de la pression, de la localité, de la répartition par domaine de panne, du coût de démarrage attendu et du coût opérationnel. Exposez chaque composante du score et chaque contrainte rejetée dans le plan. Un départage stable des ex æquo empêche tout déplacement inexpliqué entre des nœuds équivalents.

La comptabilisation des ressources doit distinguer les réservations gérées de la charge non gérée. Ne soustrayez pas deux fois la réservation et l'utilisation pour une même charge de travail. Réservez une marge pour le système d'exploitation et tenez compte du chevauchement temporaire lors des déploiements. Actualisez la charge non gérée mesurée et rejetez les plans obsolètes avant de valider les réservations dans le magasin faisant autorité.

Un pourcentage CPU seul est insuffisant : 90 % sur des nombres de cœurs différents ne représentent pas la même capacité, et un service contraint par la mémoire ne peut pas être placé simplement parce que le CPU est inactif. Distinguez l'application stricte de la comptabilisation consultative. Un nœud dépourvu de la capacité d'isolation ou de limitation stricte des ressources requise ne peut pas héberger une charge de travail dont la politique exige cette garantie.

Les nœuds de réserve à chaud sont enregistrés, authentifiés, sains, compatibles et inclus dans l'inventaire avant un incident. Les machines éteintes ou injoignables ne constituent pas une capacité immédiatement utilisable. La politique du pool distingue la réserve d'urgence de la capacité de mise à l'échelle ordinaire et consigne le moment où la reprise consomme la réserve.

Si aucun nœud privilégié ne répond aux critères, une politique d'urgence encadrée peut autoriser un placement temporaire sur un autre nœud éligible, assorti d'une expiration nommée, d'un plafond de ressources et d'une tâche de remédiation. Ce placement doit tout de même satisfaire aux contraintes de sécurité, de données et de disponibilité minimale. N'évincez jamais silencieusement un autre service critique et ne dépassez jamais son quota pour faire paraître le plan réussi.

## Reprise sans propriétaires concurrents {#recovery-without-competing-owners}

La perte du RPC signifie la perte d'observation. Une partition réseau peut laisser l'application d'origine continuer à servir les utilisateurs ou à écrire dans sa base de données. Démarrer un rédacteur unique de remplacement sur la seule base de cet indice est dangereux. Kubernetes documente le même risque d'identité lors de la [suppression forcée d'une instance avec état injoignable](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

La séquence de reprise est explicite :

1. Détectez un SLO non respecté ou une observation obsolète ; classifiez la panne (défaillance de processus, d'hôte, de dépendance, du plan de contrôle ou connectivité inconnue).
2. Appliquez un anti-rebond, un backoff et un budget d'échec partagé. Mettez en quarantaine une révision qui plante ou une dépendance défaillante au lieu de déplacer sans cesse chaque application dépendante.
3. Obtenez l'autorité requise par le contrat d'état de la charge de travail. Isolez (fence) le rédacteur précédent si nécessaire ; un bail de contrôleur expiré ne prouve pas à lui seul que son processus ou son écriture externe s'est arrêté.
4. Sélectionnez et réservez de manière atomique une allocation de remplacement réalisable.
5. Matérialisez les artefacts et la configuration vérifiés. Récupérez ou attachez les données uniquement via l'adaptateur propriétaire et ses preuves de reprise déclarées.
6. Démarrez l'instance et vérifiez sa disponibilité, son identité, ses dépendances et la cohérence des données.
7. Publiez les routes et points de terminaison, drainez l'ancien trafic lorsqu'il est joignable et confirmez le changement.
8. Enregistrez le résultat observé, libérez les réservations obsolètes et signalez toute ressource conservée ou tout effet non résolu. Le nettoyage constitue une action admise à part entière.

Un ancien nœud qui revient après une partition est mis en quarantaine pour réconciliation. Il ne peut pas réclamer son ancienne allocation ni son autorité d'écriture simplement parce qu'il possède la même adresse. Évitez les oscillations de retour automatique (failback) ; passer d'un placement d'urgence à son emplacement définitif nécessite un autre plan et une vérification du budget de disponibilité.

### Contrats d'état {#state-contracts}

| Classe de charge de travail | Preuve de reprise requise |
| --- | --- |
| Gestionnaire de requêtes sans état | Artefact vérifié, réplica prêt, appartenance au routage et comportement des requêtes tolérant aux doublons |
| Worker de file d'attente ou périodique | Propriété du bail/de la réclamation, sémantique d'acquittement et idempotence ou déduplication des effets |
| Rédacteur unique | Preuve d'isolation (fencing) acceptée par l'autorité de données ou de ressources avant le démarrage d'un autre rédacteur |
| Base de données répliquée | Mandat/leader confirmé par l'adaptateur, position de réplication, politique de quorum et isolation de l'ancien nœud primaire |
| Service restauré depuis une sauvegarde | Sauvegarde/somme de contrôle vérifiée, fin de restauration, position de rejeu et borne explicite de perte de données acceptée |
| État local au nœud sans source de reprise | Placement bloqué avec un motif précis de données manquantes |

Les objectifs RPO et RTO sont des cibles déclarées, et non des promesses déduites de la santé d'un conteneur. Mesurez la reprise réalisable par rapport à ces objectifs. PostgreSQL, Redis, le stockage objet et les autres services avec état conservent leurs propres protocoles de reprise. Ne remplacez pas ces protocoles par une copie générique de volume et ne confondez pas la réplication de surveillance avec la réplication des données applicatives.

## Mise à l'échelle au bon niveau {#scaling-at-the-correct-level}

Titan PM contrôle la concurrence locale des pools. Omnitron contrôle les allocations de la flotte et la capacité agrégée des charges de travail. Chaque variable de décision n'a qu'un seul propriétaire. La politique de flotte définit un budget de workers par allocation afin que des contrôleurs locaux et globaux indépendants ne puissent pas multiplier mutuellement leurs décisions de mise à l'échelle.

Utilisez les signaux de charge de travail en plus de la pression sur les ressources : centiles de latence, âge/profondeur des files d'attente, débit, saturation de la boucle d'événements, coût de démarrage et budget d'erreur. Les politiques bornent le nombre minimal et maximal de réplicas, la vitesse de variation, les fenêtres de stabilisation, le temps de refroidissement (cooldown) et le coût total en ressources. Une file d'attente qui grossit à cause d'une base de données indisponible ne doit pas déclencher un nombre illimité de workers.

Des métriques inconnues ou obsolètes bloquent la réduction d'échelle. La phase de préchauffage et la disponibilité déterminent si un nouveau réplica est éligible à la mesure. Des signaux multiples exigent des règles de combinaison explicites. Kubernetes HPA fournit une [référence utile pour le conservatisme en cas de métriques manquantes et la stabilisation](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) ; Omnitron doit exposer ses propres entrées et limites décisionnelles plutôt que de copier aveuglément une formule de pourcentage.

Séparez la mise à l'échelle des charges de travail de l'acquisition de nœuds. Utilisez d'abord la capacité enregistrée appropriée, puis consommez les réserves approuvées. Le provisionnement de machines spécifique à un fournisseur est facultatif et requiert sa propre politique de coût, d'identifiants et de domaine de panne. Les charges de travail bare-metal, virtuelles et conteneurisées restent exprimables sans intégration cloud obligatoire.

## Opérations durables et disponibilité du plan de contrôle {#durable-operations-and-control-plane-availability}

Un journal d'opérations enregistre l'intention immuable et chaque transition d'état. L'enregistrement minimal comprend les identifiants d'opération et d'étape, l'acteur ou la délégation, les identifiants et incarnations cibles, la génération souhaitée, les empreintes d'artefacts et d'arguments, la révision de la politique, les réservations de ressources, l'époque d'autorité, l'échéance, la tentative, les effets attendus et le contrat de reprise.

Enregistrez l'admission, les réservations, l'état de l'opération et l'entrée de boîte d'envoi (outbox) de manière atomique. Une réponse perdue est réconciliée par identifiant d'opération. Une nouvelle tentative de livraison au niveau du transport peut répéter une requête ; le reçu durable du nœud permet de distinguer cette répétition d'un nouvel effet. Ne promettez pas une exécution externe exactement une fois : les adaptateurs doivent soit dédupliquer un identifiant d'effet stable, soit déterminer son résultat existant avant toute nouvelle tentative.

Les états d'opération utiles sont `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` et `needs-intervention`. Une échéance dépassée peut produire `unknown`. L'annulation reste une demande tant que l'exécuteur n'a pas confirmé ce qui a été arrêté. La compensation est une opération distincte dotée de ses propres reçus et échecs ; elle ne doit pas s'exécuter en parallèle d'un effet non résolu.

Réutilisez et extrayez les mécanismes de workflow existants de Titan dans une capacité optionnelle d'exécution durable à mesure que leurs contrats de stockage et de réconciliation sont implémentés. Maintenez la compatibilité de la façade PM en processus existante. N'introduisez pas un autre moteur d'exécution de DAG dans Omnitron, un autre ordonnanceur dans Console, ni une promesse de workflow persistant reposant sur une table en mémoire.

Le magasin d'autorité prend en charge deux modes explicites :

| Mode | Garantie et limite |
| --- | --- |
| Contrôleur local / unique | Transactions SQLite et reçus durables sur une seule autorité ; les charges de travail existantes survivent au redémarrage du contrôleur, mais la perte de la machine d'autorité nécessite une restauration |
| Contrôleur HA | Un seul historique transactionnel faisant autorité, admission compare-and-swap, époques d'isolation monotones et sémantique de basculement certifiée ; aucune mutation sans autorité |

Le fournisseur HA peut utiliser un déploiement PostgreSQL exploité de manière indépendante via la base de données Titan/Kysera lorsque sa configuration de réplication et de basculement respecte ce contrat. Un fournisseur optionnel éprouvé reposant sur un consensus constitue une autre implémentation, pas une nouvelle dépendance obligatoire. Ne construisez pas un second algorithme de consensus simplifié autour de la classe d'élection actuelle. Les capacités du magasin doivent être vérifiées, et non déduites du nom du produit. Les [garanties documentées d'etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/) illustrent pourquoi les lectures faisant autorité, les écritures validées et les veilles asynchrones constituent des garanties différentes.

Les époques d'exécution sont vérifiées et persistées par le propriétaire de l'effet. Un JWT valide ou la conviction d'un contrôleur qu'il est leader est insuffisant. Une restauration d'état sur un nœud, une restauration du magasin d'autorité et un ré-enregistrement de nœud exigent une réconciliation explicite de l'incarnation et de l'époque. Le magasin de contrôle et son chemin d'amorçage ne peuvent pas dépendre uniquement d'une application que le contrôleur indisponible doit d'abord démarrer.

## Sécurité et parité des agents {#security-and-agent-parity}

Étendez le système de rôles et d'autorisations existant ; n'ajoutez pas de liste d'autorisation réservée aux agents. La portée des ressources couvre l'organisation/le projet, l'environnement, la charge de travail, le pool de nœuds, la ressource de données et l'opération. Les capacités distinguent la lecture, la conception, l'admission, l'exécution, l'annulation, la promotion, le drainage, la modification de politique et la destruction de ressources conservées.

L'autorité effective d'un agent correspond à l'intersection des droits actuels de son propriétaire, de sa délégation, de la portée propre à l'exécution, de l'expiration, des budgets et de la politique. Une approbation satisfait une condition d'approbation requise ; elle n'accorde pas une permission manquante. Revérifiez l'autorité à l'admission et à chaque effet privilégié. La révocation empêche les effets futurs et invoque la politique de confinement déclarée pour le travail déjà en cours d'exécution. Consultez [opérations déléguées](./agents.md).

Le nœud s'enregistre avec une identité machine et une relation de confiance vérifiée. Liez l'identité de transport à l'identifiant du nœud émetteur ; authentifiez les messages d'élection et de contrôle ; restreignez la portée des identifiants d'exécution éphémères à l'audience, aux ressources, à l'opération et à l'époque. Remplacez le recours aux revendications d'appartenance anonymes et aux secrets de signature de nœuds largement réutilisables avant toute automatisation HA.

Les plans exposent les effets et les identités des ressources sans valeurs secrètes. Les secrets sont résolus par le courtier privilégié au moment de l'exécution et masqués dans les journaux, les reçus et les exports. Une opération SSH ou par script arbitraire dispose de l'autorité système de son compte cible ; elle ne peut pas hériter d'une permission restreinte de type « réparer un seul service » simplement parce qu'elle est encapsulée dans un appel d'API.

L'intention d'audit précède les effets et le résultat suit la vérification. Une copie d'audit consultable peut être temporairement indisponible si le journal d'autorité durable enregistre l'opération ; une défaillance du journal faisant autorité bloque les nouveaux effets. Exportez l'audit de sécurité vers un collecteur indépendant régi par une politique de rétention. Une table locale en ajout seul n'est pas infalsifiable face à un administrateur de l'hôte.

## Interaction produit {#product-interaction}

L'espace de travail d'environnement de la Console doit maintenir visibles le périmètre, la génération souhaitée et l'état de santé actuel sans dupliquer de grands titres. Proposez des vues par charge de travail logique, placement physique, dépendance aux données et routage sur le même modèle de ressources. Les styles de ligne et les preuves de l'inspecteur distinguent les relations déclarées, observées et inconnues.

La sélection d'un environnement affiche sa version vérifiée, sa disponibilité, la pression sur la capacité et les réserves, ainsi que les opérations actives. L'édition d'une charge de travail ouvre un inspecteur compact pour les répliques, les besoins en ressources, le runtime, les liaisons et la politique. Le glissement d'un placement crée une proposition à l'état de brouillon ; seul un plan examiné et admis peut l'exécuter.

L'examen présente les nœuds retenus et rejetés, les écarts de ressources, le trafic affecté, l'impact sur la disponibilité, les exigences de récupération des données et les limites de compensation. L'exécution affiche la progression réelle des étapes, les horodatages et les reçus. Les travaux à l'issue inconnue restent visibles avec l'action de diagnostic sûre suivante. Aucun pourcentage factice n'est affiché pour une opération dont la durée ne peut être estimée.

Utilisez la gestion du focus Prism/MUI, des inspecteurs réactifs et des commandes clavier. Les mêmes identifiants sémantiques d'opération et les mêmes erreurs structurées pilotent la sortie JSON de la CLI et les outils d'agent. Les vues enregistrées, les raccourcis clavier et la disposition topologique sont des préférences utilisateur ; ils ne modifient pas l'infrastructure. Privilégiez les mises à jour événementielles incrémentales et les lectures d'inventaire regroupées plutôt que l'interrogation de toute la flotte séparément depuis chaque panneau.

## Entrée distribuée et publication de services {#distributed-ingress-and-service-publication}

Le modèle prend en charge les passerelles, les services d'origine, les workers de protection et les contrôleurs de publication en tant que charges de travail et relations typées ordinaires. Séparez la périphérie trafic de la périphérie contrôle/publication : un éditeur Onionbalance n'est pas un proxy HTTP sur le chemin des requêtes. Sa [conception](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) éclaire cette frontière d'adaptateur. Les défenses de point d'introduction Tor et un défi de preuve de travail HTTP sont des mécanismes différents, dotés de métriques et de politiques distinctes.

Les adaptateurs de routage déclarent des vérifications sûres de mise à jour/retour arrière, de propagation et de disponibilité. La capacité de réserve et les domaines de défaillance indépendants s'appliquent également aux workers de protection. La charge liée à la protection ne doit pas consommer les dernières ressources du plan de contrôle ni contourner silencieusement l'isolation de l'origine. Chaque adaptateur optionnel signale les capacités qu'il implémente réellement.

## Paliers de livraison {#delivery-gates}

| Palier | Résultat requis avant activation |
| --- | --- |
| Observation et espace de travail cible | Preuves qualifiées par nœud ; états inconnus ; schémas fermés ; protection contre les éditions concurrentes ; aucune mutation implicite du runtime |
| Exécution durable | Noyau de workflow partagé, étapes/boîte d'envoi/reçus persistés, incertitude explicite, propriété des effets authentifiée par le nœud, noms sûrs pour l'allocation et cycle de vie distant délimité |
| Placement sans état et réparation | Réservations, capacité fraîche, domaines de défaillance, disponibilité/routage, exécution cloisonnée, utilisation bornée de la réserve et reprise après redémarrage |
| Récupération avec état | Adaptateurs par service ; sauvegardes/réplication testées ; preuves RPO/RTO ; cloisonnement des anciens rédacteurs ; refus lorsque les preuves sont insuffisantes |
| Autorité HA | Sémantique de stockage certifiée, tests de contention multi-contrôleurs, époques durables, gestion des partitions et amorçage/restauration indépendants |
| Mise à l'échelle et acquisition adaptatives | Politique multi-signaux stabilisée, coordination des budgets locaux/globaux, limites de coût, sûreté de réduction d'échelle et décisions explicables |

Privilégiez par défaut l'observation et les plans examinés. N'activez les actions automatiques bornées par environnement qu'après le passage du palier correspondant par l'adaptateur et la politique. Une opération non prise en charge reste un refus explicite de capacité, et non un déploiement « réussi » incomplet.

La matrice de vérification doit inclure les requêtes/réponses perdues, la livraison en double, les pannes avant/après validation, le remplacement de nœud à la même adresse, les partitions et les leaders obsolètes, la dérive d'horloge, les disques pleins, les autorisations expirées/révoquées, les métriques obsolètes, les conflits de ports, les réservations concurrentes, les artefacts défectueux, les migrations en échec, les gestionnaires tardifs, les compensations échouées et le retour d'un ancien rédacteur. Exécutez les mêmes scénarios via la CLI et la Console, et prouvez que les applications non liées restent en cours d'exécution lors des mises à niveau du plan de contrôle.

Une implémentation initiale est livrable lorsque l'ensemble des capacités annoncées est vérifié, que les cas non pris en charge sont explicites et que les procédures de récupération reproduisent les preuves stockées. La qualité industrielle réside dans la solidité et la clarté de ces garanties, et non dans le nombre de contrôles ou d'adaptateurs exposés d'emblée.

## Audit et conception du déploiement multi-projets {#multi-project-deployment-audit-and-design}

Le plan de contrôle utilise un enregistrement de projet pour la propriété, une pile pour l'environnement prévu, une empreinte de manifeste pour l'artefact, ainsi qu'une identité de nœud et une époque de propriétaire pour l'exécution. Les opérateurs humains et les agents utilisent les mêmes méthodes Netron authentifiées. Une cible peut héberger plusieurs projets. L'infrastructure partagée nécessite un propriétaire et des consommateurs explicites.

| Frontière | Comportement implémenté | Implication opérationnelle |
| --- | --- | --- |
| Source et build | Un build soumis fige les révisions du projet et du SDK. Le contrôleur planifie des projets distincts dans des créneaux bornés. Chaque tâche possède ses propres journaux, son annulation et son répertoire de build. | Une autre équipe peut soumettre un build pendant qu'un build est en cours. Une soumission en double pour le même projet identifie sa tâche existante. |
| Capacité du builder | Les tâches attendent en ordre FIFO sur un contrôleur dont les créneaux sont pleins. L'enregistrement de la tâche survit au remplacement du contrôleur. | La CLI et la Console exposent les résultats en file d'attente, en cours, arrêté, en échec, interrompu et terminé. L'absence de reçu de fin nécessite une inspection. |
| Transport d'artefacts | Un build sur contrôleur peut publier ses artefacts vérifiés vers un magasin compatible S3 configuré et enregistrer l'empreinte d'index. Un tirage vérifie les fichiers par rapport à l'index et admet le manifeste avant d'exposer la version dans le catalogue récepteur. | Un builder et un contrôleur de déploiement doivent avoir accès au même magasin. Un point de terminaison MinIO en boucle locale sur chaque hôte peut désigner des compartiments différents. |
| Admission cible | La vérification de version et le démarrage de la pile partagent les vérifications de source, de palier, de runtime et de placement. Une application figée fournit son propre SDK. | Les environnements de test et de production peuvent avoir un placement différent. Diagnostiquez les octets de version manquants, les entrées sources divergentes et un runtime incompatible avant de modifier les processus. |
| Propriété des mutations | Le contrôleur obtient des baux de déploiement renouvelables pour les nœuds affectés. Une commande distante ambiguë conserve son cloisonnement d'exécution malgré une perte de connexion. | Des nœuds distincts admettent des rédacteurs indépendants. Les mutations natives sur un hôte partagé sont actuellement sérialisées. Un déploiement immuable peut attendre un détenteur identifié tout en libérant tous les autres baux cibles. Un délai d'attente dépassé nécessite une observation de l'opération précédente. |
| Données et retour arrière | Les sommes de contrôle de migration, l'historique de déploiement, les preuves de lancement du runtime et la disponibilité de l'application sont des observations distinctes. | N'appliquez à nouveau un artefact vérifié précédent qu'après avoir vérifié sa compatibilité avec les données. Une migration additive peut survivre à un retour arrière. Un processus hérité sans attestation est affiché comme non signalé. |
| Supervision | Un propriétaire résident maintient les processus applicatifs en vie lors d'un transfert de backend compatible. Le remplacement du propriétaire dispose de son propre cycle de vie et de ses propres vérifications de capacité. | Une équipe applicative peut déployer vers un nœud compatible pendant qu'une autre équipe qualifie une mise à jour de la plateforme. Le remplacement d'un propriétaire partagé nécessite sa propre fenêtre de maintenance examinée. |

### Isolation sur un hôte partagé {#isolation-on-a-shared-host}

Le nœud récepteur conserve la déclaration d'infrastructure, l'état observé et les identifiants de service pour chaque projet et chaque pile. Les contrôleurs actuels ne demandent que les identifiants de base de données, de cache et de stockage déclarés pour le déploiement. Une demande d'identifiants sans périmètre est refusée sur un nœud hébergeant plusieurs allocations. Les noms de conteneurs, les ports publiés qui se chevauchent et une source de montage partagée avec un utilisateur disposant d'un accès en écriture entrent en conflit avec une autre allocation enregistrée. Les montages partagés en lecture seule restent utilisables. Une instance d'infrastructure vérifiée à périmètre unique héritée lors du transfert peut continuer à servir sa pile d'origine.

Un créneau de build isole la planification, l'annulation et le répertoire de build. Le code de projet enregistré s'exécute toujours avec le compte système du builder. Utilisez des builders et des ressources de test distincts pour des projets qui ne se font pas mutuellement confiance. Les rôles d'opérateur de contrôleur couvrent actuellement l'ensemble des projets enregistrés. Le provisionnement de nœud et l'infrastructure accessible en écriture utilisent encore un bail au niveau de l'hôte. La récupération d'application conservée dans un cluster enrôlé dispose d'opérations signées distinctes. Son adaptateur de déploiement exige un cloisonnement du destinataire avant de pouvoir admettre une nouvelle version distante.

### Exigences pour les opérations indépendantes sur un hôte partagé {#requirements-for-independent-operations-on-a-shared-host}

Le bail d'écriture natif exclusif actuel protège également les opérations globales à l'hôte telles que le provisionnement d'un service d'exécution ou la modification de l'entrée. Le réduire en toute sécurité exige que le récepteur prouve l'ensemble d'écriture de chaque mutation. Les emplacements d'application et les identifiants appartiennent à un projet et à une pile. Un port publié appartient à une adresse et à un protocole liés. Une migration de base de données appartient à une base de données physique et à un espace de noms de migration. Un service système ou un volume partagé n'a qu'un seul propriétaire déclaré. Plusieurs contrôleurs doivent acquérir ces ressources dans un ordre déterministe et revalider la propriété côté récepteur avant d'appliquer une mutation.

Une opération de déploiement doit conserver son principal initiateur authentifié, le projet et la pile, le manifeste immuable et la sélection précédente, l'époque du propriétaire observée, l'ensemble de ressources et les reçus par phase. La récupération observe d'abord chaque effet achevé. Un worker peut réessayer une lecture ou un téléversement adressé par le contenu. Répéter une migration incertaine, un arrêt de processus ou une bascule de trafic nécessite une réconciliation avec le service propriétaire. Les clients peuvent se reconnecter en toute sécurité au même identifiant d'opération.

Le build actuel s'exécute sur le contrôleur ou dans un builder CI natif explicitement configuré. Le routage automatique d'un build vers un worker Linux enrôlé requiert un environnement de build déclaré, une politique de confiance, des limites de ressources et une révision source portable. Les machines de développement peuvent être la seule source d'un commit privé. Un worker doit vérifier la révision Git fournie et le verrou de registre avant d'exécuter du code de projet dans son environnement de build. Les identifiants d'application actifs doivent rester en dehors de cet environnement.

### Scénarios d'acceptation {#acceptance-scenarios}

* Soumettez deux projets, annulez une troisième tâche en file d'attente, puis observez la progression et les états de sortie indépendants dans la CLI et la Console.
* Remplacez le contrôleur après l'écriture d'un manifeste final et avant la livraison du résultat d'une tâche. Récupérez le résultat depuis le manifeste. Si le manifeste est absent, signalez l'interruption.
* Tentez une seconde écriture vers une cible occupée. Signalez le détenteur et le périmètre sans émettre d'autre mutation. Un déploiement vers une cible disjointe peut se poursuivre.
* Coupez la liaison RPC après une requête modifiant l'état et avant sa réponse. Conservez le cloisonnement, reconnectez-vous et inspectez l'effet enregistré avant de continuer.
* Exercez les transitions avant et arrière sur l'exécutable Node et l'ABI réels. Vérifiez indépendamment l'artefact admis, la disponibilité de l'application, le registre des migrations de base de données et le trafic restauré.
