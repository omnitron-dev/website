---
id: "fr/omnitron/backend-handoff"
slug: "/fr/docs/omnitron/backend-handoff"
title: "Remplacement du backend"
description: "Remplacer un plan de contrôle pendant qu'un propriétaire résident conserve les processus applicatifs."
locale: "fr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "9c5fa5ebfbad2af8"
---

# Remplacement du backend {#backend-replacement}

L'exécution résidente sépare le backend du processus qui détient les applications. `omnitron backend upgrade` remplace le backend tandis que le propriétaire résident conserve les PID des applications, les pools, les routes de topologie locale, les observateurs (watchers) et la capture des journaux sur disque. Les requêtes de la CLI et de la Console sont mises en pause pendant le remplacement et se reconnectent ensuite ; il ne s'agit pas d'une disponibilité ininterrompue du plan de contrôle.

L'exécution résidente est optionnelle (opt-in) sur POSIX. Elle prend en charge le fonctionnement non géré ainsi que des services système distincts pour le propriétaire d'exécution et le gardien du backend. Une architecture héritée à service unique est refusée : le détachement d'un processus enfant n'établit pas une propriété de service indépendante. Le remplacement du propriétaire ou de son runtime Node nécessite toujours une fenêtre de maintenance applicative.

Pour une présentation visuelle de la terminologie liée au propriétaire, au gardien, à la topologie des nœuds et à la Console, commencez par consulter [le guide d'architecture](./architecture.md).

## Choisir le mécanisme de mise à jour {#choose-the-update-mechanism}

| Objectif | Point d'entrée | Périmètre et limites |
| --- | --- | --- |
| Mettre à jour la supervision locale, la Console et les stacks enregistrées | `runtime update prepare` / `apply` | Passe en revue le plan local complet et peut redémarrer les applications qui y sont listées ; voir les [mises à jour locales du runtime](./cli.md#local-runtime-updates). |
| Remplacer le backend résident local | `backend upgrade <sealed-dist>` via son superviseur local | Conserve le propriétaire et les processus applicatifs. La flotte ne peut pas mettre à jour son contrôleur initiateur. |
| Remplacer des backends gérés distants | `fleet rollout` ou Console **Nœuds → Mises à jour gérées du backend** | Utilise des builds scellés et un reçu unique, durable et partagé entre la CLI et la Console. |
| Amorcer un ancien gardien indépendant | `backend guardian prepare` natif et `apply` vérifié | Une fenêtre distincte et qualifiée avant d'utiliser `kernelHandoff@1`. Conserve le backend et le propriétaire sélectionnés. |
| Remplacer le bundle d'espace de travail d'un hôte couplé | `fleet upgrade` ou Console **Avancé · mises à niveau du bundle source d'espace de travail** | Utilise l'ancien contrat hôte/application et peut redémarrer les applications. Les hôtes supervisés de manière indépendante nécessitent la voie du backend géré. |

La première transition d'un démon couplé vers un propriétaire indépendant nécessite toujours une fenêtre de maintenance applicative. Ni un plan de flotte ni une mise à jour du gardien ne transfère la propriété des applications à un nouveau processus propriétaire.

Pour une mise à jour locale du runtime, l'état de santé de chaque application enregistré par `prepare` reste le seuil d'acceptation minimal tout au long de `apply` et de l'acceptation finale. Si une nouvelle vérification relève un état de santé dégradé, la mise à jour est refusée avant toute admission ou modification de processus, en laissant intact le plan examiné. Une amélioration de l'état de santé ne modifie pas à elle seule le condensé de révision. Les vérifications de génération, de configuration, de rôle d'exécution et d'infrastructure restent applicables ; une rotation de worker peut toujours invalider la génération ou l'inventaire examinés.

L'acceptation finale couvre tous les rôles, la disponibilité des applications, la surveillance des sources, les lancements conservés, la Console et l'infrastructure native sous un délai d'observation unique. Une disponibilité transitoire au démarrage diffère d'un conflit de propriété ou d'un résultat inconnu. Une observation expirée ou perdue préserve le reçu non confirmé ; utilisez `runtime update reconcile <digest>` pour accepter un candidat actif entièrement observé sans nouveau redémarrage. Consultez les [mises à jour locales du runtime](./cli.md#local-runtime-updates) pour la décision de récupération et les commandes associées.

L'installation du service natif rend la main avant que le RPC du backend ne soit prêt. Pendant l'observation du démarrage examinée, le `status` JSON signale `DAEMON_UNAVAILABLE` ainsi qu'une absence structurée (`stopped`, `stale`, `silent` ou `unknown`). Les trois premières restent en attente dans la limite du délai partagé ; les échecs de transport inconnus et les conflits d'identité interrompent l'acceptation. L'absence de RPC n'est jamais considérée comme un succès ni comme une autorisation de démarrer un autre propriétaire.

Sur la branche `main` actuelle, le démarrage à froid prend en charge la création de la Console via le même service de cycle de vie que les commandes CLI explicites. Le plan examiné sélectionne la Console cible pour une mise à jour et exactement la Console précédente pour une restauration, y compris lorsque le backend de récupération temporaire possède une autre version. Une Console précédemment désactivée reste désactivée. La mise à jour du runtime observe ce résultat au lieu de lancer un `webapp start` concurrent. Les transferts à chaud du backend conservent la Console active. Lorsque la récupération nécessite des ressources de la Console provenant d'une autre version, le lanceur à froid doit annoncer `coldConsoleProtocol: 1`. La récupération vérifie cette capacité ainsi que l'artefact Console conservé avant d'arrêter le candidat ; un ancien lanceur non pris en charge laisse le reçu et les processus disponibles pour inspection.

La récupération doit également fonctionner lorsque le backend n'est jamais devenu prêt. `xec update local-stage` compile et installe une CLI de réparation scellée sans la sélectionner ni exiger un backend actif. Cette CLI peut récupérer un reçu exact plus ancien sans activer son propre runtime. Sur macOS, une voie de récupération ciblée vérifie de manière indépendante un propriétaire candidat vide, inactif et non réclamé, son gardien, l'artefact sélectionné et les preuves de processus natives. Elle enregistre ce propriétaire sortant avant d'arrêter ses services, puis utilise la restauration du plan initial. Un backend vivant, une application, un worker, une opération en attente ou une identité de processus inconnue entraînent le refus de cette voie. Le reçu n'est jamais modifié manuellement, et les vérifications normales de récupération d'un backend actif restent en vigueur.

L'admission des sauvegardes lors d'une mise à jour locale suit le reçu natif durable tout au long du remplacement et de la restauration du backend. Les planifications reprennent après l'enregistrement persistant d'un reçu terminal, sans notification de libération distincte. Les opérations de sauvegarde à l'issue inconnue conservent leurs réservations de ressources ; une mise à jour du runtime terminée ne les résout pas.

Vérifiez que l'outil de mise à jour exécuté implémente bien ce contrat et inspectez les rôles d'exécution observés de manière indépendante ; la seule préparation ou installation d'un artefact ne l'active pas.

## Compatibilité du propriétaire {#owner-compatibility}

Une enveloppe RPC compatible n'implique pas un comportement de cycle de vie compatible. Un backend scellé déclare les contrats de propriétaire qu'il requiert ; le propriétaire annonce les contrats qu'il implémente. Le contrat `stackControl@1` actuel inclut l'intention durable de la stack, les barrières d'admission et la confirmation de terminaison des processus. L'arrêt de la stack et l'admission au lancement couvrent le même préfixe complet de stack, y compris les applications conservées portant d'anciens noms imbriqués. La surveillance et la récupération ne peuvent pas redémarrer une telle application tant que sa stack parente est bloquée par une barrière.

Le contrat de propriétaire optionnel `executionScopes@1` réutilise ce mécanisme durable pour `{ project, stack, application? }`. Les opérations Netron privées `inspectExecution`, `stopExecution` et `enableExecution` lient l'arrêt d'une application à sa génération de lancement et à la révision de sa stack parente. Une barrière enfant survit au redémarrage du propriétaire ; la réactivation du parent ne peut pas l'effacer. La reprise de l'enfant nécessite la révision d'intention observée. La récupération de stack installée refuse un enfant bloqué séparément avant de lancer le moindre processus. Les propriétaires plus anciens sont refusés avant toute modification RPC ou d'état de récupération.

Ce contrat est une primitive du propriétaire. L'opération publique nommée `stop` contrôle toujours l'exécution en cours sans valider cette barrière enfant durable ; elle ne doit pas être utilisée pour garantir une exclusion après une récupération au démarrage. Il n'existe pas non plus de sélecteur dans la Console ou la CLI permettant de basculer une seule application entre son arborescence de travail et une release. Son activation nécessite une transition du propriétaire, indépendamment d'une mise à jour du backend. Avant de rétrograder le propriétaire, réconciliez explicitement les barrières enfants : un ancien propriétaire ne les comprend pas.

Le contrat optionnel `stoppedStackReconciliation@1` permet à un démarrage local explicite de stack de réconcilier le graphe applicatif complet d'une stack arrêtée, que sa source soit une release sélectionnée ou la configuration de développement enregistrée. Le propriétaire valide la révision parente actuelle, chaque génération conservée ainsi que l'absence de descripteurs de processus actifs. Il révoque les surveillances de sources obsolètes et ne retire que les enregistrements absents du graphe sélectionné. Les journaux, les archives de releases, l'infrastructure et les autres stacks restent intacts. L'arrêt et la réconciliation partagent une seule frontière d'exécution en cours ; un démarrage parallèle ne peut pas rouvrir la stack.

Le contrôleur valide sa sélection de release SQLite existante derrière la barrière d'arrêt durable. Une écriture échouée, une réponse perdue ou une défaillance de l'observateur laisse la stack bloquée pour inspection et nouvelle tentative ou retour arrière explicite. Le démarrage ou la reprise automatique ne retire jamais les enregistrements conservés. Ce contrat est optionnel pour le transfert du backend ; les anciens propriétaires continuent de prendre en charge une composition de stack inchangée et refusent toute modification du graphe avant que le contrôleur ne modifie la sélection. La mise à jour du propriétaire lui-même nécessite toujours une fenêtre de maintenance applicative. Voir [modifier les applications d'une stack locale](./releases.md#changing-a-local-stacks-applications).

Exécutez la **CLI du candidat** avec `backend upgrade <sealed-dist> --check` avant de planifier l'activation. Elle valide l'identité du propriétaire de l'instance sélectionnée et ses contrats avant de déléguer au gardien ou de drainer le backend. La vérification s'exécute à nouveau avant la préparation d'un transfert, et le candidat vérifie de manière indépendante son propriétaire avant de prendre le contrôle. Un ancien propriétaire sans déclaration de capacités ne peut pas satisfaire une nouvelle exigence. Une incompatibilité de version est également refusée ; un numéro de version supérieur n'est pas présumé rétrocompatible.

`backend status --json` expose `execution.ownerCapabilities`. Un champ absent signifie que le backend ne signale pas ces contrats ; un objet vide signifie que son propriétaire n'en a annoncé aucun. `handoffSupported: true` décrit le mécanisme de transfert, et non la compatibilité avec tout futur backend. Si un contrat requis est absent, maintenez le backend actuel en cours d'exécution et préparez une transition contrôlée du propriétaire incluant l'inventaire des applications, les budgets de disponibilité et le retour arrière. Ne contournez jamais le refus en remplaçant les fichiers actifs ou en modifiant une capacité annoncée.

La pré-vérification du candidat dispose d'un délai de 30 secondes. Les échecs conservent un code structuré `BACKEND_PREFLIGHT_*` accompagné du hachage du runtime, du PID enfant, du temps écoulé, de la dernière phase de chargement signalée, du code de sortie et d'une sortie stderr bornée. Le JSON de la CLI conserve les mêmes détails d'erreur transmis via Netron. Un message de progression du chargement est purement diagnostique : l'admission requiert toujours une réponse protocolaire réussie. Un délai expiré avec la phase `not-reported` signifie qu'aucune progression valide n'a été reçue ; cela n'établit pas une cause particulière et ne justifie pas l'activation du candidat.

Une mise à jour à chaud requiert `backendHandoffReviewProtocol: 1` sur le backend actif et son gardien. `--check --json` retourne une admission en lecture seule contenant l'identité du contrôleur, le condensé de configuration effective et les tentatives de sauvegarde exactes. Elle peut inspecter une sauvegarde détenue connue pendant que la récupération est `pending` ; elle ne publie pas de certificat de disponibilité, n'annule pas de travail en cours et n'autorise pas la mise hors service. Les résultats inconnus, les restaurations et les opérations externes continuent de bloquer l'examen.

Un `backend upgrade` autonome est une opération immédiate : il obtient une nouvelle admission lors de cet appel. Un `--check` séparé constitue une inspection, et non une approbation enregistrée. Les plans de flotte et local-sync conservent leur admission examinée d'un appel à l'autre.

L'application de l'admission utilise les vérifications de révision compare-and-set du journal des opérations de sauvegarde. Une tentative examinée terminée est observée sans réexécution. Une nouvelle tentative ou une révision active modifiée nécessite un nouveau plan. Après le drainage, le contrôleur fige son point de contrôle (checkpoint) et compare le registre, les définitions effectives, les déclarations d'infrastructure résolues et les identifiants natifs, l'environnement d'exécution, l'autorisation du propriétaire et l'inventaire des applications avec l'examen. Le candidat vérifie l'infrastructure native par rapport à ce point de contrôle exact figé avant la mise hors service. Un accusé de réception de préparation perdu n'est pas réessayé : inspectez le ticket et le point de contrôle d'origine avant de poursuivre.

## Première transition {#first-transition}

Exécutez `omnitron backend status --json` avant de planifier une mise à jour. `mode: coupled` signifie que le backend possède directement ses workers. Ces forks et threads actifs ne peuvent pas être transférés vers un autre processus parent sans modifier leur cycle de vie. **La première transition nécessite un redémarrage contrôlé de l'application.** La commande de mise à niveau refuse un démon hérité avant de drainer ou d'arrêter quoi que ce soit.

Pendant une fenêtre de maintenance approuvée, conservez la configuration actuelle, les enregistrements de projets, l'inventaire en cours d'exécution et le build précédent. Fusionnez les paramètres suivants dans la configuration existante du démon ; ne remplacez pas ses réglages d'authentification ni d'accès :

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Le répertoire doit appartenir à l'utilisateur du démon, avoir le mode `0700` et être suffisamment court pour les chemins de sockets Unix (le socket généré le plus long doit tenir dans 100 octets). Les points de contrôle et les sockets utilisent le mode `0600`. La configuration doit être sérialisable ; les hooks exécutables doivent être placés dans les modules d'amorçage de l'application.

Démarrez à partir d'un artefact backend scellé et vérifiez la santé de l'application, sa disponibilité, les PID enfants, l'appartenance au pool et l'intégrité du runtime enregistré. Les workers d'amorçage applicatif utilisent l'adaptateur Omnitron et l'instance Titan installés par leur application, préservant l'identité d'injection de dépendances (DI) indépendamment de l'arbre de dépendances du backend (les entrées de module de classe reçoivent également le constructeur `RootModule` exact chargé dans `afterCreate(app, RootModule)`, et les propriétaires de confiance attachent des exécuteurs de stockage dédiés à revendication unique via `@omnitron-dev/omnitron/storage-bootstrap`). Un adaptateur incompatible ou manquant est refusé avec une erreur explicite.

## Compilation et scellement {#build-and-seal}

Compilez et testez dans un checkout séparé ou un répertoire de staging. Ne recompilez jamais les dépendances sous une application en cours d'exécution. L'arborescence source doit être propre et le backend doit contenir un fichier `BUILD.json` valide.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Le freezer copie la fermeture des dépendances runtime installées et l'exécutable Node actuel dans une nouvelle arborescence appartenant au compte de l'instance (en copiant les paquets numérotés avec une concurrence à 4 voies tout en préservant le binaire Node 22 et en refusant de fusionner dans un répertoire racine existant), réécrit les liens de paquets à l'intérieur de l'artefact et enregistre les hachages des fichiers dans `RUNTIME.json`. Il n'exécute aucun script d'installation, aucune mise à niveau de paquet ni aucune opération réseau. Les arguments optionnels `package=compiled-package-directory` sélectionnent explicitement les paquets workspace compilés ; leurs versions doivent correspondre au graphe installé. Conservez l'artefact scellé actuel pour le rollback. Si le paquet inclut Console, sa sortie complète doit être présente à l'emplacement `webapp/dist/index.html` ; un répertoire `webapp` partiel est rejeté. Les paquets headless omettent ce répertoire. Incluez le frontend avant le scellement plutôt que de modifier un artefact installé.

Utilisez l'exécutable Node et la CLI de l'artefact lors du démarrage de cette version :

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Installation permanente et démarrage à froid {#permanent-installation-and-cold-start}

`backend upgrade` installe à la fois la version candidate et la version de rollback dans le magasin permanent de l'instance avant de drainer le backend. Chaque répertoire est adressé par son empreinte SHA-256 complète sous `$OMNITRON_HOME/runtime/releases/`. La copie ne déplace ni ne réécrit jamais une version en cours d'exécution. L'exécutable Node, le backend et la fermeture de dépendances copiés sont revalidés avant la publication et l'exécution ; un répertoire existant contenant des données différentes est refusé.

Le sélecteur de démarrage est stocké de manière transactionnelle dans `runtime/state.db`, en utilisant le magasin d'état existant du démon avec toute la durabilité de SQLite. Il enregistre la version actuelle, la version précédente, la révision du sélecteur ainsi qu'une version de lanceur épinglée séparément. Un bail d'installation exclusif empêche l'exécution concurrente de mises à niveau ou de sélections ; le bail d'un installateur arrêté peut être récupéré. Le démarrage à froid partage ce bail jusqu'à l'initialisation complète du démon, éliminant ainsi la condition de concurrence entre la sélection de version et le fichier PID.

Après la première mise à niveau réussie, utilisez le point d'entrée stable :

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Pour un autre `OMNITRON_HOME`, le lanceur réside dans le répertoire `runtime/bin` de cette instance et conserve le chemin de l'instance. Il suit la version sélectionnée et utilise le Node propre à cette version. Les chemins de démarrage normaux en mode détaché et au premier plan respectent également le sélecteur. Un artefact sélectionné manquant, modifié ou incompatible provoque une erreur, jamais un repli implicite vers un checkout source.

Le démarrage au premier plan libère le bail d'installation après l'initialisation tout en maintenant le processus du démon en cours d'exécution. Un lanceur qui relaie vers le runtime sélectionné attend la fin de ce processus et préserve son code de sortie. La qualification de la CLI native couvre le démarrage détaché, le démarrage installé au premier plan et le relais depuis un autre runtime, y compris l'arrêt par RPC et une invocation répétée sur un démon déjà en cours d'exécution.

Pour préparer une installation pendant que le backend et le propriétaire d'exécution sont arrêtés :

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` ne fait que copier et vérifier. `select` refuse un backend ou un propriétaire en cours d'exécution, une activation inachevée et une transition de migration incompatible. Utilisez `upgrade` pour une installation résidente en cours d'exécution. La sélection d'une version ne rejoue pas un ancien point de contrôle de passation : un démarrage à froid normal lit le registre de projets et la configuration actuels. Un propriétaire actif doté d'applications existantes nécessite toujours une récupération validée plutôt qu'une réconciliation au démarrage.

L'intention d'activation est rendue durable avant le retrait ; le sélecteur ne valide qu'après les vérifications de disponibilité publique et d'identité des applications. Si le coordinateur s'arrête ou si la publication échoue, l'activation inachevée bloque le démarrage à froid. `backend recover` peut vérifier et acquitter un successeur déjà prêt sans lancer un second contrôleur ; sinon, il restaure le rollback vérifié après avoir prouvé que le backend est absent et que l'inventaire du propriétaire est inchangé. Les diagnostics administratifs et la récupération restent accessibles via le lanceur stable dans cet état. Après une activation réussie, la version de gestion éprouvée devient l'amorce de récupération ; une version candidate en échec ne peut pas la remplacer. Un rollback ultérieur vers une version héritée conserve cette version de gestion fonctionnelle.

`execution/active-backend.json` reste un reçu de diagnostic. La base de données d'installation fait office de sélecteur de démarrage. Il n'y a aucune suppression automatique de version : conservez les versions sélectionnée, de rollback et de lanceur, ainsi que tout artefact encore utilisé par un propriétaire ou une application. En particulier, l'installation d'un backend permanent ne déplace pas un propriétaire déjà en cours d'exécution depuis son artefact d'origine.

## Remplacer le backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valide à la fois les artefacts candidat et de retour arrière sans drainer les requêtes.
Chaque fois qu'une infrastructure préservée est présente (y compris des générations conservées de passerelles issues de checkouts de projet), le remplacement vérifie **à la fois** l'adoption du candidat et celle du retour arrière avant de déléguer à un guardian existant, puis de nouveau par rapport au point de contrôle figé avant le retrait, en distinguant les refus liés aux conteneurs de ceux liés aux pairs via des codes d'anomalie typés (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Lors de l'acceptation post-démarrage sur une allocation en cours d'exécution inchangée et entièrement concordante, `probe-pending` (sonde native obsolète ou en échec sur une génération toujours saine) diffère l'acceptation dans la limite du délai d'observation plutôt que d'échouer immédiatement. `omnitron backend select <sha256> --check` prend en outre en charge `--check-return <selected-sha256>` (incompatible avec `--schema-plan`) afin de vérifier les runtimes de déploiement et de retour, les migrations bidirectionnelles ainsi que les aperçus d'infrastructure à froid en direct en une seule inspection en lecture seule (`returnCheck`), et signale `directPairRestartProtocol: 1` lorsque le remplacement direct à froid A→C est pris en charge ainsi que `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) pour les applications gérées par le contrôleur en mode service utilisateur qui nécessitent une nouvelle livraison ou une inspection de reçu avant un changement de propriétaire.
`omnitron --json backend install` signale `receiverRetentionProtocol: 1` lors des installations de récepteur administratif et émet `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) lorsque les vérifications de réserve préalables à la copie refusent l'opération avant la copie. L'activation répète la validation avant le retrait. Les fichiers de migration de base de données modifiés sont refusés par défaut. Une extension compatible du schéma maître nécessite le plan exact et distinct décrit ci-dessous. Un remplacement inspecte également le journal de migration existant via l'exécuteur partagé Kysera d'Omnitron avant d'ouvrir l'accès public entrant. Les migrations en attente, modifiées ou inconnues non approuvées entraînent le refus de l'état de disponibilité ; cette vérification ne crée jamais d'historique ni n'applique de migrations. Les enregistrements hérités sans sommes de contrôle restent explicitement non vérifiés par `omnitron migrate verify --daemon`. L'application séparée d'une migration ne contourne pas la vérification de compatibilité de l'artefact.

Le remplacement s'effectue à travers les étapes suivantes :

1. Rejeter les sessions SSH actives, les transferts de fichiers, les pipelines et les builds de release. Drainer les appels RPC admis, les opérations de propriétés, les tâches Netron et la réconciliation d'infrastructure jusqu'à l'envoi de leurs réponses.
2. Vérifier et installer les artefacts candidat et de retour arrière ; valider l'identité et les spécifications natives des conteneurs. Capturer la propriété des projets, le délai de nouvelle tentative (backoff), la configuration de surveillance et les identités des applications dans un point de contrôle privé.
3. Mettre en pause la collecte des métriques et l'évaluation des alertes. Terminer la collecte de tous les échantillons enfants demandés et persister le lot accepté. Attendre que les tâches d'alerte déjà en cours se terminent. Une fois ces étapes réussies, enregistrer le nouveau bail (grant) du contrôleur avant d'autoriser sa première mutation. Le propriétaire vérifie l'époque (epoch) sur les écritures et les acquittements.
4. Retirer uniquement les services du backend. Le propriétaire continue d'exécuter les applications et de capturer les journaux.
5. Démarrer le candidat et adopter l'infrastructure existante. Ouvrir le RPC public et reprendre la collecte des métriques dès que le candidat est prêt.
6. Vérifier la disponibilité publique, l'identité du propriétaire, l'époque, les PID des applications, les heures de démarrage et les compteurs de redémarrage. Ce n'est qu'alors que le retrait est achevé.

**Si le transfert expire avant le retrait.** Le backend actif reprend la collecte.
Vérifiez `omnitron --json backend installation` pour détecter une activation inachevée et
`omnitron --json status` pour consulter les générations du propriétaire et des applications.
`omnitron --json metrics` affiche la dernière écriture validée, les échantillons en file d'attente et
le nombre d'échantillons abandonnés dans ce processus.

Un backend actif compilé à partir de `0f4b697b` ou d'un descendant indique ce qu'il
attendait à l'échéance des 30 secondes. Par exemple, `child metric sampling` identifie une
récupération en attente, `metric storage flush` identifie la persistance, et
`writing the firing delivery receipt` identifie une écriture en base de données après l'envoi
d'une alerte. `pendingSamples` et `writing` montrent l'état de la file de métriques à cet instant précis.
La persistance des métriques peut s'achever alors qu'une notification est encore en cours de livraison.
Les builds plus anciens signalaient un délai d'expiration de métriques unique pour toutes ces attentes.

Un pool peut remplacer un worker après le transfert selon sa politique normale de recyclage. Comparez d'abord l'inventaire capturé au moment du transfert. Pour un changement de PID ultérieur, mettez en correspondance l'identifiant du worker dans le journal du propriétaire avec son motif de recyclage (par exemple, `max_lifetime`) et son code de sortie.

Un candidat défaillant est arrêté et l'artefact précédent est démarré sous une nouvelle époque. Le retour arrière ne réutilise pas un ancien bail. Un échec à prouver la préservation de l'identité ou de l'inventaire interrompt la récupération automatique plutôt que de deviner quels processus arrêter ou relancer.

Un service ayant échoué avant de créer un conteneur peut transférer son état d'échec lorsque l'inspection native de Docker confirme que le conteneur est absent. Le point de contrôle lie cette absence séparément du service souhaité et de son erreur ; le candidat la vérifie à nouveau et conserve l'état d'échec. Un démon Docker indisponible ne constitue pas une preuve d'absence. Un conteneur précédemment observé mais manquant, une identité ou spécification de conteneur modifiée, ou un point de contrôle hérité dépourvu de cette preuve refuse toujours le transfert. Le transfert ne répare pas l'infrastructure et ne rend pas sain un service en échec.

### Vérifier un reçu de montage antérieur {#historical-mounts}

Certains backends plus anciens enregistraient les montages dans l'ordre renvoyé par Docker.
Pendant le transfert, le candidat vérifie chaque conteneur conservé une seule fois. Si la
comparaison canonique diffère, le candidat peut comparer le reçu antérieur complet
avec les mêmes observations dans leur ordre d'origine.
Il ne peut pas mélanger les formats de comparaison entre les services ni essayer d'autres ordres.

Après une correspondance, le moniteur utilise des comparaisons canoniques. Il conserve l'approbation
d'origine pour la récupération et vérifie à nouveau les ressources lors du retour. Si une preuve
requise est manquante, le transfert s'arrête. Un fichier de passerelle modifié nécessite une
[mise à jour de configuration examinée](./releases.md#prepare-gateway) distincte. Un conteneur en cours
d'exécution ne peut pas prouver à lui seul quelle configuration ses workers ont chargée.

## Récupération après un plantage du backend {#recovery-after-a-backend-crash}

Un backend résident scellé maintient un journal de récupération privé à côté du socket du propriétaire, dans `execution/recovery.db`. Il réutilise le magasin SQLite du démon avec `synchronous=FULL`. Avant de modifier la comptabilité de propriété, il invalide durablement le certificat précédent ; une écriture échouée refuse la mutation. Le dernier instantané reste disponible en privé pour le diagnostic, mais n'est jamais accepté comme certificat de récupération actuel.

Toutes les cinq secondes, un backend au repos lit son propriétaire, le registre de projets et la comptabilité d'infrastructure sans drainer le trafic entrant, provisionner de conteneurs ni mettre en pause les applications. Il ne publie qu'une génération stable sans mutation d'exécution ni opération de cycle de vie inachevée. Les sessions SSH actives, transferts, pipelines et builds empêchent la certification. Les instantanés inchangés ne sont pas réécrits. `execution.recovery` signale `pending`, `ready` ou `unavailable` avec le motif ; une opération en attente ne constitue pas un défaut de santé applicative.

Exécutez `omnitron backend recover` sans point de contrôle pour restaurer un backend ayant planté à partir de son certificat actuel. La commande refuse un contrôleur actif, une activation inachevée, un artefact sélectionné non vérifié ou différent, un registre de projets modifié de l'extérieur, un bail de propriétaire/contrôleur modifié ou toute différence dans l'inventaire d'applications enregistré. L'adoption de l'infrastructure vérifie les spécifications réelles des conteneurs avant la mise en disponibilité publique. La récupération obtient un nouveau bail cloisonné (fenced grant) et utilise le même chemin de remplacement validé qu'une mise à jour planifiée ; elle ne rejoue jamais le démarrage des applications ni les migrations.

Un plantage survenant pendant une mutation peut laisser la récupération non certifiée. Un inventaire de processus modifié, y compris un redémarrage d'application postérieur au certificat, nécessite également une réconciliation plutôt qu'une adoption automatique. Utilisez le motif signalé et le journal privé pour enquêter ; n'arrêtez pas un propriétaire actif pour faire réussir la vérification. Si la récupération elle-même est interrompue après la préparation de son bail, l'installation du runtime enregistre le point de contrôle de transfert explicite pour `omnitron backend recover /absolute/private/handoff-ID.json`.

Contrôles supplémentaires de récupération et de mise à niveau ciblés :

- **Retour arrière sur candidat certifié :** si un backend candidat avait déjà publié son
  propre certificat de récupération avant l'échec d'une vérification finale d'inventaire, prévisualisez et
  appliquez le retour arrière avec
  `omnitron backend recover <checkpoint> --certified-candidate --check` et
  `--review <sha256>`.
- **Récupération à froid sur l'état actuel :** après la sortie d'un rédacteur examiné sous un
  blocage `unconfirmed`, inspectez `omnitron backend installation --recovery`
  (`userServiceBinding`) et examinez la récupération avec
  `omnitron backend recover --current-state --check` suivi de
  `--review <digest>`.
- **Point de contrôle guardian et mise à niveau pré-vérifiée :** préparez un remplacement de guardian
  à partir d'un point de contrôle de récupération existant avec
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  ou exécutez une mise à niveau liée à un fichier de vérification enregistré avec
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Rapport de progression, revalidation et synchronisation locale automatisée :** définissez
  `OMNITRON_UPDATE_PROGRESS=1` pour diffuser des événements de progression délimités par des retours à la ligne sur
  stderr pendant `omnitron --json runtime update`. Pour un périmètre de développement local
  inchangé, utilisez `pnpm exec xec update local-auto --status` et
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (attend jusqu'à 60 s
  de chaque côté pour les certificats de récupération transitoires `pending` avec
  `code: 'execution-busy'` pendant l'arrêt et le démarrage ; réutilise un runtime installé
  vérifié et le plan préparé correspondant issu d'un `--dry-run` précédent, compile le
  contrôleur de manière incrémentielle via Turbo tout en résolvant le vérificateur du contrôleur
  depuis son propre paquet, respecte `OMNITRON_DEV_BUILD_ENV` pour les variables d'environnement
  du compilateur explicitement autorisées, et confie après acceptation le nettoyage
  à un worker d'arrière-plan détaché enregistré dans `runtime/accepted-cleanup.json`
  tout en ne libérant les références de rôle obsolètes dans `runtime/local-updates/` que
  sur une chaîne ininterrompue de transferts de propriétaire acceptés),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) lors de la transition depuis un backend local antérieur
  à la prise en charge de la récupération après redémarrage de passerelle sur checkout, ou
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` pour les mises à niveau
  d'hôte (y compris les transferts résidents de gestionnaire utilisateur Linux `kind: 'user'` préparés
  avec `xec host-operator --user-pair`, où `verifyManagedBoot` prouve à nouveau
  les reçus installés, les exécutables, l'infrastructure et les arborescences de release au fil des
  redémarrages résidents).
- **Compatibilité de retour arrière Studio et Flows :** avant de ramener un contrôleur
  à une release scellée plus ancienne, vérifiez `shared/controller-journal-formats.json`
  (`studioProviders: 1`) et drainez ou cloisonnez les tours d'équipe Studio actifs, les sessions
  d'adaptateur concurrentes et les transferts de flux entre pairs ; un contrôleur plus ancien antérieur à un
  format de journal ne peut pas rouvrir en toute sécurité des enregistrements de salon ou de transfert de flux plus récents.

Le journal n'installe pas lui-même de superviseur du système d'exploitation et ne garantit pas la récupération en cas de défaillance du propriétaire ou de l'hôte. Le mode non géré nécessite toujours qu'un opérateur ou un contrôleur externe invoque la récupération après avoir prouvé que le backend est mort.

## Supervision indépendante par le système d’exploitation {#independent-os-supervision}

Lorsque `executionHost.enabled` est activé, `omnitron service install --prepare` écrit un plan vérifiable sous `runtime/supervision-plan` sans arrêter les processus ni charger les services du système d’exploitation. Le plan contient la configuration privée du runtime ainsi que les deux définitions de service. Pour un backend actif, la préparation exige son certificat de reprise actuel et récupère l’environnement auprès de ce processus. Elle attend jusqu’à 15 secondes un certificat en attente, en libérant le bail d’installation entre les tentatives afin que l’éditeur puisse progresser. Chaque tentative répète les vérifications d’admission ; le certificat doit correspondre à la fois au PID actuel du backend et au runtime sélectionné. Une attente expirée signale le refus concret et ne publie aucun plan partiel. Cette attente n’arrête jamais les processus et ne contourne pas la validation de reprise. L’installation conserve l’environnement préparé tout au long de la pause au lieu de le remplacer par les valeurs du shell d’installation. Un propriétaire actif non géré ne peut pas changer de propriétaire de service système sur place : effectuez un arrêt initial contrôlé avant `omnitron service install`. L’installation refuse un backend ou un propriétaire en cours d’exécution au lieu de les arrêter implicitement.

Le plan par défaut épingle les deux rôles sur le runtime sélectionné. Pour préparer un autre propriétaire installé, utilisez `omnitron service install --prepare --owner-runtime <sha256>`. Le vérificateur d’artefacts ordinaire contrôle ses octets scellés, sa compatibilité native et ses capacités d’exécution par rapport au backend sélectionné. Le plan enregistre les deux empreintes et génère chaque rôle à partir de son propre exécutable ; l’installation exige les mêmes empreintes de propriétaire et de backend sélectionné ainsi que la même portée de service. Cela permet une combinaison de reprise explicitement qualifiée sans modifier les fichiers de service générés. Cela n’établit pas la compatibilité applicative ni celle du schéma de données : qualifiez-les séparément, y compris toute limitation liée à la surveillance des sources.

Après avoir arrêté l’instance, relancez `omnitron service install --prepare` pour examiner un autre propriétaire installé ou un backend nouvellement sélectionné. La préparation valide la structure du plan enregistré, l’instance, le répertoire d’exécution, la portée du service et les identités natives des rôles. Elle copie exactement l’environnement privé enregistré, y compris ses secrets, même lorsque le shell qui effectue la préparation ne possède pas de variables correspondantes. Un enregistrement sauvegardé invalide est refusé ; la préparation ne le remplace pas par les valeurs par défaut du shell. Examinez le nouveau plan avant d’installer. L’installation continue de refuser tout changement de sélection de propriétaire ou de backend tant qu’une préparation explicite n’a pas enregistré ces liaisons.

La préparation et l’installation partagent le verrou d’opération du runtime. L’installation exige également que les tâches launchd soient déchargées, ou que les unités systemd soient inactives sans tâche en file d’attente, et revérifie les preuves de processus avant d’écrire les fichiers actifs. Des résultats inconnus lors des requêtes au système d’exploitation entraînent le refus de l’installation. Pour une fenêtre planifiée de changement de propriétaire, exigez d’abord un certificat de reprise prêt, un gardien prêt sans opération en attente et une sélection de runtime stabilisée ; un certificat peut devenir prêt avant qu’un transfert ne se termine.

Pour une fenêtre de maintenance du propriétaire, examinez puis arrêtez chaque pile applicative avec `stack stop <project> <stack> --keep-infrastructure --dry-run`, puis exécutez le même mode avec son condensat de révision. Cela conserve les bases de données, les caches, les autres conteneurs de la pile, la propriété et les versions sélectionnées tout en désactivant durablement la reprise applicative et en bloquant les démarrages par surveillance ou reprise. Confirmez la fin des processus et chaque reçu par nœud avant d’arrêter les services natifs du propriétaire. Ne remplacez pas cette opération par un arrêt complet de la pile lorsque le plan exige que l’infrastructure reste disponible. Les conteneurs conservés ne prouvent pas à eux seuls la sûreté de reprise applicative ou du schéma de données ; qualifiez séparément les versions exactes et la reprise métier. Une fois le nouveau propriétaire vérifié, démarrez explicitement les versions examinées et vérifiez leur état de santé. Un redémarrage du backend ou du propriétaire ne doit pas annuler silencieusement l’arrêt de maintenance.

Le propriétaire s’exécute dans `dev.omnitron.owner` sur macOS ou `omnitron-owner.service` sur Linux. Le service démon existant exécute un gardien, qui possède toutes les générations de backend. Il utilise les mêmes fonctions de remplacement et de reprise certifiée que la CLI. Les mises à niveau et la reprise via la CLI délèguent à travers son socket Unix privé, de sorte qu’un successeur lancé depuis un shell ne puisse pas échapper à la supervision du système d’exploitation. L’identité de contrôle privée du backend sélectionné détermine son répertoire d’instance avant la recherche du superviseur ; un socket public personnalisé n’est jamais redirigé vers l’instance par défaut du shell appelant. La reprise obtient l’instance à partir du point de contrôle validé ou du journal certifié et vérifie son répertoire d’exécution. Un gardien refuse la mise à niveau ou la reprise d’une autre instance. Aucun point de terminaison HTTP public n’expose ce socket.

Une inspection périodique de santé du gardien ne constitue pas une opération d’opérateur. Une commande peut réserver l’admission pendant que cette inspection en lecture seule se termine, pour dix secondes au maximum. Une deuxième commande, une reprise active ou un arrêt est refusé. L’admission répète les vérifications d’isolation avant de démarrer le travail. Une commande expirée n’est jamais exécutée ultérieurement, et `operationPending` inclut la commande réservée. Le correctif réside dans le gardien : le remplacement du seul backend ne peut pas mettre à jour le comportement d’admission d’un gardien plus ancien.

Avant d’accepter le propriétaire géré, le backend vérifie les PID principaux natifs launchd/systemd, son parent gardien et, sur Linux, des cgroups distincts pour le propriétaire et le backend. Des indicateurs de configuration ou d’environnement ne peuvent pas à eux seuls établir l’isolation. Les points d’entrée de service vérifient leur artefact épinglé avant d’importer le runtime. Les candidats backend restent dans le groupe de processus du gardien ; le propriétaire et les processus applicatifs restent dans leur service séparé.

Si un backend meurt, le gardien ne le restaure qu’à partir d’un point de contrôle certifié ou d’une activation interrompue enregistrée. Si le gardien meurt, le système d’exploitation le redémarre et les mêmes vérifications de propriété s’appliquent. Les nouvelles tentatives de reprise utilisent un délai exponentiel borné et conservent le motif lorsque l’état ne peut pas être prouvé. `omnitron service status` lit les diagnostics du gardien même lorsque le backend est indisponible ; les fichiers privés `execution/supervisor.log`, `supervisor-state.json` et `backend-startup.log` fournissent les preuves sous-jacentes. Un backend vivant non vérifié n’est jamais dupliqué ni tué automatiquement.

Le service propriétaire ne redémarre délibérément pas après un plantage lors du même démarrage de l’hôte. Certaines applications classiques utilisent des groupes de processus distincts, si bien qu’un nouveau propriétaire ne peut pas supposer que tous les processus de son prédécesseur ont disparu. Un reçu durable distingue l’arrêt propre, un nouveau démarrage de l’hôte et une propriété incertaine. Rapprochez les processus survivants avant la reprise du propriétaire ; modifier le reçu seul ne constitue pas un rapprochement. Un `omnitron down` normal arrête à la fois les services et les applications, et `omnitron up` les redémarre. Les redémarrages par le système d’exploitation limités au backend conservent les applications lorsqu’un point de contrôle certifié est disponible.

Pour la portée système, effectuez la préparation en tant que propriétaire non-root de l’instance avec `omnitron service install --scope system --prepare`, puis demandez à un administrateur d’installer les fichiers d’unité examinés aux chemins indiqués. Les unités système nomment ce compte explicitement. Ne préparez pas le runtime applicatif en tant que root et ne copiez pas de secrets dans les directives d’environnement des unités. L’enregistrement privé de supervision conserve les valeurs d’environnement runtime requises ; les définitions d’unité ne transportent que le chemin de l’instance.

### Migration d’un nœud Linux existant {#migrating-an-existing-linux-node}

Un démon couplé possède ses processus applicatifs. Sa première transition vers des services système indépendants nécessite un redémarrage applicatif contrôlé. Les remplacements ultérieurs du **backend** conservent le propriétaire, les PID applicatifs et les liaisons de dépendances du runtime. Le remplacement du propriétaire lui-même nécessite toujours une fenêtre de maintenance.

Préparez une copie scellée à l’aide de l’exécutable Node et des dépendances installées de ce nœud. Avant d’arrêter quoi que ce soit, validez ses lecteurs d’amorçage applicatif, sa santé opérationnelle, les permissions de son socket privé, l’identité de son superviseur natif et son environnement enregistré. Sauvegardez l’ancienne configuration, les définitions d’unités, les enregistrements de projets et des sauvegardes SQLite à chaud ; préparez les nouvelles unités propriétaire/backend ainsi qu’une procédure concrète de retour arrière aux côtés de l’installation en cours d’exécution.

Un remplacement de propriétaire exige également des vérifications de reprise à froid des applications dans les deux sens. Exécutez l’admission de version ordinaire sur les enregistrements de projets réels, les entrées de configuration et les archives sélectionnées pour le candidat comme pour le retour arrière. Le descripteur de lancement conservé d’une application en cours d’exécution ne prouve pas qu’un nouveau propriétaire puisse charger sa version une fois ces entrées modifiées. Les seules vérifications réussies de transfert du backend ne qualifient pas cette reprise. Résolvez toute dérive de déclaration avant la fenêtre ; ne contournez pas la vérification d’empreinte pendant la reprise.

Les processus enfants d’amorçage et les pools utilisent le `cwd` déclaré de l’application, avec repli sur le répertoire de son projet. Les fichiers persistants appartiennent à cet emplacement ou à un répertoire de données explicitement configuré, jamais au runtime scellé du propriétaire. Validez cette frontière avec de vrais processus enfants ; une empreinte de paquet inchangée ne justifie pas des écritures inattendues dans une arborescence de runtime installée.

Conservez le compte d’instance existant, son répertoire personnel et les liaisons de dépendances applicatives. Faire passer une installation héritée appartenant à root vers un autre compte constitue une migration distincte : cela peut affecter les fichiers applicatifs, les identifiants et l’accès aux conteneurs. Le flux automatique `service install --prepare` continue d’exiger un compte non-root pour les nouvelles installations système. Une migration examinée par un administrateur d’une instance existante appartenant à root doit conserver explicitement cette identité et les chemins de contrôle privés ; elle n’autorise ni un second démon ni des sockets partagés.

Pendant la fenêtre approuvée, désactivez la surveillance de fichiers, arrêtez les applications proprement, vérifiez que leurs processus se sont terminés, puis mettez hors service l’ancien démon. Activez l’exécution résidente, sélectionnez le runtime scellé et installez les deux services supervisés indépendamment. Démarrez le propriétaire avant le backend. Confirmez l’inventaire applicatif d’origine, la santé opérationnelle, un certificat de reprise prêt, des cgroups natifs distincts et la livraison durable des journaux avant de passer à un autre nœud.

Planifiez séparément le démarrage des processus et la disponibilité métier. Un processeur de flux peut être en ligne pendant qu’il reconstruit une fenêtre d’observation complète ; une connexion saine ou un PID actif ne prouve pas que ses sorties soient exploitables. Définissez le budget d’acceptation à partir des exigences réelles en données de la charge de travail, de sa latence de démarrage et de sa cadence d’échantillonnage. Par exemple, une fenêtre d’entrée de cinq minutes peut nécessiter une minute complète supplémentaire à la frontière. Un délai générique de contrôle de santé de quatre minutes forcerait un retour arrière inutile et créerait un second trou dans cette entrée.

Enregistrez la dernière vérification en attente, son motif et le temps d’attente écoulé. Une connexion ultérieure réussie remplace une erreur de socket antérieure dans le diagnostic ; ne signalez pas cette erreur obsolète lorsque la santé métier est le véritable facteur bloquant. Conservez le résultat de santé d’origine et retenez les sorties dépendantes jusqu’à ce qu’il réussisse. Ne fabriquez jamais d’exhaustivité, ne rejouez pas une prévision manquée et ne redémarrez pas à répétition un collecteur sain pour faire disparaître un avertissement de fenêtre de données. Incluez les mêmes exigences de disponibilité dans la vérification du retour arrière. Si la restauration du runtime a réussi mais que la disponibilité des données est en attente, signalez ces états séparément et vérifiez la reprise avant de clôturer le compte rendu de maintenance.

Le retour arrière restaure la propriété des services, la configuration et le runtime conservé. Il doit d’abord prouver que le nouveau propriétaire et ses processus applicatifs se sont arrêtés. Conservez les journaux nouvellement écrits, les acquittements de réplication et les données applicatives : ne restaurez pas un instantané SQLite antérieur à la transition par-dessus ceux-ci. Conservez les journaux de runtime et d’exécution de la transition échouée à des fins de diagnostic.

Le déploiement applicatif à distance reconnaît un backend géré scellé et stabilisé grâce à son runtime sélectionné, à son parent gardien natif et à ses cgroups distincts pour le propriétaire et le backend. Une sélection obsolète ou un processus non concordant est refusé. Le flux couplé `fleet upgrade` refuse un nœud supervisé indépendamment avant d’arrêter ou de relier toute application. Utilisez `fleet rollout` pour les backends gérés distants enregistrés et `backend upgrade <sealed-runtime>/packages/0/dist` pour le superviseur local. Conservez les bundles de framework encore référencés par des applications.

## Métadonnées de somme de contrôle sur les migrations existantes {#checksum-metadata-on-existing-migrations}

L'ajout d'une somme de contrôle déclarée à une migration procédurale existante ne modifie pas son opération de schéma. La vérification de compatibilité partagée utilisée par la sélection à froid et le remplacement de backend n'admet ce changement que lorsque tous les fichiers et dossiers de migration sont inchangés et que la syntaxe exécutable du registre est identique après suppression de ces propriétés littérales de somme de contrôle. Les noms, l'ordre, les liaisons `up`/`down` importées et les références aux migrations SQL doivent rester inchangés. Les entrées dynamiques, les corps modifiés, les hooks, les instructions supplémentaires et le remplacement d'une somme de contrôle déjà déclarée sont refusés. L'inspection analyse les registres sans les importer ni exécuter de code de migration.

Un gardien plus ancien compare encore l'intégralité du registre octet par octet. La CLI candidate explique cette limitation avant d'effectuer tout drainage. Utilisez la [transition du gardien existante](#updating-the-guardian) pour installer un gardien doté de `migrationChecksumMetadata: 1`, tout en conservant le backend sélectionné, le propriétaire d'exécution et les processus applicatifs. Répétez ensuite `backend upgrade --check` et la transition de backend révisée. Cela ne nécessite pas de remplacement de propriétaire ; les autres modifications de capacités du propriétaire restent une opération de maintenance distincte.

Aucune ligne de l'historique des migrations n'est réécrite ou adoptée par cette vérification de compatibilité. Les sommes de contrôle nulles historiques restent inconnues, y compris leurs heures d'exécution d'origine. Un retour arrière vers un registre plus ancien peut supprimer les déclarations de sommes de contrôle, mais ne supprime jamais les sommes de contrôle enregistrées dans la base de données. Cet ancien runtime peut être incapable de vérifier ces déclarations ; il ne doit pas être signalé comme une nouvelle preuve d'intégrité. Un changement SQL ou de schéma nécessite toujours le plan de schéma distinct décrit ci-dessous.

## Extension de schéma compatible {#compatible-schema-expansion}

Les modifications de schéma et le remplacement de backend sont des opérations distinctes. `omnitron backend schema prepare` lit la base de données du maître en cours d'exécution et enregistre un plan privé ; `omnitron backend schema apply` applique ou reprend ce plan sous le même verrou consultatif Kysera que les migrations Omnitron normales.

Si le lanceur actif est antérieur à ces commandes, invoquez directement le candidat vérifié : `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. L'installation seule d'un artefact ne le sélectionne pas et ne met pas à jour le lanceur en cours d'exécution. Après l'activation réussie du backend, le lanceur stable utilise la version sélectionnée.

Avant la préparation, activez un pont de compatibilité prenant en charge le protocole d'extension de schéma 1 tout en conservant le registre de migrations existant. Pour les services indépendants, mettez à jour le gardien vers une version qui comprend les plans de schéma. Ces deux étapes préservent le propriétaire d'exécution et les processus applicatifs. Un backend hérité dépourvu du protocole de compatibilité est refusé.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

La préparation installe le candidat scellé sans le sélectionner ni l'exécuter comme backend. À partir d'Omnitron 0.4.13, elle utilise la même revue de propriété récente que le transfert de backend : une sauvegarde connue et détenue localement peut se poursuivre pendant l'inspection de la base de données. Cette revue n'annule pas la sauvegarde et ne certifie pas la récupération. L'application du schéma nécessite toujours un certificat de récupération à l'état inactif en cours de validité ; aucun DDL n'est autorisé par la préparation seule. Le plan identifie les deux empreintes complètes de runtime, l'instance, l'identité réelle de la base de données et du schéma PostgreSQL, les corps de migration inchangés, le registre ordonné, les nouvelles sommes de contrôle exactes, l'historique actuel et le propriétaire conservé. Il ne contient aucun mot de passe de base de données. Seules les migrations explicitement déclarées comme extensions rétrocompatibles dans la politique révisée du candidat sont éligibles. Un nouveau nom de fichier seul ne suffit pas. La politique publiée en 0.4.13 couvre les résultats de reçus de réplication, l'historique des métriques, les baux de cluster et les enregistrements d'admission de pipeline nullables. Chaque candidat déclare ses extensions prises en charge dans `schema-expansion-policy.ts`. Un retour arrière du runtime conserve les colonnes additives et leurs données. Il ne doit pas exécuter une migration descendante destructive pour effacer des requêtes révisées ou l'historique de récupération. Qualifiez le runtime de retour arrière conservé par rapport au schéma étendu et à sa projection DTO publique.

L'application vérifie à nouveau l'instance en cours d'exécution et la sélection. Elle publie de manière durable le reçu de compatibilité exact **avant** d'exécuter le DDL, puis vérifie encore l'historique sur la connexion verrouillée de Kysera. L'acquisition de verrou en base de données est limitée à cinq secondes par verrou et chaque instruction individuelle à soixante secondes ; une base de données bloquée génère une erreur, et non une attente de schéma illimitée. Une interruption du coordinateur peut laisser un plan approuvé en attente : relancez la même commande `apply`. Les ajouts validés sont reconnus grâce à leurs sommes de contrôle enregistrées et ne sont pas rejoués. Des modifications d'historique sans rapport, une dérive, des définitions manquantes ou une base de données différente interrompent l'opération.

Le journal du démon stocke désormais les nouvelles sommes de contrôle de contenu via la colonne nullable de somme de contrôle de Kysera. Les noms existants, les horodatages et les sommes de contrôle héritées inconnues restent inchangés ; cela n'atteste pas rétroactivement les anciennes sources. L'inspection en lecture seule ne crée jamais la colonne. Lors de l'initialisation des migrations, Kysera l'ajoute tout en conservant son verrou existant. Le journal déployé et l'identité du verrou sont conservés.

Un runtime de compatibilité n'accepte un historique de migration futur que lorsqu'un reçu privé correspond à son propre artefact immuable, aux corps de migration d'origine, à l'identité de la base de données et à chaque somme de contrôle future observée. Cela prend également en charge un redémarrage à froid après qu'une migration a été validée mais que le coordinateur s'est arrêté avant de marquer le plan comme terminé. Les lignes futures inconnues ou sans somme de contrôle sont refusées. Un runtime de compatibilité ne peut pas annuler des migrations qu'il ne possède pas.

Dans les builds contenant `d52ccdde`, l'alerte **Linux storage degraded** ajoute la migration PostgreSQL `018_host_storage_alert` sur le maître et la migration `002_host_storage_alert` sur les nœuds SQLite. Avant l'extension, exécutez un backend compatible capable de distinguer les alertes générées localement des événements reçus d'un nœud authentifié. Omnitron vérifie le composant d'écriture conservé ainsi que le corps exact de la migration. Un événement antérieur dont l'origine ne peut être établie reste dans l'historique comme non vérifié. Le maître lie le nouveau schéma aux deux runtimes scellés dans son reçu local. Un nœud SQLite applique sa migration au démarrage et peut revenir vers ce backend compatible en conservant son historique local intact. [Diagnostics du stockage hôte](./diagnostics.md#host-storage-health)

Pour revenir au pont conservé, utilisez `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Le schéma reste étendu. La mise à niveau comme le retour arrière revalident le plan appliqué et la base de données ; `--schema-plan` n'est pas un contournement général de compatibilité. Conservez le plan, le reçu, l'index des reçus et les deux versions scellées tant qu'un retour arrière reste nécessaire.

À partir d'Omnitron 0.4.13, une instance gérée arrêtée peut sélectionner un runtime installé en utilisant les mêmes preuves appliquées :

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

La base de données est inspectée via l'environnement géré privé. Le binaire de retour arrière d'origine reste épinglé ; un candidat corrigé doit conserver l'arborescence complète des migrations maître et nœuds de la cible. L'approbation publiée, l'identité de la base de données, l'ordre du registre, les sommes de contrôle et l'historique sont revalidés. L'inspection utilise des sessions PostgreSQL en lecture seule. Aucun DDL ni aucune nouvelle approbation n'est impliqué. L'exigence normale d'arrêt du service et la revue d'infrastructure continuent de s'appliquer. D'autres formats persistés, comme une sauvegarde inconnue révisée, peuvent interdire indépendamment un backend plus ancien même lorsque son schéma SQL est compatible.

Après un retour arrière au niveau applicatif, le schéma additif peut déjà être validé. Pour un candidat corrigé doté de **définitions de migration identiques**, préparez une nouvelle liaison à partir du plan appliqué conservé :

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La préparation vérifie les runtimes scellés d'origine, l'identité de la base de données, l'ordre du registre, les corps de migration, les sommes de contrôle et l'historique complet d'exécution. Elle conserve la base de référence d'origine ; les sommes de contrôle héritées inconnues restent inconnues. L'application de la nouvelle liaison prend le même verrou de migration et n'effectue aucun DDL lorsque l'extension révisée est déjà terminée. Un plan inachevé doit d'abord être repris ; une nouvelle migration, un historique modifié ou un runtime de retour arrière étranger est refusé. Le plan et le reçu d'origine restent disponibles pour l'audit et le retour arrière.

Ce flux de travail couvre actuellement les extensions PostgreSQL du maître. Les transitions SQLite locales des nœuds, les modifications destructives de schéma, les changements d'ordre et les modifications des corps de migration déployés nécessitent un déploiement distinct. Aucun point de terminaison public de Console ne peut exécuter des plans de schéma ou des artefacts locaux.

## Mise à jour du gardien {#updating-the-guardian}

`omnitron backend guardian` gère le gardien indépendamment de la sélection du backend et du propriétaire d'exécution. Pour les services utilisateur pris en charge et les services système Linux qualifiés appartenant à root, `omnitron backend guardian prepare` enregistre un plan et `omnitron backend guardian apply` l'applique ou le reprend :

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passez la racine du runtime scellé à `guardian prepare`, et non son sous-répertoire `packages/0/dist`. Ce répertoire compilé constitue l'entrée de `backend upgrade` ; l'installateur du gardien résout ses propres fichiers à partir du manifeste du runtime. La restauration après examen utilise l'artefact enregistré de chaque rôle lorsque ces versions diffèrent.

Utilisez un runtime de gestion qui fournit `--check`. Il lit le plan préparé et revérifie le backend sélectionné, le propriétaire, l'inventaire, les opérations en attente, l'unité native et la limite d'arrêt Linux sans démarrer la transition. Vérifiez `phase: prepared` et `checked: true` avant d'approuver. Un plan terminé renvoie son reçu précédent avec `checked: false`, ce qui ne constitue pas un nouveau contrôle de disponibilité. L'application effectue de nouveau les vérifications sous le bail d'installation.

Après avoir examiné les preuves actuelles, appliquez le même plan séparément.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Si le lanceur installé est antérieur à ces commandes, invoquez directement l'exécutable `node` du candidat et `packages/0/dist/cli/omnitron.js`. La préparation vérifie et installe le runtime de gestion scellé, enregistre le fichier d'unité chargé ainsi que les identités actuelles du propriétaire et des applications, et sauvegarde un plan privé. Elle n'arrête pas les services. L'enregistrement contient la configuration de supervision et l'unité d'origine pour la récupération ; n'en publiez pas le contenu.

Le backend actif fournit son chemin de socket public via son service de contrôle privé authentifié. La lecture de cette configuration ne nécessite pas de certificat de récupération. Avec `backupHandoffProtocol: 1`, le plan enregistre également les tentatives de sauvegarde exactes détenues localement que la transition peut annuler. La préparation et `--check` se contentent d'inspecter ces opérations. Les restaurations, les résultats inconnus et les opérations sans propriété locale confirmée restent bloquants.

L'application transmet les références examinées au transfert de backend ordinaire. Avant la préparation, puis à nouveau par rapport au point de contrôle figé avant le retrait de l'ancien gardien, la transition revalide l'artefact de backend sélectionné et le contrat d'adoption. Une tentative déjà terminée est observée sans rejeu ; une tentative active nouvelle ou modifiée nécessite un nouveau plan. Après avoir drainé les sauvegardes approuvées, le backend obtient son point de contrôle strict et enregistre une intention d'activation. Ce n'est qu'à ce moment-là qu'Omnitron arrête la tâche OS native du gardien, remplace son unité et sa configuration privée, et démarre le nouveau gardien. La version existante du backend est restaurée avec une nouvelle époque de contrôleur. Le propriétaire et les processus d'application restent dans leur tâche distincte. Les requêtes CLI et Console se mettent en pause pendant la restauration du contrôle du backend.

Si la réponse de préparation est perdue, le plan reste à l'état `preparing` avec un `prepareBinding` SHA-256 persisté épinglant l'identifiant du plan, le hachage du runtime, le PID, la révision de sélection, l'octroi du contrôleur et les empreintes de configuration (effacés en cas d'abandon). La poursuite du même plan doit observer son ticket de contrôleur d'origine et la liaison correspondante ; elle ne répète jamais une préparation non acquittée et ne déduit jamais le succès d'une réponse manquante.

Un pool peut recycler un worker pendant qu'un plan attend d'être examiné. Si la vérification en lecture seule refuse un inventaire modifié avant le retrait, préparez un nouveau plan et examinez son nouveau PID et ses nouvelles preuves d'inventaire. Conservez l'ancien reçu. Une modification survenue après le début de la transition nécessite l'inspection de sa phase et de son point de contrôle d'origine.

Le plan peut être repris : exécutez la même commande `apply` après une interruption du coordinateur. Il refuse les unités modifiées, un propriétaire différent, un inventaire d'applications modifié ou une activation concurrente. Un plan terminé renvoie son reçu d'origine sans démarrer un autre processus ; utilisez `omnitron backend status` pour connaître l'état actuel. Pour revenir à un gardien précédent, préparez un nouveau plan pour son runtime scellé conservé. Aucune migration de base de données n'est effectuée, et les contrôles de compatibilité du candidat backend restent en vigueur.

Le remplacement du gardien prend en charge les services utilisateur launchd/systemd et les services système Linux appartenant à root dotés d'une unité chargée pouvant être arrêtée indépendamment. Pour le périmètre système, la préparation vérifie l'unité installée, son exécutable, la propagation de l'arrêt, les hooks et les drop-ins. L'application revérifie ces propriétés et préserve le compte, l'environnement et le répertoire de travail de l'unité. Préparez et examinez un plan de gardien distinct pour les installations antérieures au transfert de flotte cloisonné. La mise à jour du runtime du propriétaire d'exécution nécessite toujours une fenêtre de maintenance applicative.

Sous Linux, le cgroup complet du gardien ne doit contenir que le gardien et le backend enregistrés, sans aucun descendant occupé. Un refus signale le groupe relatif ainsi que les PID attendus/observés séparément d'un état de groupe gelé ou ambigu. Une inspection de santé peut brièvement démarrer un autre processus dans le groupe racine. Pendant la préparation et lors du contrôle de limite d'arrêt après drainage dans `applySupervisorTransition`, Omnitron peut attendre jusqu'à 1,5 seconde entre deux inspections complètes lorsque les deux processus d'origine sont présents (`observeServiceFence` avec un callback `revalidate`). Il vérifie les mêmes durées de vie de processus et revalide l'inventaire du propriétaire, l'enregistrement de démarrage, le plan de transition, la sélection et l'activation après la sortie de l'enfant transitoire avant d'arrêter l'unité du gardien (sans jamais répéter la préparation, l'activation ou le retrait). Si le refus persiste, inspectez les PID signalés. Un processus manquant, un descendant occupé ou un état de groupe ambigu fait échouer l'inspection. L'examen et l'application vérifient immédiatement le périmètre actuel, y compris le contrôle avant l'arrêt de l'unité.

Le noyau définit `cgroup.procs` comme un ensemble non ordonné de processus et peut répéter un PID lors d'une lecture. Le lecteur normalise l'ordre et les entrées répétées tout en maintenant un rejet strict des processus supplémentaires ou manquants. Les durées de vie des processus, les identités des exécutables et l'appartenance au cgroup sont vérifiées deux fois indépendamment ; la normalisation ne dispense pas de ces vérifications. Consultez la documentation [interface Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Le moniteur de point de contrôle de récupération réessaie un instantané occupé une fois après 250 ms. Cela évite d'échantillonner de manière répétée un court drainage de métriques à la même phase d'une période partagée de cinq secondes. Un propriétaire occupé n'est jamais certifié : la génération du contrôleur, les opérations en cours et la révision de propriété doivent toujours concorder. Un état durablement occupé reste `pending`, et l'arrêt du moniteur annule la nouvelle tentative planifiée.

## Limites d'arrêt du propriétaire {#owner-shutdown-boundaries}

Une mise à jour du propriétaire est une opération de maintenance distincte d'un transfert de backend. Drainez les applications via le service de contrôle privé du propriétaire, vérifiez que leurs PID se sont terminés, demandez un arrêt gracieux du propriétaire et attendez son reçu propre durable avant de décharger ou de remplacer le service natif. Un dépassement de délai constitue une transition en échec ; ne démarrez pas un second propriétaire et ne passez pas à l'hôte suivant.

Les nouvelles unités systemd du propriétaire utilisent `SendSIGKILL=no` tout en conservant leur cgroup et `Restart=no`. Un dépassement du délai d'arrêt laisse les processus non résolus en attente d'une récupération explicite ; cela n'autorise pas un arrêt forcé. Les unités déjà installées conservent leurs anciens paramètres jusqu'à une mise à jour d'unité examinée. launchd conserve son délai OS fini : terminez l'arrêt gracieux privé avant de décharger sa tâche, plutôt que de définir un délai d'arrêt système infini.

Le propriétaire journalise les étapes d'arrêt (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Les erreurs d'arrêt d'application n'omettent pas la tentative finale de terminaison du gestionnaire de processus. Tout échec d'arrêt d'application, de drainage du gestionnaire, de terminaison ou d'étape de persistance empêche l'émission d'un reçu propre ; les appels d'arrêt répétés conservent ce résultat en échec. Les durées de vie des PID natifs et les groupes de processus vides doivent toujours être vérifiés indépendamment. L'appel public `stopAll` d'application laisse le gestionnaire utilisable ; seul le cycle de vie du propriétaire effectue son arrêt terminal. Conservez tout reçu non propre ainsi que le journal natif. La récupération exige une preuve concernant la durée de vie enregistrée du propriétaire, l'inventaire des applications arrêtées et les groupes de processus OS vides ; modifier un reçu seul ne constitue jamais une preuve. Conservez ces preuves et le reçu d'origine lors de l'enregistrement d'une réconciliation explicite.

La réconciliation explicite après plantage prend en charge launchd sous macOS et les services système systemd sous Linux. La CLI scelle l'observation native avant un drainage approuvé séparément, puis la vérifie de nouveau avant d'émettre un acquittement à usage unique. La préparation exige que toutes les identités enregistrées du propriétaire précédent soient prouvées disparues et qu'aucun socket de propriétaire actif ne subsiste. Un backend/gardien survivant et son socket restent dans l'inventaire scellé ; ils n'empêchent pas la préparation d'un plan examinable. Ils doivent être arrêtés, avec tous les processus et sockets d'application enregistrés, avant l'acquittement. La préparation n'autorise jamais un drainage et ne démarre jamais un nouveau propriétaire. Le propriétaire de remplacement vérifie les mêmes preuves sous un verrou noyau à descripteur hérité (`lockf` sous macOS, `flock` sous Linux). La sortie de l'utilitaire laisse le verrou détenu par Node ; la mort du processus le libère sans suppression de fichier de verrou obsolète. Le reçu non propre d'origine reste intact, et un enregistrement de consommation durable empêche tout rejeu lors d'une publication d'acquittement interrompue.

Les preuves macOS lient le domaine launchd et l'UUID de session de démarrage, les identités de naissance des PID, les descendants observés, les groupes de processus conservés et les sockets Unix du répertoire d'exécution. Elles incluent les workers non-Node. Les barrières de l'hôte et de durée de vie des processus partagent le `kern.bootsessionuuid` stable ; la modification du texte `kern.boottime` hérité ne constitue jamais une preuve de redémarrage. Un reçu hérité non propre est conservé et ne peut être lié à l'UUID actuel que par une réconciliation scellée explicite. Les reçus d'arrêt propres hérités restent valides pour un démarrage ordinaire ; l'assemblage des journaux conserve les rédacteurs actifs hérités incomparables. Les naissances de processus sont collectées en UTC via un contrat d'identité unique partagé pour la récupération des journaux, les preuves natives du propriétaire et la coordination du déploiement. Une identité héritée en heure locale reste ambiguë tant que son PID est actif ; modifier le fuseau horaire de l'observateur ne peut prouver la mort d'un processus ni lever une barrière de mise à jour. Les nouveaux plans de récupération macOS utilisent le protocole 2, de sorte que les outils de récupération antérieurs les refusent au lieu de mal interpréter l'identité UTC. Utilisez l'outil de récupération et le propriétaire actuels pour un tel plan ; un propriétaire hérité requiert une procédure de récupération compatible examinée séparément. Les journaux de déploiement conservent un champ de naissance hérité nul aux côtés de la durée de vie canonique afin que les backends plus anciens conservent par prudence un rédacteur actif lors d'une restauration. Contrairement aux cgroups Linux, les groupes de processus ne peuvent pas révéler un processus non enregistré qui s'est détaché et réaffilié avant l'observation. Fournissez la cohorte enregistrée complète et auditez indépendamment le drainage ; les observations natives incomplètes refusent la récupération. La récupération n'envoie jamais de signaux aux processus et n'adopte jamais leurs descripteurs. Consultez la [procédure de récupération CLI](./cli.md#recover-after-an-execution-owner-crash).

## Modification du routage des journaux du propriétaire {#changing-owner-log-routing}

Une unité launchd générée par la version actuelle d'Omnitron conserve la sortie stdout structurée ainsi que stderr ; systemd utilise le journal natif. Consultez [journaux du propriétaire et du superviseur](./observability.md#owner-and-supervisor-journals) pour les chemins et les limites de rétention. Les unités launchd générées précédemment peuvent encore contenir `StandardOutPath=/dev/null`.

Pour une correction portant uniquement sur la journalisation, conservez exactement le même runtime du propriétaire, l'exécutable Node, les arguments, l'environnement et la politique de redémarrage. Sauvegardez l'unité installée et ne modifiez que sa destination stdout. Préparez la restauration avant de décharger la tâche : modifier un fichier plist sur disque seul ne répare pas le stdout du propriétaire actif. Arrêtez gracieusement le backend et le propriétaire, vérifiez le reçu d'arrêt propre du propriétaire, rechargez la tâche corrigée, puis restaurez le backend et l'inventaire exact des applications. Confirmez que les nouveaux enregistrements JSON et stderr atteignent la destination. Si le démarrage ou la santé des applications échoue, arrêtez gracieusement les tâches candidates et rechargez l'unité sauvegardée avec le même runtime épinglé. Préservez les bases de données et les données d'expérience ; ne restaurez pas un instantané de base de données obsolète par-dessus de nouvelles écritures. Un arrêt incertain du propriétaire nécessite une réconciliation, et non le démarrage automatique d'un second propriétaire.

## Clients RPC de longue durée {#long-lived-rpc-clients}

Le backend se reconnecte également au propriétaire d'exécution résident après une rupture de socket privé. Chaque connexion revérifie la propriété et les permissions du socket, puis valide l'identité du propriétaire avant d'envoyer les curseurs d'événements conservés, les acquittements ou les mutations. Un propriétaire différent n'est jamais adopté automatiquement. L'interrogation d'observation utilise son propre transport avec un délai d'expiration de requête de quatre secondes ; une requête de surveillance lente ne peut ni accumuler des interrogations abandonnées ni interrompre une opération applicative de longue durée. Un échec d'acquittement déclenche un diagnostic distinct d'un échec d'observation. Les deux se résolvent une fois que l'opération correspondante réussit.

Les requêtes d'observation concurrentes partagent la même opération en attente. L'activation du rejeu attend cette opération, y compris la persistance et l'acquittement, au lieu de retourner prématurément parce qu'une interrogation périodique est déjà en cours. Une écriture ou un acquittement échoué laisse tout de même des enregistrements dans le journal du propriétaire et déclenche le diagnostic de livraison ; l'achèvement d'une observation seul ne constitue pas une preuve de livraison durable.

Les clients retournés par `createDaemonClient()` et le client TCP de flotte se reconnectent lors de l'appel suivant après une déconnexion du backend. Les descripteurs de service obtenus avec `client.service(name)` restent utilisables : chaque appel résout le service sur la connexion courante. Netron continue de gérer la découverte, la sérialisation, les propriétés distantes et le transport de flux.

Les appels répétés ou concurrents à `Netron.connect(address)` partagent un seul pair persistant sur cette instance. Un remplacement explicite annule une reconnexion planifiée devenue obsolète. Des entités principales distinctes ou des connexions détenues indépendamment nécessitent des instances Netron séparées dotées d'identifiants uniques.

Les poignées de main de transport binaire ont une durée de vie bornée. Une déconnexion rejette immédiatement une connexion inachevée ; l'arrêt de Netron annule les poignées de main en attente et les minuteurs de reconnexion. Une déconnexion tardive d'une connexion précédente ne peut pas supprimer un pair de remplacement ayant la même identité.

Une invocation déjà envoyée lorsque la connexion échoue est immédiatement rejetée avec `TransportLostError`, incluant son `pendingPacketId`. Il s'agit d'un résultat inconnu, et non d'un délai d'attente de requête dépassé. **Elle n'est jamais rejouée automatiquement :** l'absence de réponse ne prouve pas qu'une mutation n'a pas été validée. Inspectez l'ID d'opération ou l'état courant avant de décider s'il faut l'envoyer à nouveau. Les flux en direct et les références détenus par l'ancienne connexion doivent être rouverts par leur consommateur.

Lors d'un passage de relais ordonné, les nouvelles requêtes et tâches reçoivent un refus explicite `SHUTTING_DOWN` pendant que le travail déjà admis se termine. Une déconnexion forcée peut tout de même laisser une réponse indisponible. La livraison persistée des journaux et des métriques suit un protocole distinct : les journaux et boîtes d'envoi conservent les ID d'origine jusqu'à ce qu'une validation en base de données soit confirmée, de sorte que les acquittements perdus peuvent être rejoués en toute sécurité. Consultez [capture, persistance et rejeu](./observability.md#capture-persistence-and-replay). Les appels RPC génériques, les flux en direct et les gestionnaires d'événements arbitraires n'acquièrent pas de livraison durable via une reconnexion de transport.

Mettez à jour les consommateurs de longue durée vers ce client avant de vous appuyer sur le remplacement du backend. La mise à jour du backend ne peut pas remplacer le code client déjà chargé dans un autre processus ; les consommateurs plus anciens qui conservent un proxy de service brut nécessitent un redémarrage contrôlé séparé avec la dépendance mise à jour. Épinglez cette dépendance indépendamment du backend, en particulier pour les applications dotées de vérifications d'intégrité d'exécution enregistrées.

## Sondes de socket de courte durée {#short-lived-socket-probes}

Titan PM vérifie les anciens fichiers de socket Unix avant d'envisager leur suppression. Une connexion active reste ouverte jusqu'au premier message d'accueil du serveur, jusqu'à EOF ou jusqu'à un délai borné de 250 ms ; seul un `ECONNREFUSED` explicite sur un ancien chemin sans propriétaire autorise la suppression. Cela évite une fermeture immédiate avant qu'une application conservée n'envoie son message d'accueil lors du démarrage du backend.

Netron annule également un message d'accueil non envoyé lorsque la connexion se ferme et observe le résultat de l'écriture. Une fermeture attendue avant la poignée de main est un événement de débogage ; un échec d'écriture sur une connexion ouverte est une erreur comportant `connectionId`, le transport et `phase: handshake`. Ne supprimez pas toutes les erreurs d'écriture de transport : un appel RPC applicatif en échec nécessite sa propre évaluation de livraison.

## Opération interrompue {#interrupted-operation}

Vérifiez l'erreur de la commande d'origine et le répertoire d'exécution privé avant d'agir. N'affichez ni ne publiez jamais le contenu d'un point de reprise : il inclut la configuration résolue et les variables d'environnement.

| État | Action |
| --- | --- |
| Besoin d'un état en lecture seule alors que le RPC public est indisponible | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` signale la phase, `previousAdoptionChecked` et `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` ou `unconfirmed`) sans modifier l'état |
| Préparé, le backend d'origine ne s'est pas retiré | `omnitron backend abort /absolute/private/handoff-ID.json` le reprend |
| Backend retiré ou candidat en échec ; aucun backend n'est actif | `omnitron backend recover /absolute/private/handoff-ID.json` restaure l'artefact précédent avec une nouvelle époque |
| Le successeur est prêt, mais la publication de sélection a été interrompue | `backend recover` valide son artefact, son propriétaire, son époque et son inventaire, puis acquitte ce processus existant |
| Blocage `prepared` utilisateur macOS géré après que la source restaurée a publié `ready` et s'est terminée | `omnitron --json backend recover --certified-source --check`, puis `--review <sha256>` pour archiver le blocage non confirmé et autoriser la poursuite sur la même version |
| Le marqueur backend appartient à un processus actif sans rapport ou au backend actif d'origine | La récupération refuse la reprise ; inspectez-le ou abandonnez une préparation qui ne s'est pas retirée |
| Propriétaire terminé, inventaire modifié ou point de reprise périmé | La récupération automatique est refusée ; réconciliez l'état applicatif réel avant de planifier une maintenance |
| La validation du journal est incertaine | La récupération lit l'autorisation durable avant de préparer une autre époque |

Les points de reprise de récupération décrivent un remplacement particulier, et non une sauvegarde continuellement mise à jour de l'état du projet. Ils ne doivent pas être rejoués après des modifications de configuration ou d'application sans rapport.

Pour les installations utilisateur macOS gérées où le backend précédent s'est terminé alors que le propriétaire est resté en état `prepared`, la récupération sur source préparée requiert un gardien de remplacement annonçant `preparedSourceRecoveryProtocol: 1`. Le remplacement du gardien vérifie à la fois le PID terminé et la supervision launchd déchargée entre `bootout` et `bootstrap`, et enregistre `started` avant `bootstrap` afin que la reprise d'une étape interrompue n'émette jamais d'appels `bootout` ou `bootstrap` en double. Sous un blocage durable, le gardien annule uniquement le ticket non validé d'origine exact et demande un unique ticket de remplacement avec son `controllerId` persisté plutôt que de réessayer un acquittement perdu.

Lors de la vérification de l'infrastructure récupérée sur un passage de relais `preparedSource`, une sonde de santé Docker figée en délai expiré (`exitCode: -1`) ne peut être remplacée par une sonde ultérieure réussie (`exitCode: 0`) que pour un ID de conteneur, un `startedAt`, un état actif/sain identiques et des horodatages strictement croissants. `omnitron backend installation --recovery` sépare les vérifications d'environnement des vérifications d'écriture et signale les catégories `stateMismatch` exactes (`readiness`, `probe-identity`, `probe-time`, `state` ou `missing`). Pendant la poursuite `--certified-source`, la rotation du pool de workers n'est autorisée que lorsque l'appartenance applicative, les générations, les surveillances et le nombre de workers correspondent et que l'adoption de l'infrastructure native est revérifiée.

## Diagnostics et accès {#diagnostics-and-access}

`omnitron status --json` inclut `execution` ; `omnitron backend status --json` signale le PID/l'identité du propriétaire, l'époque du contrôleur, la phase, l'âge de l'observation et les bloqueurs. Une connexion propriétaire manquante rend l'état de l'application inconnu. Le backend ne déduit pas que les applications se sont arrêtées à partir d'une défaillance du canal de contrôle. `execution.connection` indique `connected`, `unavailable` ou `owner-changed`, l'horodatage de la dernière observation réussie et une erreur concrète. Une observation datant de plus de cinq secondes est indisponible avant même qu'une requête en échec ne retourne. `omnitron backend status` utilise le point de terminaison indépendant d'état de contrôle si l'inventaire des applications ne peut pas être lu. Paramètres de Console → Général affiche les mêmes informations de connexion ainsi que le PID du gardien de supervision indépendante ; sa barre d'état marque les compteurs d'applications conservés comme obsolètes et vérifie l'accessibilité du backend indépendamment.

Lorsque le propriétaire et le backend contiennent tous deux `df0cf685`, les interrogations d'état de routine et les vérifications de passage de relais échangent les identités de processus, l'état de santé et les curseurs d'événements. Une requête portant sur la sortie récente d'une application lit sa fin à la demande. Lors d'une mise à niveau progressive, un pair plus ancien continue d'utiliser l'inventaire complet. La commande habituelle `omnitron logs` continue de lire les enregistrements capturés, y compris l'historique conservé.

Le tampon d'observation en direct borné du propriétaire conserve 10 000 événements. Il ne constitue pas l'archive durable des journaux. Les paires propriétaire/backend mises à jour capturent les enregistrements applicatifs complets dans un journal SQLite privé, puis confirment les ID exacts et le contenu uniquement après validation en base de données et projection sur fichier. `capture: legacy-owner` identifie l'ancien chemin volatil, dont les messages de journal en direct peuvent être tronqués à 4 096 caractères ; une mise à jour du backend seul ne peut pas le réparer. Les observations en direct non acquittées peuvent être rejouées après remplacement, et le débordement du tampon reste un diagnostic visible. Utilisez [état d'ingestion](./observability.md#interpreting-diagnostics) et les reçus de réplication pour évaluer la livraison durable indépendamment du tampon en direct.

Les rôles humains lecteur, opérateur et administrateur, ainsi que l'identité explicite d'observateur du maillage, peuvent lire l'état du backend. L'activation d'artefact requiert le socket Unix administrateur local. Les administrateurs HTTP ne peuvent pas obtenir cette adresse de contrôle privée. Netron applique la politique de méthode pour l'identité de l'appelant. La CLI locale utilise l'identité d'administrateur autorisée par le système d'exploitation sur le socket Unix. Console utilise le compte connecté sur HTTP et WebSocket. Les chemins d'artefacts exécutables ne sont acceptés que via l'interface d'administration locale.

La topologie applicative locale reste dans le propriétaire. Les transports publics du backend se reconnectent lors d'une mise à jour. Les consommateurs externes directs des services applicatifs exposés sur l'ancien transport Netron du démon ne sont pas automatiquement redirigés vers le propriétaire ; validez ces intégrations avant d'activer l'exécution résidente.

`OMNITRON_HOME=/absolute/instance` sélectionne un répertoire d'état de démon isolé pour les tests ou pour une instance configurée séparément. Les conteneurs Console portent un nom spécifique à l'instance et une étiquette de propriété ; l'instance par défaut conserve `omnitron-nginx`. Un conteneur hérité doit prouver sa propriété via son montage de configuration avant de pouvoir être remplacé ou arrêté. L'arrêt d'une instance sans Console activée ne supprime jamais un conteneur Console. Les chemins applicatifs et l'infrastructure de pile ne sont pas remappés ; des écouteurs distincts et une configuration d'infrastructure distincte restent nécessaires. Ne modifiez pas le `HOME` du shell pour isoler un démon.

## Mettre à niveau une flotte de backends gérés {#upgrade-a-fleet-of-managed-backends}

Un contrôleur autonome peut distribuer et activer un backend Omnitron sur jusqu'à 128 serveurs Linux distants enregistrés dotés d'une supervision systemd indépendante. Toutes les cibles doivent disposer d'une clé d'hôte SSH épinglée, d'un propriétaire d'exécution sain et d'un gardien annonçant `kernelHandoff@1`. Le contrôleur met à jour les serveurs dans l'ordre demandé et vérifie chaque transfert avant de contacter le serveur suivant pour l'activation. Les processus applicatifs restent attachés à leur propriétaire existant.

La planification de flotte exécute la commande ordinaire `backend upgrade --check` du candidat sur chaque nœud. La CLI, la Console et une mise à niveau locale utilisent donc les mêmes contrats de propriétaire, le même périmètre de base de données attesté et les mêmes règles de compatibilité de migration. Un worker autonome vérifie son registre SQLite ; un contrôleur ou un worker enrôlé vérifie également le registre PostgreSQL. Des métadonnées de somme de contrôle compatibles nécessitent un gardien capable de les vérifier. Les modifications réelles de schéma nécessitent toujours la transition de base de données distincte ; la flotte n'applique pas les migrations et ne contourne pas un refus du gardien. Le superviseur revalide les identités du candidat et de l'instance active lors de l'application du plan examiné.

Pour un gardien plus ancien, qualifiez sa transition sur Linux natif avant la fenêtre de maintenance. Exécutez la fixture du dépôt sur un hôte natif isolé ou utilisez le workflow **Qualify a managed backend handoff** avec les commits complets de la version en service et de la version candidate ainsi que la version exacte de Node cible. La publication sur GitHub et npm n'est pas requise pour une qualification à partir de sources locales vérifiées. Le résultat doit identifier les artefacts exacts et les rôles d'exécution testés ; un test uniquement en conteneur ne qualifie pas la supervision native des services. Le test démarre une application, remplace le gardien, vérifie l'identité du propriétaire et exerce une mise à jour et un retour arrière du backend tout en contrôlant les requêtes et les journaux de l'application.
Le scénario natif complet met d'abord à niveau le gardien, puis vérifie le remplacement et le retour arrière du backend sous ce gardien, la reprise après incident et le retour arrière du gardien avec un coordinateur interrompu. Le scénario distinct `--backend-only` conserve délibérément le gardien d'origine et ne qualifie que cette opération plus restreinte.

La même fixture native qualifie également un remplacement du propriétaire d'exécution avec `--owner-roundtrip`. Elle vérifie que l'empreinte examinée contient exactement son application compteur privée et aucun conteneur détenu, puis utilise l'arrêt de pile ordinaire lié au condensat. La même opération fonctionne avec l'ancien backend conservé et le candidat ; cette fixture ne qualifie pas l'extension distincte de rétention d'infrastructure. Elle confirme l'arrêt propre de l'ancien propriétaire, sélectionne le candidat via la CLI publique et redémarre des services OS de test uniques. La pile doit rester arrêtée jusqu'à un démarrage explicite. La fixture répète la séquence pour le retour arrière, compare à l'identique le journal de migration existant et vérifie que chaque processus de test enregistré s'est terminé. Le journal du producteur est comparé aux lignes de journaux SQLite durables lors des deux changements de propriétaire : les horodatages et le texte multiligne doivent correspondre, sans perte ni doublon. Chaque service privé Linux propriétaire/gardien est limité à 2 GiB de mémoire, un CPU et 128 tâches, y compris ses descendants.
Ce scénario nécessite une pause de l'application dans une installation réelle ; un transfert de backend réussi ne qualifie pas le remplacement du propriétaire.

Le propriétaire d'exécution, le gardien et le backend en service peuvent utiliser trois environnements d'exécution différents. Observez chaque rôle indépendamment et qualifiez la combinaison exacte avec `--initial-guardian` et `--initial-backend` ; les deux utilisent par défaut l'artefact du propriétaire s'ils sont omis. Le retour arrière restaure chaque rôle d'origine. Par exemple, depuis la racine du dépôt :

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Pour tester une pile de développement et une version d'application épinglée à travers le même remplacement de propriétaire, ajoutez `--application-sdk <installed-package>` et `--application-sdk-commit <full-sha>` à la commande. Prenez le SHA de la version d'application examinée. Avant de créer les services, la fixture vérifie le nom du paquet installé, l'estampille de build propre et le commit. Le résultat enregistre le commit du framework applicatif aux côtés du commit et du hachage d'artefact du propriétaire d'exécution. Cela prend en charge un SDK applicatif publié indépendamment du contrôleur.

Utilisez des artefacts jetables scellés, compilés pour l'hôte et sa version exacte de Node. La fixture utilise des données applicatives privées et des tâches launchd/systemd uniques. Linux requiert l'autorisation de créer ses services système isolés. La qualification native GitHub inclut le remplacement et le retour arrière du propriétaire avec les versions précédente et candidate sélectionnées ; un propriétaire en service versionné séparément nécessite toujours la vérification de sa combinaison exacte de rôles avant l'activation.

Pour un projet nécessitant un contrôleur MASTER, utilisez la même fixture avec `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Il s'agit d'un mode distinct de `--owner-roundtrip` et `--backend-only`. Le fichier JSON doit appartenir à l'utilisateur, être un fichier ordinaire en mode 0600 et contenir des valeurs explicites `port` et `httpPort`. Préparez une base de données PostgreSQL de bouclage distincte et transmettez son URL via `OMNITRON_DATABASE_URL`. Le scénario exporte `managedMasterScenario(context)`, utilise `context.createClient()` pour les services publics, enregistre ses PID enfants avec `context.track(...)`, et ne renvoie `{ success: true }` qu'après réussite de ses assertions. La fixture commune gère le cycle de vie natif propriétaire/gardien ainsi que le nettoyage ; le scénario ne doit pas lancer un autre démon anonyme ni dupliquer les migrations. Les fixtures externes de bases de données ou de magasins restent sous la responsabilité de l'appelant. Une variable Unix `DOCKER_HOST` explicite est transmise à l'environnement d'exécution natif avec les sélecteurs concurrents de contexte/TLS Docker effacés.

Les fichiers d'unité OS de la fixture sont créés de manière exclusive et suivis par identité, contenu et permissions. Un plan de gardien vérifié n'autorise que son remplacement exact ; le nettoyage refuse tout fichier substitué. Cela protège les services non liés même lorsque la configuration ou la transition est interrompue. Ce sont des outils de qualification isolés, et non une voie alternative d'activation en production.

Une sonde de disponibilité en échec enregistre sa phase de transition, les résultats et durées distincts HTTP et owner-RPC, les identités de processus renvoyées et le délai de la boucle d'événements de l'observateur. Inspectez `availability-probe-failed` dans la sortie d'exécution et `probe-failures.jsonl` dans le répertoire de fixture conservé. L'application signale également les écritures lentes des preuves de journaux attendues par la fixture. `availability-final` et le fichier conservé `availability-summary.json` conservent les décomptes de sondes même lorsqu'une phase ultérieure échoue. Le coordinateur interrompu conserve son stdout, son stderr et son erreur terminale dans `coordinator-result.json` ; son budget de point de contrôle de 180 secondes inclut la vérification complète des artefacts. L'échec d'un processus enfant est signalé immédiatement plutôt que réessayé comme une vérification de disponibilité. Les délais limites des sondes HTTP et RPC restent inchangés. Un échec de disponibilité rejette toujours la qualification même lorsque les transitions de cycle de vie réussissent ; la rétention complète des journaux fait l'objet d'une vérification distincte.
Utilisez la [procédure de transition du gardien](#updating-the-guardian) pour l'installation unique. Le transfert de flotte ne commence qu'une fois que le gardien prend en charge le protocole. Le premier environnement d'exécution de gestion doit être installé via un chemin natif qualifié séparément, plutôt que de demander à un gardien plus ancien d'effectuer un transfert de flotte non pris en charge.

### Publier le lot sur le contrôleur {#publish-the-batch-to-the-controller}

Compilez et qualifiez le même commit Git propre pour chaque architecture Linux distincte et chaque version exacte de Node présente dans le parc. Importez les répertoires scellés sous le compte démon du contrôleur. Un pipeline de publication peut effectuer cette étape une fois par variante. Plusieurs serveurs peuvent réutiliser une même compilation.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Le catalogue privé enregistre le commit source, la plateforme cible et la version de Node, le SHA-256 du runtime, le SHA-256 de l'archive compressée et le nombre d'octets. Une importation répétée de la même compilation est sans danger. Un runtime différent pour le même commit et la même cible exige de résoudre l'écart de compilation. L'éditeur peut admettre des architectures étrangères sans exécuter le binaire Node contenu. Seul l'éditeur local peut fournir des chemins du système de fichiers.

Le nœud récepteur valide les entrées de l'archive avant l'extraction et restaure les permissions de chaque fichier ordinaire validé avant de vérifier le condensat du runtime scellé. Les bits d'exécution restent identiques même lorsque le service utilise `umask 077` ; le récepteur ne modifie pas le masque à l'échelle du processus. Les bits de mode spéciaux, les entrées accessibles en écriture au groupe ou aux autres utilisateurs, les liens pointant hors de la structure d'archive validée et les changements de propriétaire sont refusés. La distribution ne modifie pas le runtime sélectionné et ne démarre pas de backend.

### Distribuer, examiner et activer {#distribute-review-and-activate}

Pour un déploiement canari suivi de la production, remplacez par le commit réel de 40 caractères et les noms de nœuds enregistrés. Sans argument de nœud, le contrôleur sélectionne tous les nœuds distants enregistrés par ordre alphabétique de nom. Le contrôleur local dispose de sa propre procédure de passation.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Pour un lot qualifié dans une fenêtre planifiée, la distribution, la qualification et l'activation peuvent être demandées en une seule commande.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Avec `--stage`, le contrôleur associe chaque runtime actif à une variante exacte du catalogue, le transfère via la connexion SSH enrôlée et demande à l'installation réceptrice de le vérifier et de le stocker. La mise en attente préserve la sélection active. Omettez `--stage` pour inspecter les compilations déjà installées via `omnitron backend install <runtime>`. Une seule cible bloquée empêche l'activation de l'ensemble du plan. Un plan réussi enregistre l'artefact exact de retour arrière, le candidat, la révision de sélection actuelle (`preflightSelectionRevision`, affichée par `fleet rollout status` et dans la section **Détails du propriétaire et du retour arrière** de la Console), le PID du backend, le propriétaire et l'inventaire des applications. Il lie également le condensat de configuration effectif ainsi que les identifiants et révisions exacts des opérations de sauvegarde. La CLI et la Console affichent ces autorisations d'annulation avant l'application ; les archives de sauvegarde terminées sont conservées. Si une transition système Linux de schéma 5 non tentée a été effectuée indépendamment par une installation directe, réconciliez-la avec `fleet rollout system-transition observe-external <inboxId> --review <sha256>` et retirez une entrée de journal obsolète `pending: 'prepare'` avec `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Dans la Console, ouvrez **Nœuds → Mises à jour gérées du backend → Planifier une mise à jour**. Choisissez un commit du catalogue et sélectionnez les serveurs dans l'ordre canari, ou choisissez explicitement **Tous les nœuds distants enregistrés**. Une sélection vide n'autorise pas l'ensemble du parc. Activez **Mettre en attente depuis le catalogue du contrôleur** si la distribution est nécessaire. Examinez les résultats par serveur et choisissez **Appliquer le plan examiné**. Le paramètre `?rollout=<plan-id>` de l'URL Nœuds et `fleet rollout status <plan-id>` désignent la même opération persistée. La CLI et la Console affichent l'état global du lot et le résultat de chaque cible. Si la préparation est bloquée, inspectez la cible concernée dans la Console ou son champ `data.targets[].reason` dans `omnitron --json fleet rollout status <plan-id>`. Le motif décrit la vérification qui a échoué. Par exemple, si le gardien signale une opération en cours, inspectez cette opération avant de préparer un nouveau plan. Le reçu d'origine reste accessible sous son identifiant.

Le panneau avancé des lots de sources de l'espace de travail signale une opération héritée distincte. Après chaque passation réussie, le contrôleur vérifie la disponibilité de l'application et l'identité du propriétaire, puis passe au serveur suivant. Si votre procédure d'acceptation exige également l'avancement d'un marqueur de réplication, la réussite d'une transaction publique ou l'inspection du résultat par un opérateur, utilisez un plan dédié pour le canari. Terminez cette vérification avant de soumettre un second plan pour les serveurs restants. Les sessions d'administration peuvent préparer, démarrer et réconcilier un déploiement. L'accès en lecture permet aux opérateurs et aux observateurs de suivre la progression. Chaque opération sur un serveur revérifie l'autorité de l'administrateur initiateur.

Une rotation saine du pool peut modifier un PID ou un condensat d'inventaire après la qualification. Si la distribution n'a pas commencé, créez un nouveau plan et examinez ses nouvelles identités. Conservez le reçu d'origine pour audit. Un refus pour obsolescence ne prouve ni qu'une activation a eu lieu ni qu'un retour arrière s'est exécuté. Après le lancement, inspectez l'identifiant d'origine. Suivez toute opération encore en cours et réconciliez tout résultat incertain avant de créer un autre plan.

La reprise automatique suit l'autorisation prouvée du contrôleur du successeur et préserve la configuration examinée. Sa liste d'annulation est vide : le retour arrière ne peut pas annuler des sauvegardes démarrées après l'examen initial. Une nouvelle tentative active doit se terminer avant que le retour arrière puisse drainer. Les plans historiques sans admission de sauvegarde examinée restent lisibles, mais ne peuvent pas être activés ; préparez un nouveau plan pour le protocole actuel.

### Revenir en arrière sur un nœud accepté {#reverse-an-accepted-node}

Revenez en arrière sur une cible saine acceptée avec succès à l'aide d'un nouvel identifiant de plan. Nommez exactement un nœud et utilisez son commit source complet précédent. Son runtime conservé est déjà installé, omettez donc `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspectez le JSON avant d'appliquer. Confirmez exactement une cible prête ainsi qu'une identité de propriétaire et un PID inchangés. Son champ `previous` doit correspondre au runtime accepté. Son champ `candidate` doit correspondre au SHA-256 complet enregistré pour ce nœud dans le reçu du déploiement initial. Le format JSON expose les condensats complets.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Si la disponibilité s'est dégradée, arrêtez les mises à jour suivantes et inspectez la sélection, le propriétaire et l'inventaire. Réconciliez d'abord un reçu incertain. La réconciliation observe le résultat sans l'inverser. Un plan de retour arrière refusé exige une procédure de reprise cloisonnée examinée séparément.

### Suivre un lot ou reprendre une passation interrompue {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La planification renvoie un identifiant pendant que la qualification se poursuit. Avec `--apply`, la CLI attend la fin de la qualification avant de soumettre l'identité examinée. Utilisez `--json` pour l'automatisation et `--request-id <uuid>` lorsqu'un appelant a besoin d'une planification idempotente. Le même identifiant lie le commit demandé, la sélection des nœuds et le choix de mise en attente. La fermeture d'un client après soumission laisse le travail accepté sur le contrôleur.

En cas d'échec d'activation, le contrôleur cesse de distribuer aux nœuds suivants et enregistre le résultat observé. Avant le lancement, un refus laisse l'instance en place intacte. Une cible `failed` peut décrire un runtime d'origine, un PID et une révision de sélection inchangés. Une cible `rolled-back` exige la preuve d'une activation suivie d'un retour au runtime précédent épinglé. Le simple fait de constater la présence de l'artefact précédent ne prouve pas un retour arrière.

Un candidat confirmé dont la disponibilité a échoué peut être rétrocédé lorsque le gardien vérifie toujours la propriété. Les nœuds précédemment réussis conservent leurs versions acceptées. Un lot peut donc être `failed` alors qu'une cible antérieure est `succeeded` et que les cibles suivantes n'ont jamais été lancées. La CLI et la Console conservent ces résultats par cible, y compris le résultat faisant autorité de la réconciliation lorsqu'une lecture de suivi est indisponible.

Un reçu `uncertain` post-lancement bloque tout nouveau déploiement jusqu'à ce que la réconciliation vérifie les preuves en direct. La réconciliation observe le nœud sans rejouer la passation ni réparer une application défaillante. Si l'identité ne peut être prouvée, l'opération reste incertaine. Après examen d'un résultat terminal, créez un nouveau plan pour les nœuds restants.

Les clusters multi-contrôleurs à élection exigent un cloisonnement côté récepteur entre les leaders ; ce workflow refuse le lancement dans cette configuration. La mise à niveau du propriétaire d'exécution, le changement de version de Node ou l'application de modifications de schéma exigent chacun une transition qualifiée séparément. Le conteneur Console local suit la procédure de publication de son contrôleur.

### Préservation du fichier d'unité de service {#service-unit-file-preservation}

La reprise systemd préserve le propriétaire et les bits de permission du fichier de service examiné, y compris sous un umask de processus restrictif. Elle écrit un fichier ordinaire temporaire exclusif, vide les tampons sur disque, revérifie l'identité et le contenu d'origine, puis remplace atomiquement le fichier et synchronise son répertoire. Un lien symbolique sur l'un ou l'autre chemin ou une modification concurrente entraîne le refus du remplacement plutôt que le suivi du lien.
