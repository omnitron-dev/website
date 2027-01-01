---
id: "fr/omnitron/topology"
slug: "/fr/docs/omnitron/topology"
title: "Espace de travail Topologie"
description: "Inspectez les placements physiques et les connexions configurées, examinez les modifications cibles et maintenez l'intention cible séparée de l'exécution."
locale: "fr"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# Espace de travail Topologie {#topology-workspace}

Utilisez **Topology** pour répondre à trois questions : ce qui est déclaré, où cela
s'exécute et quelles preuves étayent chaque connexion. Utilisez **Workspace** pour
concevoir et examiner un placement cible pour un projet et une pile.

:::note{title="Frontière d'exécution"}
L'espace de travail enregistre l'intention cible. **Accept target** et `omnitron topology apply`
ne modifient pas la configuration exécutable du projet, ne démarrent ni n'arrêtent
d'applications, ne migrent pas de données et n'affectent pas la reprise automatique.
Le déploiement ordinaire des piles continue d'utiliser les piles configurées du projet.
Une cible n'est pas une migration d'exécution admise.

Le remplacement automatique de nœuds, l'ordonnancement de flotte tenant compte des
ressources et le basculement de base de données sont spécifiés dans la
[conception du plan de contrôle résilient](./resilient-control-plane.md).
Ils ne sont pas activés par l'enregistrement d'une cible.
:::

## Lire la carte d'infrastructure {#read-the-infrastructure-map}

La carte globale combine l'inventaire réel des processus et conteneurs de ce démon
avec les observations de piles distantes à travers les projets enregistrés. La sélection
d'un projet ou d'une pile restreint cette vue. Les cartes de réplicas possèdent une
identité de nœud physique : deux nœuds exécutant la même application restent des
placements distincts.

| Preuve | Signification |
| --- | --- |
| Observation de processus | Le démon propriétaire a répondu avec ce processus et son état |
| Observation de conteneur | Le moteur d'exécution propriétaire a renvoyé l'état et la santé de ce conteneur |
| Point de terminaison configuré | La configuration de lancement de l'application nomme cette destination |
| Dépendance déclarée | L'application déclare une dépendance de démarrage |
| Observation inconnue | Cette source n'a pas pu être lue ; ni l'absence ni la défaillance n'ont été prouvées |

Les connexions dérivées de la configuration ne revendiquent pas de trafic réel. Un point
de terminaison en boucle locale ne se connecte qu'à un service sur le même nœud physique.
Un point de terminaison ambigu n'est pas rattaché arbitrairement à la première base de
données correspondante. Un conteneur arrêté n'est pas sain du seul fait que son dernier
contrôle de santé a réussi.

Les observations distantes conservent les erreurs par nœud et les horodatages
d'observation. Un réplica injoignable n'efface pas un réplica sain, ne devient pas un
inventaire vide et ne compte pas comme une application confirmée arrêtée. Les résumés
logiques d'application peuvent être dégradés pendant que l'inspecteur de nœuds explique
quel placement n'a pas pu être lu.

Le glissement du graphe modifie uniquement la disposition de la vue. La recherche, la
vue graphe/liste, l'inspecteur de connexions et la [navigation au clavier](./console.md#topology)
restent disponibles sans modifier l'intention de déploiement.

## Isolation des services applicatifs {#application-service-isolation}

La topologie de processus est le graphe RPC local au sein d'un même lancement
d'application. Chaque application qui déclare `topology.expose` ou `topology.access`
reçoit son propre contexte Netron natif et son écouteur Unix privé, détenus par le
propriétaire de processus résident. L'espace de noms de gestion du backend est distinct.

Deux projets, piles ou instances peuvent exposer le même nom et la même version de
service sans partager de fournisseur. Par exemple, `sample/dev/quotes` et
`sample/test/quotes` peuvent tous deux exposer `CollectorWorker` ; chaque consommateur
résout le worker de sa propre application via `createToken('topology:CollectorWorker')`.
Aucun renommage de service ni configuration d'espace de noms supplémentaire n'est nécessaire.

Au sein d'une même application, chaque couple nom/version de service possède un
fournisseur déclaré. Un second fournisseur provoque une erreur au démarrage ; Omnitron
ne remplace jamais silencieusement un autre fournisseur. Les proxies de pool conservent
l'équilibrage de charge du PM, et les proxies singleton résolvent l'enfant courant
après un redémarrage sans remplacer les définitions de service des consommateurs.

Les mêmes vérifications de découverte bornées s'appliquent aux pools et aux processus
uniques. Une application reste à l'état `starting` tant que ses enfants déclarés n'ont
pas démarré et que la publication des fournisseurs n'est pas terminée ; un enfant prêt à
lui seul ne peut pas annoncer comme en ligne une application inachevée. Les services
appelables manquants, les métadonnées invalides et les échecs RPC conservent les noms
de l'application et du fournisseur dans l'erreur de démarrage. L'inspection en CLI et
les détails d'application de la Console lisent le même échec enregistré. Un démarrage
échoué libère les ressources de ce lancement ; un nettoyage incomplet reste détenu et
réessayable plutôt que d'être signalé comme un arrêt réussi.

L'arrêt ou la reconstruction d'une application ne ferme que son écouteur et ses
fournisseurs. Le transfert du backend préserve ces contextes détenus par le propriétaire.
Les SDK d'application scellés existants continuent d'utiliser leur contrat d'amorçage et
l'API `topology.access`. Un ancien propriétaire doit être mis à niveau pour bénéficier
de cette isolation ; la capacité est signalée sous la forme `applicationTopology@1`, et
la mise à niveau d'un propriétaire nécessite un redémarrage planifié de l'application.

Les connexions intentionnelles vers les services publics d'une autre application
utilisent un point de terminaison Netron explicite. Une recherche de pair nue ne se
rabat jamais sur une autre application ni sur le socket de gestion. Les répertoires
Unix utilisent les droits `0700` et les sockets `0600` ; cela sépare les espaces de
noms de routage, tandis que les comptes du système d'exploitation et les conteneurs
assurent l'isolation entre des charges de travail mutuellement non fiables.

## Couverture des déclarations {#declaration-coverage}

Ouvrez **Declarations** pour le projet sélectionné afin d'actualiser les métadonnées
d'amorçage utilisées par la carte. Cette action d'administration lit chaque fichier
d'amorçage unique dans un processus séparé et valide ses déclarations `requires` et
`omnitronConfig` dans le magasin SQLite du démon. Elle n'appelle pas les hooks du cycle
de vie de l'application et ne démarre pas de pile. Les imports peuvent exécuter du code
de projet de confiance : l'actualisation est une opération d'administration explicite,
tandis que les lectures ordinaires d'un observateur n'importent jamais de code d'amorçage.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

La fenêtre de lecture est bornée à 30 secondes par fichier d'amorçage et à 90 secondes
sur l'ensemble du projet. Une déclaration échouée ou non lue conserve son instantané
précédent ainsi qu'un avertissement de couverture visible ; la CLI se termine avec un
code de sortie non nul en cas de résultats partiels. Actualisez après avoir reconstruit
des applications ou modifié leurs dépendances. Un délai d'expiration HTTP n'est pas une
annulation : rechargez la carte pour inspecter la couverture validée avant de réessayer.

Dépliez **declarations available** sous la barre d'outils pour inspecter la source et
l'heure de capture de chaque application. Le graphe JSON et `topology show` exposent
la même couverture :

| Source | Signification |
| --- | --- |
| `entry` | Aucun amorçage ; les dépendances proviennent de l'entrée d'application configurée |
| `launch` | Déclaration capturée par le propriétaire d'exécution lors du chargement de cette application |
| `snapshot` | Déclaration persistée provenant d'une actualisation explicite ou d'une préparation de pile |
| `memory` | Métadonnées de compatibilité disponibles uniquement dans un cache ou point de contrôle de processus précédent |
| `missing` | Déclarations d'amorçage indisponibles ; la configuration explicite seule est insuffisante pour une couverture complète |

Un nouveau propriétaire transporte les déclarations de lancement à travers les transferts
du backend. Les instantanés persistés survivent également à un redémarrage à froid du
backend. Le graphe signale un fichier d'amorçage capturé modifié ou manquant sans
l'exécuter. Son hachage couvre le fichier d'amorçage source ou compilé sélectionné,
**pas l'ensemble de l'arbre de dépendances importé**. Un instantané n'est ni un
observateur de code continu ni une preuve de connexions actives. L'échec, la source et
l'heure de capture restent visibles au lieu de transformer une dépendance inconnue en
une dépendance absente. Les enregistrements de déclarations privés restent dans le
magasin du démon ; les réponses destinées aux observateurs contiennent des identités de
points de terminaison assainies, des preuves de dépendance et la couverture, jamais des
valeurs d'environnement ni des identifiants.

## Concevoir une cible {#design-a-target}

1. Sélectionnez un projet et une pile, puis ouvrez **Workspace**.
2. Dans **Placement**, choisissez les applications activées du projet et affectez-les à
   des nœuds de flotte enregistrés (`availableNodes[].draining` signale les nœuds soumis
   à un blocage de placement Fleet). Lorsque la pile déclare `capacity`, le panneau
   **Replica capacity** compare les réplicas configurés, prêts et planifiés au budget de
   trafic et propose **Add replicas to draft** pour les nœuds éligibles. Une cible locale
   ne comporte aucun nœud distant ; une cible distante en comporte un ; une cible en
   cluster en comporte un ou plusieurs.
3. Inspectez **Connections**. Les moteurs d'exécution de services proviennent des mêmes
   règles de normalisation d'infrastructure et de liaison que le provisionnement. La nature
   avec état inconnue reste non vérifiée ; le diagramme n'accorde pas l'autorisation de
   déplacer une base de données.
4. Cliquez sur **Save draft** ou appuyez sur Ctrl/Commande+S. L'enregistrement est protégé
   contre les modifications concurrentes provenant d'une autre session Console ou CLI.
5. Cliquez sur **Review plan** pour inspecter les ajouts, les suppressions, les
   métadonnées de nœud avant/après et les problèmes bloquants. Un plan est lié à la
   configuration actuelle ainsi qu'à la révision du brouillon et expire après dix minutes.
6. **Accept target** enregistre cet identifiant de plan exact. Il laisse la configuration de
   déploiement et de redémarrage inchangée. Exportez la cible portable avec **Export JSON**.

Les observateurs et les opérateurs peuvent inspecter l'espace de travail. Ses mutations
nécessitent actuellement le rôle d'administrateur. Le serveur applique la même restriction
pour la Console et la CLI. Les définitions d'application, les valeurs d'environnement et
les identifiants SSH ne transitent ni dans le document portable ni dans la configuration
de pile exposée à l'observateur.

En cas de modification concurrente ou de changement de la configuration du projet,
rechargez la cible enregistrée ou choisissez **Rebase edits**. Le rebasage charge la
dernière base tout en préservant localement vos modifications ; enregistrez et examinez à
nouveau. Il ne fusionne ni n'applique silencieusement un plan en conflit. La fermeture
d'un éditeur contenant des modifications non enregistrées demande confirmation avant
d'ignorer les modifications locales. Les fenêtres étroites utilisent une boîte de dialogue
pleine hauteur dont le contenu reste contenu dans sa zone de défilement.

## Parité CLI {#cli-parity}

| Commande | Résultat |
| --- | --- |
| `omnitron topology refresh` | Capture administrative explicite des déclarations sans redémarrage de la charge de travail (passez `--release <id>` avec une pile exacte pour inspecter une version locale préparée) |
| `omnitron topology capacity` | Compare la politique `capacity` déclarée de la pile aux réplicas configurés, prêts et planifiés (passez `--draft` pour préparer les ajouts éligibles) |
| `omnitron topology show` | Cible configurée, cible acceptée et lacunes d'observation |
| `omnitron topology export` | Document JSON portable |
| `omnitron topology draft` | Enregistrement du brouillon protégé par révision |
| `omnitron topology plan` | Validation et plan d'examen à durée limitée |
| `omnitron topology apply` | Accepter un identifiant de plan cible explicite ; aucune exécution |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

La commande normale `topology export` écrit directement un document portable. Avec
`--json`, l'enveloppe CLI standard contient ce document dans `data` ; extrayez-le avant
de l'importer.

L'espace de travail JSON contient `configured`, `desired`, `draft`, `plans`, `observed`,
l'élément optionnel `capacity` (`CapacityReport`), les preuves de services et de
dépendances ainsi que les choix de nœuds enregistrés (`availableNodes[]`, y compris
`draining`). `configured` est la configuration exécutable actuelle du projet.
`desired` est la cible acceptée, ou le placement configuré lorsqu'aucune cible n'a été
acceptée. Exploitez cette distinction dans l'automatisation.

Le document portable v1 est volontairement concis :

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

Les noms doivent identifier des applications activées. Les champs inconnus, les
identifiants intégrés au document, les nœuds ou applications en double, les applications
non affectées et les dépendances invalides sont rejetés. Un `dependsOn` de démarrage
reste local : il ne peut pas devenir une condition de disponibilité inter-hôtes du simple
fait de placer sa cible ailleurs. Le `port` d'un nœud est le port RPC du démon, et non un
port de base de données, Redis ou passerelle.

## Durabilité et limites {#durability-and-limits}

Les brouillons, les cibles acceptées et l'enregistrement d'acceptation correspondant utilisent le stockage SQLite local du démon. La comparaison des révisions et l'acceptation partagent une transaction immédiate avec une durabilité WAL FULL. Il s'agit d'une durabilité locale, et non d'un consensus multi-contrôleurs ni d'une garantie contre la perte de la machine et de son disque. Sauvegardez l'état du démon dans le cadre de la reprise du plan de contrôle.

La fenêtre des plans récents contient vingt plans. La répétition d'un plan accepté conservé renvoie son résultat précédent ; un identifiant de plan évincé est refusé et n'est jamais réexécuté. Un plan non accepté obsolète, expiré ou invalide ne peut pas modifier la cible. L'audit PostgreSQL constitue un enregistrement interrogeable supplémentaire ; il ne fait pas autorité pour déterminer si l'acceptation locale a été validée.

L'exécuteur actuel prend en charge les sous-ensembles d'applications par nœud via la configuration de stack existante. Une liste `nodes[].apps` explicite a priorité sur les étiquettes de rôle ; une liste vide n'assigne aucun processus applicatif. Lorsqu'elle est omise, les nœuds de cluster ayant le rôle `database` ou `cache` conservent leur comportement par défaut limité à l'infrastructure ; les autres placements conservent le comportement par défaut incluant toutes les applications. Le planificateur, l'observateur et l'exécuteur partagent ces règles. Les déclarations d'infrastructure restent provisionnées par nœud déclaré. Il ne s'agit **pas** d'un placement sélectif de services, d'une réplication de bases de données existantes ni d'un déplacement automatique de leurs volumes.

Modifier l'étiquette de rôle d'un nœud ne crée pas de cluster de bases de données. Remplacer un hôte dans une cible n'autorise pas à reprendre une identité d'écriture. Ces opérations nécessitent les contrats de ressources, d'exécution, de cloisonnement et de récupération de données définis dans la conception du plan de contrôle.
