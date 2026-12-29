---
id: "fr/omnitron/resilient-control-plane"
slug: "/fr/docs/omnitron/resilient-control-plane"
title: "Plan de contrôle résilient"
description: "Architecture cible pour les environnements, la promotion vérifiée, le placement, la reprise, la mise à l'échelle et les opérations d'infrastructure déléguées."
locale: "fr"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "f960e8899d1b565c"
---

# Plan de contrôle résilient {#resilient-control-plane}

Omnitron doit transformer l'intention opérationnelle en un état d'infrastructure vérifié. Un
développeur, un opérateur, un ingénieur sécurité ou un agent choisit le résultat souhaité et ses
contraintes autorisées. La plateforme prend en charge la planification, l'admission, l'exécution, la reprise et les preuves.
Ajouter un simple bouton autour d'une commande shell non suivie ne satisfait pas ce contrat.

:::info{title="État de la conception — 31 octobre 2026"}
Ce document présente l'architecture cible et le contrat d'acceptation de l'implémentation. L'[espace de travail de topologie](./topology.md) implémente l'observation, les ébauches de cibles portables,
la validation et l'acceptation durable. La vérification des releases existante, la détention des processus
résidents, l'exécution Xec et la surveillance constituent des fondations réutilisables.

Le placement automatique à l'échelle du parc, les migrations de topologie admises, l'exécution
déléguée par agent et le basculement avec état ne sont pas implémentés par cet espace de travail. Les modèles
et politiques suivants spécifient leur développement ; il ne s'agit pas de nouvelles options de configuration
pouvant déjà être activées dans `omnitron.config.ts`.
:::

## Un cycle de vie unique, une responsabilité explicite {#one-lifecycle-explicit-responsibility}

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

La boucle de réconciliation est pilotée par les événements, avec une réparation périodique bornée de l'inventaire.
Un événement manqué doit retarder la convergence, et non masquer durablement une dérive. Les événements réveillent le
contrôleur ; l'état faisant autorité et le journal des opérations décident de ce qu'il est autorisé à faire.

Chaque mutation suit le même cycle de vie. Les adaptateurs de domaine déterminent ce que signifient l'exécution
et la vérification. Un redémarrage de processus, une promotion PostgreSQL et un changement de route partagent
l'autorisation, la journalisation et l'observabilité ; ils ne partagent pas un retour arrière universel fictif.

| Couche | Responsabilités | Ne doit pas dupliquer |
| --- | --- | --- |
| Kysera | Transactions de base de données, facilités de requêtage et mécanismes de migration | Placement d'infrastructure ou cycle de vie des nœuds |
| Titan database | Intégration applicative, cycle de vie des bases de données, façade de migration et capacités des fournisseurs | Un second moteur de migration |
| Titan core / Netron | Contrats, propagation du principal, transport, cycle de vie, diagnostics et planification réutilisable des dépendances | Politique de projet ou d'environnement |
| Titan PM | Processus locaux, pools, supervision, disponibilité et workflows en processus | Ordonnancement du parc ou basculement des données |
| Facilité optionnelle de workflow durable | Transitions d'opérations persistées, réconciliation des effets, contrats d'annulation et de compensation | Gestion SSH, SQL ou des conteneurs spécifique à un fournisseur |
| Xec | Exécution locale/distante, SSH, streaming, scripts et annulation | Admission de déploiement ou politique d'autorisation |
| Omnitron | Intention d'environnement, ressources, placement, admission des releases, politique de réparation, adaptateurs et modèles de lecture opérateur | Un autre superviseur de processus, une pile SSH ou un moteur de rôles générique |
| Prism / Console / CLI | Interaction accessible, revue, progression et preuves | Décisions indépendantes d'ordonnancement ou d'autorisation |
| Application | Déclarations de charge de travail/ressources, disponibilité, reprise métier et contrats de compatibilité | Frameworks privés de déploiement ou de nouvelle tentative |

Conservez les capacités optionnelles importables de manière indépendante. Le démon local de base ne doit
pas nécessiter de service de consensus, de SDK d'agent, de compte cloud ou de moteur d'exécution de conteneurs.
Les capacités non prises en charge sont découvrables et provoquent un refus précis du plan.

## Audit des fondations existantes {#audit-of-the-existing-foundations}

Ces constats déterminent la séquence d'implémentation plutôt qu'une plateforme de remplacement parallèle.

| Implémentation existante | Réutilisation | Limite à lever avant l'exécution autonome |
| --- | --- | --- |
| Manifestes de release, portes, `verifiedOn`, attestations et sommes de contrôle des artefacts | Promouvoir des artefacts immuables vérifiés | Attester la combinaison complète placement/runtime ; l'attestation actuelle sur nœud refuse délibérément la couverture multi-nœuds qu'elle n'a pas mesurée |
| Détenteur résident et transfert du backend | Maintenir les processus applicatifs en vie lors du remplacement du backend | L'isolation locale du détenteur ne prouve pas qu'un serveur distant perdu a cessé d'écrire |
| Déploiement de pile et baux d'exécution sur nœud | Sérialiser les effets de déploiement existants sur l'hôte | L'identité héritée `project/deployed/app` et la configuration de nœud par projet ne peuvent pas isoler des piles/allocations arbitraires sur un même hôte |
| Pools Titan PM | Concurrence locale, temporisation et santé | Les pools d'hôtes ne décident ni de la capacité du parc ni du placement par domaine de panne |
| Workflows Titan PM | Étapes, ordonnancement des dépendances et compensation | L'état d'exécution est en mémoire ; ce n'est pas un journal de reprise durable |
| Exécution de pipelines | Révisions examinées, sortie bornée, annulation et signalement des exécutions interrompues | Les effets externes interrompus ne sont pas automatiquement rejouables |
| Magasin d'état SQLite et boîtes d'envoi de télémétrie | Durabilité locale et livraison acquittée de manière indépendante | Un accusé de réception de télémétrie n'est ni un quorum du plan de contrôle ni une preuve de reprise de la base de données d'une charge de travail |
| Bail de cluster et synchronisation de configuration | Époques PostgreSQL, transfert du leadership administrateur, arrêts de piles gérées vérifiés par le destinataire et reprise des applications conservées | Chaque effet supplémentaire requiert l'admission par son propriétaire de ressource. La distribution de la configuration et de l'historique des commandes obéit à des exigences distinctes. |
| Rôles existants et `@omnitron-dev/access` | Hiérarchie de rôles partagée et correspondance des permissions | La délégation portée par ressource, les budgets en direct et les autorisations par étape doivent être appliqués ; les noms de rôles seuls ne les fournissent pas |

Les frontières sources pertinentes sont `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
et `packages/titan-pm/src/process-workflow.ts`.

Des contrats `stack.stop` et `stack.resume-installed` signés, isolés par bail et confirmés par le nœud
sont implémentés pour les nœuds enregistrés (déconnecter un pair ou effacer
l'état local ne compte jamais comme l'arrêt des processus distants). Les allocations héritées non liées
et les mutations supplémentaires du plan de contrôle (nouveaux déploiements,
approvisionnement et basculement avec état) nécessitent encore leurs propres portes d'admission. Toutes les
modifications de cible acceptées restent isolées de la configuration exécutable tant qu'un
chemin d'exécution ne satisfait pas ces limites.

## Modèle de ressources {#resource-model}

Utilisez un seul modèle d'environnement canonique. Les piles existantes en deviennent la surface de compatibilité ;
ne maintenez pas un ordonnanceur d'environnement indépendant à côté du gestionnaire de piles.

| Ressource | Identité stable et signification |
| --- | --- |
| Projet | Frontière de propriété ; les noms d'affichage peuvent changer sans modifier l'identité |
| Environnement | `dev`, `test`, `stage`, `prod` ou un autre nom ; politique de release, quotas, liaisons et objectifs de disponibilité |
| Charge de travail | Application/service logique, référence d'artefact, adaptateur de runtime, ressources, disponibilité et contrat d'état |
| Réplica / allocation | Révision particulière d'une charge de travail placée sur une incarnation de nœud avec des réservations de ressources |
| Nœud | Identité de machine enregistrée, incarnation actuelle, capacités vérifiées et capacité mesurée ; son adresse est remplaçable |
| Pool de nœuds | Ressources éligibles, domaines de panne, politique de réserve, frontières de confiance et budget d'acquisition |
| Liaison de service | Relation logique consommateur/fournisseur résolue vers des points de terminaison réels et des références de secrets lors de l'exécution |
| Ressource de données | Identité de stockage, propriété de la réplication/sauvegarde, preuves de reprise, RPO et RTO |
| Route | Relation de trafic ou de publication, stratégie de mise à jour et conditions de disponibilité |
| Opération | Tentative durable de réaliser un plan examiné, avec étapes, reçus et état de reprise |

L'identifiant de nœud, l'incarnation de nœud, l'identifiant de charge de travail, l'emplacement de réplica et le PID de processus sont distincts.
La réutilisation d'une adresse IP ne doit pas hériter de l'autorité d'exécution ni de l'identité d'écrivain
d'un serveur mort. Un nœud de remplacement s'enregistre en tant que nouvelle incarnation et est vérifié avant admission.

Les états souhaité, admis et observé sont des révisions distinctes :

- **Souhaité** décrit la cible qu'un acteur autorisé a acceptée.
- **Admis** identifie exactement le plan, le jeu d'artefacts, la révision de politique et les réservations
  de ressources autorisés à produire des effets.
- **Observé** contient les preuves provenant d'un propriétaire/runtime, leur heure d'observation et leur
  fraîcheur. Une preuve manquante est `unknown`, et non zéro, saine ou arrêtée.

Chaque ressource possède une propriété explicite de ses champs. L'intention gérée par Git ne peut pas être
réécrite silencieusement par Console ou par un agent. Console peut y proposer une modification, ou exploiter
les champs attribués à la politique de runtime. L'admission résout les conflits plutôt que de s'en remettre
au dernier contrôleur ayant écrit.

## De l'ordinateur portable à la production {#from-a-laptop-to-production}

Le développement utilise le code source local et des retours rapides. Les environnements test/stage/prod consomment des
releases immuables selon la politique d'environnement. La promotion en production référence la même identité
d'artefact vérifiée au lieu de reconstruire à partir de l'arbre de travail courant du développeur.
Réutilisez les contrats existants de [manifeste de release et vérification](./releases.md).

Un jeu d'artefacts doit identifier les révisions sources, le verrouillage des dépendances, la plateforme/architecture,
la compatibilité du runtime, les artefacts applicatifs, le jeu de migrations et le schéma de configuration.
Les secrets restent des références versionnées. Une rotation de secret ou un changement de politique peut invalider
un plan en attente sans exposer de valeurs dans son condensat ou son interface utilisateur.

Les frontends statiques nécessitent un choix explicite : une configuration à l'exécution avec un unique bundle
immuable, ou des variantes construites et attestées séparément au sein d'un même manifeste de release. Un bundle
de test contenant des points de terminaison figés à la compilation ne peut pas être déclaré identique octet pour octet à un autre bundle
de production. De même, les builds multi-architectures conservent des sommes de contrôle distinctes dans la même release.

La promotion progresse à travers des portes spécifiques à chaque environnement : vérification des artefacts, capacité,
compatibilité des données, disponibilité des candidats, tests de fumée et vérifications du trafic. Le résultat d'un
seul nœud ne peut pas attester chaque réplica. Persistez les mesures exactes et les conditions de fraîcheur
utilisées pour admettre l'environnement suivant.

Exécutez les migrations de schéma une seule fois selon le contrat de coordination existant Titan database/Kysera,
et non une fois par réplica. Privilégiez les évolutions par expansion/contraction permettant aux anciennes et nouvelles
révisions applicatives de se chevaucher. Un retour arrière de release doit explicitement évaluer la compatibilité du schéma et
des données ; modifier un lien symbolique applicatif ne peut pas annuler une migration irréversible.

## Placement et capacité de réserve {#placement-and-reserve-capacity}

Séparez la faisabilité du classement. Une machine faiblement chargée mais incompatible n'est pas candidate. Cette distinction apparaît également dans le [modèle d'ordonnancement de Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works) : le travail logique et les allocations de nœuds sont distincts, les contraintes des candidats précèdent la notation, et les plans concurrents nécessitent des vérifications de conflit à l'admission.

Les vérifications de faisabilité incluent :

- Les permissions d'environnement/de pool, l'identité et l'incarnation du nœud, ainsi que l'état de maintenance/quarantaine.
- Le système d'exploitation, l'architecture, la version du runtime et les capacités d'exécution, de stockage et de réseau requises.
- Le CPU, la mémoire, le disque, les E/S et les autres ressources déclarées, y compris les réservations en cours.
- L'accessibilité des services requis, la localité des données et les contraintes d'attachement du stockage.
- La répartition par domaine de panne, l'anti-affinité, la colocalisation requise, les ports et le budget de disponibilité.
- Des preuves de capacité et de santé suffisamment récentes ; des mesures manquantes ne signifient pas qu'un nœud est inactif.

Ne classez que les candidats réalisables à l'aide d'une politique versionnée et déterministe. Tenez compte de la marge effective, de la pression, de la localité, de la répartition par domaine de panne, du coût de démarrage attendu et du coût opérationnel. Exposez chaque composante du score et chaque contrainte rejetée dans le plan. Un départage stable des ex æquo évite tout déplacement inexpliqué entre des nœuds équivalents.

La comptabilité des ressources doit distinguer les réservations gérées de la charge non gérée. Ne soustrayez pas deux fois à la fois la réservation et l'utilisation pour une même charge de travail. Réservez une marge pour le système d'exploitation et tenez compte du chevauchement temporaire lors des déploiements. Actualisez la charge non gérée mesurée et rejetez les plans obsolètes avant de valider les réservations dans le magasin faisant autorité.

Un pourcentage de CPU seul ne suffit pas : 90 % sur des nombres de cœurs différents ne représentent pas la même capacité, et un service contraint par la mémoire ne peut pas être placé simplement parce que le CPU est inactif. Distinguez l'application stricte de la comptabilité indicative. Un nœud dépourvu de la capacité d'isolation ou d'application stricte des ressources requise ne peut pas héberger une charge de travail dont la politique exige cette garantie.

Les nœuds de réserve à chaud sont enrôlés, authentifiés, sains, compatibles et inclus dans l'inventaire avant tout incident. Les machines à froid ou injoignables ne constituent pas une capacité immédiatement utilisable. La politique de pool distingue la réserve d'urgence de la capacité de mise à l'échelle ordinaire et enregistre le moment où la reprise consomme cette réserve.

Si aucun nœud privilégié ne se qualifie, une politique d'urgence bornée peut autoriser un placement temporaire sur un autre nœud éligible avec une expiration nommée, un plafond de ressources et une tâche de remédiation. Ce placement doit toujours respecter les contraintes de sécurité, de données et de disponibilité minimale. N'évincez jamais silencieusement un autre service critique et ne dépassez jamais son quota pour donner l'illusion que le plan réussit.

## Reprise sans propriétaires concurrents {#recovery-without-competing-owners}

La perte de RPC signifie la perte d'observation. Une partition réseau peut laisser l'application d'origine continuer à servir les utilisateurs ou à écrire dans sa base de données. Démarrer un rédacteur unique de remplacement sur la seule base de cet indice est dangereux. Kubernetes documente le même risque d'identité lors de [la suppression forcée d'une instance avec état injoignable](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

La séquence de reprise est explicite :

1. Détecter un non-respect de SLO ou une observation obsolète ; classifier s'il s'agit d'une panne de processus, d'hôte, de dépendance, de plan de contrôle ou d'une connectivité inconnue.
2. Appliquer un anti-rebond, un backoff et un budget de panne partagé. Mettre en quarantaine une révision qui plante ou une dépendance défaillante au lieu de déplacer sans cesse chaque application qui en dépend.
3. Obtenir l'autorité requise par le contrat d'état de la charge de travail. Isoler (*fence*) le rédacteur précédent lorsque cela est nécessaire ; l'expiration d'un bail du contrôleur ne prouve pas à elle seule que son processus ou ses écritures externes se sont arrêtés.
4. Sélectionner et réserver de façon atomique une allocation de remplacement réalisable.
5. Matérialiser les artefacts et la configuration vérifiés. Ne récupérer ou attacher les données que via l'adaptateur propriétaire et ses preuves de reprise déclarées.
6. Démarrer et vérifier la disponibilité (*readiness*), l'identité, les dépendances et la cohérence des données.
7. Publier les routes/points de terminaison, drainer l'ancien trafic lorsqu'il est joignable et confirmer le changement.
8. Enregistrer le résultat observé, libérer les réservations obsolètes et signaler toute ressource conservée ou tout effet non résolu. Le nettoyage constitue une action admise à part entière.

Un ancien nœud qui revient d'une partition est placé en quarantaine pour réconciliation. Il ne peut pas récupérer son ancienne allocation ni son autorité d'écriture simplement parce qu'il possède la même adresse. Évitez les oscillations de retour automatique ; passer d'un placement d'urgence à son emplacement définitif nécessite un autre plan et une vérification du budget de disponibilité.

### Contrats d'état {#state-contracts}

| Classe de charge de travail | Preuve de reprise requise |
| --- | --- |
| Gestionnaire de requêtes sans état | Artefact vérifié, réplica prêt, appartenance au routage et comportement de requête tolérant aux doublons |
| Worker de file d'attente/périodique | Propriété du bail/de la prise en charge, sémantique d'acquittement et idempotence ou déduplication des effets |
| Rédacteur unique | Preuve d'isolation (*fencing*) acceptée par l'autorité des données/ressources avant le démarrage d'un autre rédacteur |
| Base de données répliquée | Terme/leader confirmé par l'adaptateur, position de réplication, politique de quorum et isolation de l'ancien primaire |
| Service restauré depuis une sauvegarde | Sauvegarde/somme de contrôle vérifiée, achèvement de la restauration, position de rejeu et borne explicite de perte de données acceptée |
| État local au nœud sans source de reprise | Placement bloqué avec un motif précis de données manquantes |

Les RPO et RTO sont des objectifs déclarés, et non des promesses déduites de la santé d'un conteneur. Mesurez la reprise atteignable par rapport à ces objectifs. PostgreSQL, Redis, le stockage objet et les autres services avec état conservent leurs propres protocoles de reprise. Ne remplacez pas ces protocoles par une copie générique de volume et ne confondez pas la réplication de supervision avec la réplication des données applicatives.

## Mise à l'échelle au bon niveau {#scaling-at-the-correct-level}

Titan PM contrôle la concurrence locale du pool. Omnitron contrôle les allocations de la flotte et la capacité agrégée des charges de travail. Chaque variable de décision a un seul propriétaire. La politique de flotte définit un budget de workers par allocation afin que des contrôleurs locaux et globaux indépendants ne puissent pas multiplier mutuellement leurs décisions de mise à l'échelle.

Utilisez les signaux de charge de travail en plus de la pression sur les ressources : centiles de latence, âge/profondeur des files d'attente, débit, saturation de la boucle d'événements, coût de démarrage et budget d'erreur. Les politiques encadrent le nombre minimal et maximal de réplicas, la vitesse de variation, les fenêtres de stabilisation, le temps de refroidissement (*cooldown*) et le coût total en ressources. Une file d'attente qui grossit à cause d'une base de données indisponible ne doit pas déclencher un nombre illimité de workers.

Des métriques inconnues ou obsolètes bloquent la réduction d'échelle. La phase de préchauffage et la disponibilité (*readiness*) déterminent si un nouveau réplica est éligible à la mesure. Plusieurs signaux exigent des règles de combinaison explicites. Kubernetes HPA fournit une [référence utile pour le conservatisme face aux métriques manquantes et la stabilisation](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) ; Omnitron doit exposer ses propres entrées et limites de décision plutôt que de copier aveuglément une formule de pourcentage.

Séparez la mise à l'échelle de la charge de travail de l'acquisition de nœuds. Utilisez d'abord la capacité enregistrée appropriée, puis consommez les réserves approuvées. Le provisionnement de machines spécifique à un fournisseur est optionnel et requiert sa propre politique de coût, d'identifiants et de domaine de panne. Les charges de travail bare-metal, virtuelles et conteneurisées restent exprimables sans intégration cloud obligatoire.

## Opérations durables et disponibilité du plan de contrôle {#durable-operations-and-control-plane-availability}

Un journal d'opérations enregistre l'intention immuable et chaque transition d'état. L'enregistrement minimal comprend les identifiants d'opération/d'étape, l'acteur/la délégation, les identifiants et incarnations cibles, la génération souhaitée, les empreintes (*digests*) d'artefact et d'arguments, la révision de politique, les réservations de ressources, l'époque d'autorité, l'échéance, la tentative, les effets attendus et le contrat de reprise.

Persister de manière atomique l'admission, les réservations, l'état de l'opération et l'entrée de boîte d'envoi (*outbox*) de distribution. Une réponse perdue est réconciliée par identifiant d'opération. Une nouvelle tentative de livraison au niveau du transport peut répéter une requête ; le reçu durable du nœud permet de distinguer cela d'un nouvel effet. Ne promettez pas une exécution externe exactement une fois (*exactly-once*) : les adaptateurs doivent soit dédupliquer un identifiant d'effet stable, soit déterminer son résultat existant avant toute nouvelle tentative.

Les états d'opération utiles sont `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` et `needs-intervention`. Une échéance dépassée peut produire `unknown`. L'annulation reste une demande tant que l'exécuteur n'a pas confirmé ce qui s'est arrêté. La compensation est une opération distincte avec ses propres reçus et échecs ; elle ne doit pas s'exécuter concurremment avec un effet non résolu.

Réutilisez et extrayez les mécanismes de workflow Titan existants vers une capacité optionnelle d'exécution durable à mesure que leurs contrats de stockage et de réconciliation sont implémentés. Maintenez la compatibilité de la façade PM en processus existante. N'introduisez pas un autre moteur de DAG dans Omnitron, un autre ordonnanceur dans Console, ni une promesse de workflow persistant reposant sur une table en mémoire.

Le magasin d'autorité prend en charge deux modes explicites :

| Mode | Garantie et limitation |
| --- | --- |
| Contrôleur local / unique | Transactions SQLite et reçus durables sur une seule autorité ; les charges de travail existantes survivent au redémarrage du contrôleur, mais la perte de la machine d'autorité nécessite une restauration |
| Contrôleur HA | Un seul historique transactionnel faisant autorité, admission par comparaison-et-échange (*compare-and-swap*), époques d'isolation (*fencing*) monotones et sémantique de basculement certifiée ; aucune mutation sans autorité |

Le fournisseur HA peut s'appuyer sur un déploiement PostgreSQL exploité indépendamment via Titan database/Kysera lorsque sa configuration de réplication et de basculement satisfait ce contrat. Un fournisseur optionnel éprouvé basé sur le consensus constitue une autre implémentation, et non une nouvelle dépendance obligatoire. Ne construisez pas un second algorithme de consensus simplifié autour de la classe d'élection actuelle. Les capacités du magasin doivent être vérifiées, et non déduites du nom du produit. Les [garanties documentées d'etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/) illustrent pourquoi les lectures faisant autorité, les écritures validées et les veilles (*watches*) asynchrones constituent des garanties distinctes.

Les époques d'exécution sont vérifiées et persistées par le propriétaire de l'effet. Un JWT valide ou la conviction d'un contrôleur d'être le leader ne suffit pas. Un retour arrière d'état sur un nœud, une restauration du magasin d'autorité et le ré-enrôlement d'un nœud nécessitent une réconciliation explicite d'incarnation et d'époque. Le magasin de contrôle et son chemin d'amorçage ne peuvent pas dépendre uniquement d'une application que le contrôleur indisponible doit d'abord démarrer.

## Sécurité et parité des agents {#security-and-agent-parity}

Étendez le système de rôles et de permissions existant ; n'ajoutez pas une liste d'autorisation réservée aux agents. La portée des ressources couvre l'organisation/le projet, l'environnement, la charge de travail, le pool de nœuds, la ressource de données et l'opération. Les capacités distinguent la lecture, la conception, l'admission, l'exécution, l'annulation, la promotion, le drainage, la modification de politique et la destruction des ressources conservées.

L'autorité effective d'un agent est l'intersection des droits actuels de son propriétaire, de la délégation, de la portée propre à l'exécution, de l'expiration, des budgets et de la politique. L'approbation satisfait une condition d'approbation requise ; elle n'octroie pas une permission manquante. Revérifiez l'autorité à l'admission et à chaque effet privilégié. La révocation empêche les effets futurs et déclenche la politique de confinement déclarée pour les travaux déjà en cours d'exécution. Voir [opérations déléguées](./agents.md).

Le nœud s'enrôle avec une identité machine et une relation de confiance vérifiée. Liez l'identité de transport à l'identifiant du nœud émetteur ; authentifiez les messages d'élection et de contrôle ; restreignez les justificatifs d'exécution à durée de vie courte à l'audience, aux ressources, à l'opération et à l'époque. Remplacez le recours aux revendications d'appartenance anonymes et aux secrets de signature de nœud largement réutilisables avant toute automatisation HA.

Les plans exposent les effets et les identités de ressources sans valeurs secrètes. Les secrets sont résolus par le courtier privilégié lors de l'exécution et expurgés des journaux, reçus et exports. Une opération SSH ou de script arbitraire porte l'autorité système de son compte cible ; elle ne peut pas hériter d'une permission restreinte de type « réparer un service » du simple fait d'être encapsulée dans un appel API.

L'audit d'intention précède les effets et le résultat suit la vérification. Une copie d'audit interrogeable peut être temporairement indisponible si le journal d'autorité durable enregistre l'opération ; une défaillance du journal faisant autorité bloque tout nouvel effet. Exportez l'audit de sécurité vers un collecteur indépendant soumis à une politique de rétention. Une table locale en ajout seul (*append-only*) n'est pas infalsifiable face à un administrateur hôte.

## Interaction produit {#product-interaction}

L'espace de travail d'environnement de la Console doit maintenir visibles le périmètre, la génération souhaitée et l'état de santé actuel sans dupliquer de grands titres. Proposez des vues de charge de travail logique, de placement physique, de dépendance de données et de routage sur le même modèle de ressources. Les styles de lignes et les preuves de l'inspecteur distinguent les relations déclarées, observées et inconnues.

La sélection d'un environnement affiche sa version vérifiée, sa disponibilité, la pression sur la capacité et les réserves ainsi que les opérations actives. L'édition d'une charge de travail ouvre un inspecteur compact pour les réplicas, les besoins en ressources, le runtime, les liaisons et la politique. Le glissement d'un placement crée une proposition à l'état de brouillon ; seul un plan examiné et admis peut l'exécuter.

L'examen présente les nœuds retenus et rejetés, les deltas de ressources, le trafic affecté, l'impact sur la disponibilité, les exigences de récupération des données et les limites de compensation. L'exécution affiche la progression réelle des étapes, les horodatages et les reçus. Les travaux dont l'état est inconnu restent visibles avec la prochaine action de diagnostic sûre. Il n'y a pas de pourcentage factice pour une opération dont la durée ne peut pas être estimée.

Utilisez la gestion du focus Prism/MUI, des inspecteurs réactifs et des commandes clavier. Les mêmes identifiants sémantiques d'opération et les mêmes erreurs structurées pilotent la sortie JSON de la CLI et les outils d'agent. Les vues enregistrées, les raccourcis clavier et la disposition de la topologie sont des préférences utilisateur ; ils ne modifient pas l'infrastructure. Privilégiez les mises à jour incrémentales par événements et les lectures d'inventaire fusionnées plutôt que l'interrogation séparée de l'ensemble de la flotte depuis chaque panneau.

## Ingress distribué et publication de services {#distributed-ingress-and-service-publication}

Le modèle prend en charge les passerelles, les services d'origine, les workers de protection et les contrôleurs de publication en tant que charges de travail et relations typées ordinaires. Séparez la périphérie trafic de la périphérie contrôle/publication : un éditeur Onionbalance n'est pas un proxy HTTP sur le chemin des requêtes. Sa [conception](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) éclaire cette frontière d'adaptateur. Les défenses de point d'introduction Tor et un défi de preuve de travail HTTP sont des mécanismes distincts, avec des métriques et des politiques différentes.

Les adaptateurs de routage déclarent des vérifications sûres de mise à jour/retour arrière, de propagation et de disponibilité. La capacité de réserve et les domaines de défaillance indépendants s'appliquent également aux workers de protection. La charge de protection ne doit pas consommer les dernières ressources du plan de contrôle ni contourner silencieusement l'isolation de l'origine. Chaque adaptateur optionnel signale les capacités qu'il implémente réellement.

## Jalons de livraison {#delivery-gates}

| Étape | Résultat requis avant activation |
| --- | --- |
| Observation et espace de travail cible | Preuves qualifiées par nœud ; états inconnus ; schémas fermés ; protection contre les modifications concurrentes ; aucune mutation implicite du runtime |
| Exécution durable | Noyau de workflow partagé, étapes/boîte d'envoi/reçus persistés, incertitude explicite, propriété des effets authentifiée par nœud, noms sûrs pour l'allocation et cycle de vie distant délimité |
| Placement et réparation sans état | Réservations, capacité fraîche, domaines de défaillance, disponibilité/routage, exécution cloisonnée, utilisation bornée des réserves et reprise après redémarrage |
| Récupération avec état | Adaptateurs par service ; sauvegardes/réplication testées ; preuves de RPO/RTO ; exclusion de l'ancien rédacteur ; refus lorsque les preuves sont insuffisantes |
| Autorité HA | Sémantique de stockage certifiée, tests de contention multi-contrôleurs, époques durables, gestion des partitions et amorçage/restauration indépendants |
| Mise à l'échelle et acquisition adaptatives | Politique multi-signaux stabilisée, coordination des budgets locaux/globaux, limites de coûts, sécurité de la réduction d'échelle et décisions explicables |

Privilégiez par défaut l'observation et les plans examinés. N'activez les actions automatiques bornées par environnement qu'une fois que l'adaptateur et la politique correspondants ont franchi leur jalon de validation. Une opération non prise en charge reste un refus explicite de capacité, et non un déploiement incomplet déclaré « réussi ».

La matrice de vérification doit inclure les requêtes/réponses perdues, la livraison en double, le plantage avant/après validation, le remplacement d'un nœud à la même adresse, les partitions et leaders obsolètes, la dérive d'horloge, les disques pleins, les autorisations expirées/révoquées, les métriques obsolètes, les conflits de ports, les réservations concurrentes, les artefacts défectueux, les migrations en échec, les gestionnaires tardifs, les compensations échouées et le retour d'un ancien rédacteur. Exécutez les mêmes scénarios via la CLI et la Console, et prouvez que les applications non concernées restent en cours d'exécution pendant les mises à niveau du plan de contrôle.

Une implémentation initiale peut être publiée lorsque son ensemble de capacités annoncées est vérifié, que ses cas non pris en charge sont explicites et que les procédures de récupération reproduisent les preuves enregistrées. La qualité industrielle réside dans la solidité et la clarté de ces garanties, et non dans le nombre de contrôles ou d'adaptateurs exposés d'un seul coup.

## Audit et conception du déploiement multi-projets {#multi-project-deployment-audit-and-design}

Le plan de contrôle utilise un enregistrement de projet pour la propriété, une pile pour l'environnement prévu, une empreinte de manifeste pour l'artefact, ainsi qu'une identité de nœud et une époque de propriétaire pour l'exécution. Les opérateurs humains et les agents utilisent les mêmes méthodes Netron authentifiées. Une cible peut héberger plusieurs projets. L'infrastructure partagée nécessite un propriétaire explicite et des consommateurs.

| Frontière | Comportement implémenté | Implication opérationnelle |
| --- | --- | --- |
| Source et compilation | Une compilation soumise épingle les révisions du projet et du SDK. Le contrôleur planifie des projets distincts dans des emplacements bornés. Chaque tâche possède ses journaux, son annulation et son répertoire de compilation. | Une autre équipe peut soumettre une compilation pendant qu'une autre est en cours. Une soumission en double pour le même projet identifie sa tâche existante. |
| Capacité de compilation | Les tâches attendent dans l'ordre FIFO sur un contrôleur dont les emplacements sont complets. L'enregistrement de la tâche survit au remplacement du contrôleur. | La CLI et la Console exposent les états en file d'attente, en cours d'exécution, arrêté, en échec, interrompu et terminé. Un reçu d'achèvement manquant nécessite une inspection. |
| Transport d'artefacts | Une compilation sur contrôleur peut publier ses artefacts vérifiés vers un stockage compatible S3 configuré et enregistrer l'empreinte de l'index. Une récupération vérifie les fichiers par rapport à l'index et admet le manifeste avant d'exposer la version dans le catalogue récepteur. | Un compilateur et un contrôleur de déploiement doivent avoir accès au même stockage. Un point de terminaison MinIO en boucle locale sur chaque hôte peut désigner des compartiments différents. |
| Admission sur cible | La vérification de version et le démarrage de pile partagent les vérifications de source, de jalon, de runtime et de placement. Une application figée fournit son propre SDK. | Les environnements de test et de production peuvent avoir un placement différent. Diagnostiquez les octets de version manquants, les entrées sources divergentes et un runtime incompatible avant de modifier les processus. |
| Propriété des mutations | Le contrôleur obtient des baux de déploiement renouvelables pour les nœuds concernés. Une commande distante ambiguë conserve sa barrière d'exécution en cas de perte de connexion. | Des nœuds distincts admettent des rédacteurs indépendants. Les mutations natives sur un hôte partagé sont actuellement sérialisées. Un déploiement immuable peut attendre un détenteur identifié tout en libérant tous les autres baux cibles. Un délai d'expiration nécessite une observation de l'opération précédente. |
| Données et retour arrière | Les sommes de contrôle de migration, l'historique des déploiements, les preuves de lancement du runtime et la disponibilité de l'application sont des observations distinctes. | Réappliquez un artefact vérifié précédent uniquement après avoir vérifié sa compatibilité avec les données. Une migration additive peut survivre à un retour arrière. Un processus hérité sans attestation est affiché comme non signalé. |
| Supervision | Un propriétaire résident maintient les processus applicatifs en vie lors d'un transfert compatible du backend. Le remplacement du propriétaire dispose de son propre cycle de vie et de ses propres vérifications de capacité. | Une équipe applicative peut déployer sur un nœud compatible pendant qu'une autre équipe qualifie une mise à jour de la plateforme. Le remplacement d'un propriétaire partagé nécessite sa propre fenêtre de maintenance examinée. |

### Isolation sur un hôte partagé {#isolation-on-a-shared-host}

Le nœud récepteur conserve la déclaration d'infrastructure, l'état observé et les identifiants de service pour chaque projet et chaque pile. Les contrôleurs actuels ne demandent que les identifiants de base de données, de cache et de stockage déclarés pour le déploiement. Une demande d'identifiants sans périmètre est refusée sur un nœud hébergeant plusieurs allocations. Les noms de conteneurs, les ports publiés qui se chevauchent et une source de montage partagée avec un utilisateur disposant d'un accès en écriture entrent en conflit avec une autre allocation enregistrée. Les montages partagés en lecture seule restent utilisables. Une instance d'infrastructure à périmètre unique vérifiée et héritée lors d'un transfert peut continuer à desservir sa pile d'origine.

Un emplacement de compilation isole la planification, l'annulation et le répertoire de compilation. Le code de projet enregistré s'exécute toujours avec le compte système du compilateur. Utilisez des compilateurs et des ressources de test distincts pour les projets qui ne se font pas mutuellement confiance. Les rôles d'opérateur du contrôleur couvrent actuellement l'ensemble des projets enregistrés. Le provisionnement des nœuds et l'infrastructure accessible en écriture utilisent encore un bail au niveau de l'hôte. La récupération des applications conservées dans un cluster enrôlé dispose d'opérations signées distinctes. Son adaptateur de déploiement exige un cloisonnement du destinataire avant de pouvoir admettre une nouvelle version distante.

### Exigences pour des opérations indépendantes sur un hôte partagé {#requirements-for-independent-operations-on-a-shared-host}

Le bail d'écriture natif exclusif actuel protège également les opérations globales à l'hôte telles que le provisionnement d'un service d'exécution ou la modification de l'ingress. Le raccourcir en toute sécurité exige que le récepteur prouve l'ensemble d'écriture de chaque mutation. Les emplacements applicatifs et les identifiants appartiennent à un projet et à une pile. Un port publié appartient à une adresse liée et à un protocole. Une migration de base de données appartient à une base de données physique et à un espace de noms de migration. Un service système ou un volume partagé n'a qu'un seul propriétaire déclaré. Plusieurs contrôleurs doivent acquérir ces ressources dans un ordre déterministe et revalider la propriété côté récepteur avant d'appliquer une mutation.

Une opération de déploiement doit conserver son principal initiateur authentifié, son projet et sa pile, son manifeste immuable et sa sélection précédente, l'époque du propriétaire observée, l'ensemble des ressources et les reçus par phase. La récupération observe d'abord chaque effet achevé. Un worker peut réessayer une lecture ou un téléversement adressé par contenu. Répéter une migration incertaine, un arrêt de processus ou un basculement de trafic nécessite une réconciliation avec le service propriétaire. Les clients peuvent se reconnecter en toute sécurité au même identifiant d'opération.

La compilation actuelle s'exécute sur le contrôleur ou dans un compilateur CI natif explicitement configuré. Le routage automatique d'une compilation vers un worker Linux enrôlé exige un environnement de compilation déclaré, une politique de confiance, des limites de ressources et une révision source portable. Les machines de développement peuvent être l'unique source d'un commit privé. Un worker doit vérifier la révision Git fournie et le verrou de registre avant d'exécuter le code du projet dans son environnement de compilation. Les identifiants d'application actifs doivent rester en dehors de cet environnement.

### Scénarios d'acceptation {#acceptance-scenarios}

* Soumettre deux projets, annuler une troisième tâche en file d'attente et observer une progression et des états de sortie indépendants dans la CLI et la Console.
* Remplacer le contrôleur après l'écriture d'un manifeste final et avant la livraison du résultat de la tâche. Récupérer le résultat à partir du manifeste. Si le manifeste est absent, signaler l'interruption.
* Tenter une seconde écriture vers une cible occupée. Signaler le détenteur et le périmètre sans émettre d'autre mutation. Un déploiement vers une cible disjointe peut se poursuivre.
* Couper la liaison RPC après une requête modifiant l'état et avant sa réponse. Conserver la barrière, se reconnecter et inspecter l'effet enregistré avant de continuer.
* Exercer les transitions avant et arrière sur l'exécutable Node et l'ABI réels. Vérifier indépendamment l'artefact admis, la disponibilité de l'application, le registre des migrations de base de données et le trafic rétabli.
