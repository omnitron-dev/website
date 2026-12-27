---
id: "fr/omnitron/topology"
slug: "/fr/docs/omnitron/topology"
title: "Espace de travail Topologie"
description: "Inspectez les placements physiques et les connexions configurées, examinez les modifications de cible et maintenez l'intention de cible séparée de l'exécution."
locale: "fr"
canonicalId: "omnitron/topology"
canonicalSha256: "fcadca3a64a353dd"
---

# Espace de travail Topologie {#topology-workspace}

Utilisez **Topologie** pour répondre à trois questions : ce qui est déclaré, où cela s'exécute et quelles preuves étayent chaque connexion. Utilisez **Espace de travail** pour concevoir et examiner un placement cible pour un projet et une pile.

:::note{title="Limite d'exécution"}
L'espace de travail enregistre l'intention cible. **Accepter la cible** et `omnitron topology apply` ne modifient pas la configuration exécutable du projet, ne démarrent ni n'arrêtent aucune application, ne migrent pas de données et n'affectent pas la reprise automatique. Le déploiement habituel d'une pile continue d'utiliser les piles configurées du projet. Une cible ne constitue pas une migration d'exécution admise.

Le remplacement automatique de nœud, l'ordonnancement de flotte tenant compte des ressources et le basculement de base de données sont spécifiés dans la [conception du plan de contrôle résilient](./resilient-control-plane.md). Ils ne sont pas activés par l'enregistrement d'une cible.
:::

## Lire la carte d'infrastructure {#read-the-infrastructure-map}

La carte globale combine l'inventaire réel des processus et conteneurs de ce démon avec les observations des piles distantes sur l'ensemble des projets enregistrés. La sélection d'un projet ou d'une pile affine cette vue. Les cartes de réplicas possèdent une identité de nœud physique : deux nœuds exécutant la même application restent des placements distincts.

| Preuve | Signification |
| --- | --- |
| Observation de processus | Le démon propriétaire a répondu avec ce processus et son état |
| Observation de conteneur | Le moteur d'exécution propriétaire a renvoyé l'état et la santé de ce conteneur |
| Point de terminaison configuré | La configuration de lancement de l'application nomme cette destination |
| Dépendance déclarée | L'application déclare une dépendance de démarrage |
| Observation inconnue | Cette source n'a pas pu être lue ; ni l'absence ni la défaillance n'a été prouvée |

Les connexions déduites de la configuration n'attestent pas d'un trafic actif. Un point de terminaison de bouclage se connecte uniquement à un service sur le même nœud physique. Un point de terminaison ambigu n'est pas rattaché arbitrairement à la première base de données correspondante. Un conteneur arrêté n'est pas sain du simple fait que sa dernière vérification de santé a réussi.

Les observations distantes conservent les erreurs et les heures d'observation par nœud. Un réplica injoignable n'efface pas un réplica sain, ne devient pas un inventaire vide et ne compte pas comme une application confirmée arrêtée. Les synthèses logiques d'application peuvent être dégradées tandis que l'inspecteur de nœuds explique quel placement n'a pas pu être lu.

Le déplacement des éléments du graphe modifie uniquement la disposition de la vue. La recherche, la vue graphe/liste, l'inspecteur de connexions et la [navigation au clavier](./console.md#topology) restent disponibles sans modifier l'intention de déploiement.

## Isolation des services d'application {#application-service-isolation}

La topologie des processus est le graphe RPC local au sein d'un même lancement d'application. Chaque application qui déclare `topology.expose` ou `topology.access` reçoit son propre contexte Netron natif et son écouteur Unix privé, détenu par le propriétaire du processus résident. L'espace de noms de gestion du backend est distinct.

Deux projets, piles ou instances peuvent exposer le même nom et la même version de service sans partager de fournisseur. Par exemple, `sample/dev/quotes` et `sample/test/quotes` peuvent tous deux exposer `CollectorWorker` ; chaque consommateur résout le worker de sa propre application via `createToken('topology:CollectorWorker')`. Aucun renommage de service ni aucune configuration d'espace de noms supplémentaire n'est nécessaire.

Au sein d'une même application, chaque couple nom/version de service dispose d'un seul fournisseur déclaré. Un second fournisseur provoque une erreur au démarrage ; Omnitron ne remplace jamais un autre fournisseur silencieusement. Les proxys de pool conservent l'équilibrage de charge PM, et les proxys singleton résolvent l'enfant actif après un redémarrage sans remplacer les définitions de service des consommateurs.

Les mêmes vérifications de découverte bornées s'appliquent aux pools et aux processus uniques. Une application reste à l'état `starting` tant que ses enfants déclarés n'ont pas démarré et que la publication des fournisseurs n'est pas terminée ; un enfant prêt à lui seul ne peut pas annoncer en ligne une application inachevée. Les services appelables manquants, les métadonnées invalides et les échecs RPC conservent les noms de l'application et du fournisseur dans l'erreur de démarrage. L'inspection en CLI et les détails de l'application dans la Console lisent le même échec enregistré. Un démarrage échoué libère les ressources de ce lancement ; un nettoyage incomplet reste attribué et réessayable plutôt que d'être signalé comme un arrêt réussi.

L'arrêt ou la reconstruction d'une application ferme uniquement son écouteur et ses fournisseurs. Le transfert du backend préserve ces contextes détenus par le propriétaire. Les SDK d'application scellés existants continuent d'utiliser leur contrat de bootstrap et l'API `topology.access`. Un propriétaire plus ancien doit être mis à niveau pour bénéficier de cette isolation ; la capacité est signalée sous la forme `applicationTopology@1`, et une mise à niveau du propriétaire nécessite un redémarrage planifié de l'application.

Les connexions intentionnelles vers les services publics d'une autre application utilisent un point de terminaison Netron explicite. Une recherche directe d'un service pair ne se rabat jamais sur une autre application ni sur le socket de gestion. Les répertoires Unix utilisent `0700` et les sockets utilisent `0600` ; cela sépare les espaces de noms de routage, tandis que les comptes du système d'exploitation et les conteneurs assurent l'isolation entre des charges de travail qui ne se font pas mutuellement confiance.

## Couverture des déclarations {#declaration-coverage}

Ouvrez **Déclarations** pour le projet sélectionné afin d'actualiser les métadonnées de bootstrap utilisées par la carte. Cette action d'administration lit chaque bootstrap unique dans un processus distinct et valide ses déclarations `requires` et `omnitronConfig` dans le magasin SQLite du démon. Elle n'appelle aucun hook de cycle de vie applicatif et ne démarre aucune pile. Les imports peuvent exécuter du code de projet de confiance : l'actualisation est une opération d'administration explicite, tandis que les lectures ordinaires en mode consultation n'importent jamais de code de bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
omnitron --json project topology sample --stack prod
```

La fenêtre de lecture est limitée à 30 secondes par bootstrap et à 90 secondes pour l'ensemble du projet. Une déclaration en échec ou non lue conserve son instantané précédent ainsi qu'un avertissement de couverture visible ; la CLI retourne un code de sortie non nul en cas de résultats partiels. Actualisez après avoir reconstruit les applications ou modifié leurs dépendances. Un délai d'expiration HTTP ne constitue pas une annulation : rechargez la carte pour inspecter la couverture validée avant de réessayer.

Développez **déclarations disponibles** sous la barre d'outils pour inspecter la source et l'heure de capture de chaque application. Le graphe JSON et `topology show` exposent la même couverture :

| Source | Signification |
| --- | --- |
| `entry` | Aucun bootstrap ; les dépendances proviennent de l'entrée d'application configurée |
| `launch` | Déclaration capturée par le propriétaire d'exécution lors du chargement de cette application |
| `snapshot` | Déclaration persistée issue d'une actualisation explicite ou d'une préparation de pile |
| `memory` | Métadonnées de compatibilité disponibles uniquement dans un cache ou point de contrôle de processus précédent |
| `missing` | Déclarations de bootstrap indisponibles ; la configuration explicite seule est insuffisante pour une couverture complète |

Un nouveau propriétaire transporte les déclarations de lancement à travers les transferts du backend. Les instantanés persistés survivent également à un redémarrage à froid du backend. Le graphe signale un fichier de bootstrap capturé modifié ou manquant sans l'exécuter. Son empreinte couvre le fichier de bootstrap source ou compilé sélectionné, **et non l'ensemble de l'arbre de dépendances importé**. Un instantané n'est ni un observateur continu de code ni une preuve de connexions actives. L'échec, la source et l'heure de capture restent visibles au lieu de transformer une dépendance inconnue en une dépendance absente. Les enregistrements de déclarations privées restent dans le magasin du démon ; les réponses en lecture seule contiennent des identités de points de terminaison assainies, des preuves de dépendance et la couverture, jamais de valeurs d'environnement ni d'identifiants.

## Concevoir une cible {#design-a-target}

1. Sélectionnez un projet et une pile, puis ouvrez **Espace de travail**.
2. Dans **Placement**, choisissez les applications activées du projet et affectez-les aux nœuds enregistrés de la flotte. Une cible locale ne comporte aucun nœud distant ; une cible distante en comporte un ; une cible en cluster en comporte un ou plusieurs.
3. Inspectez **Connexions**. Les moteurs d'exécution des services proviennent des mêmes règles de normalisation d'infrastructure et de liaison que le provisionnement. Le caractère avec état ou sans état inconnu reste non vérifié ; le diagramme n'autorise pas à déplacer une base de données.
4. **Enregistrer le brouillon** ou appuyez sur Ctrl/Commande+S. L'enregistrement est protégé contre les modifications concurrentes provenant d'une autre session Console ou CLI.
5. **Examiner le plan** pour inspecter les ajouts, les suppressions, les métadonnées de nœud avant/après et les problèmes bloquants. Un plan est lié à la configuration actuelle ainsi qu'à la révision du brouillon et expire après dix minutes.
6. **Accepter la cible** enregistre cet identifiant de plan exact. Cela laisse inchangée la configuration de déploiement et de redémarrage. Exportez la cible portable avec **Exporter en JSON**.

Les utilisateurs en lecture seule et les opérateurs peuvent inspecter l'espace de travail. Ses mutations exigent actuellement le rôle d'administrateur. Le serveur applique le même contrôle d'accès pour la Console et la CLI. Les définitions d'applications, les valeurs d'environnement et les identifiants SSH ne transitent pas dans le document portable ni dans la configuration de pile en lecture seule.

En cas de modification concurrente ou de changement de configuration du projet, rechargez la cible enregistrée ou choisissez **Rebaser les modifications**. Le rebasage charge la dernière base tout en conservant vos modifications localement ; enregistrez et examinez de nouveau. Il ne fusionne ni n'applique jamais silencieusement un plan en conflit. La fermeture d'un éditeur contenant des modifications non enregistrées demande confirmation avant d'ignorer les éditions locales. Les fenêtres étroites utilisent une boîte de dialogue pleine hauteur dont le contenu reste contenu dans sa zone de défilement.

## Parité CLI {#cli-parity}

| Commande | Résultat |
| --- | --- |
| `omnitron topology refresh` | Capture explicite des déclarations par l'administrateur sans redémarrage de charge de travail |
| `omnitron topology show` | Cible configurée, cible acceptée et lacunes d'observation |
| `omnitron topology export` | Document JSON portable |
| `omnitron topology draft` | Enregistrement de brouillon protégé par révision |
| `omnitron topology plan` | Validation et plan d'examen à durée limitée |
| `omnitron topology apply` | Acceptation d'un identifiant de plan cible explicite ; aucune exécution |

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

La commande `topology export` normale écrit directement un document portable. Avec `--json`, l'enveloppe CLI standard contient ce document dans `data` ; extrayez-le avant de l'importer.

L'espace de travail JSON contient `configured`, `desired`, `draft`, `plans`, `observed`, les preuves de services et de dépendances ainsi que les choix de nœuds enregistrés. `configured` correspond à la configuration exécutable actuelle du projet. `desired` correspond à la cible acceptée, ou au placement configuré lorsqu'aucune cible n'a été acceptée. Utilisez cette distinction dans vos automatisations.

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

Les noms doivent identifier des applications activées. Les champs inconnus, les identifiants intégrés au document, les nœuds ou applications en double, les applications non affectées et les dépendances invalides sont rejetés. Un `dependsOn` de démarrage reste local : il ne peut pas devenir une disponibilité inter-hôtes simplement en plaçant sa cible ailleurs. Le `port` du nœud est le port RPC du démon, et non un port de base de données, de Redis ou de passerelle.

## Durabilité et limites {#durability-and-limits}

Les brouillons, les cibles acceptées et l'enregistrement d'acceptation correspondant utilisent le magasin SQLite local du démon. La comparaison de révision et l'acceptation partagent une transaction immédiate avec durabilité WAL FULL. Il s'agit d'une durabilité locale, et non d'un consensus multi-contrôleurs ni d'une garantie contre la perte de la machine et de son disque. Sauvegardez l'état du démon dans le cadre de la reprise du plan de contrôle.

La fenêtre des plans récents contient vingt plans. Répéter un plan accepté conservé renvoie son résultat précédent ; un identifiant de plan évincé est refusé et n'est jamais réexécuté. Un plan non accepté obsolète, expiré ou invalide ne peut pas modifier la cible. L'audit PostgreSQL constitue un journal supplémentaire interrogeable ; il ne fait pas autorité pour déterminer si l'acceptation locale a été validée.

L'exécuteur actuel prend en charge les sous-ensembles d'applications par nœud via la configuration de pile existante. Une liste explicite `nodes[].apps` prévaut sur les étiquettes de rôle ; une liste vide n'affecte aucun processus applicatif. Lorsqu'elle est omise, les nœuds de cluster ayant le rôle `database` ou `cache` conservent leur comportement par défaut réservé à l'infrastructure ; les autres placements conservent le comportement par défaut incluant toutes les applications. Le planificateur, l'observateur et l'exécuteur partagent ces règles. Les déclarations d'infrastructure restent provisionnées pour chaque nœud déclaré. Il ne s'agit **pas** d'un placement sélectif de services, d'une réplication des bases de données existantes ni d'un déplacement automatique de leurs volumes.

La modification de l'étiquette de rôle d'un nœud ne crée pas de cluster de bases de données. Le remplacement d'un hôte dans une cible n'autorise pas la reprise d'une identité de rédacteur. Ces opérations nécessitent les contrats de ressources, d'exécution, d'isolation (fencing) et de récupération de données définis dans la conception du plan de contrôle.
