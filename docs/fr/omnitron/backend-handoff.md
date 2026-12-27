---
id: "fr/omnitron/backend-handoff"
slug: "/fr/docs/omnitron/backend-handoff"
title: "Remplacement du backend"
description: "Remplacer un plan de contrôle pendant qu'un propriétaire résident conserve les processus applicatifs."
locale: "fr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "729a057e8c859993"
---

# Remplacement du backend {#backend-replacement}

L'exécution résidente sépare le backend du processus propriétaire des applications. `omnitron backend upgrade` remplace le backend pendant que le propriétaire résident conserve les PID des applications, les pools, les routes de topologie locale, les observateurs et la capture des journaux sur disque. Les requêtes CLI et Console se mettent en pause pendant le remplacement et se reconnectent ensuite ; il ne s'agit pas d'une disponibilité ininterrompue du plan de contrôle.

L'exécution résidente est activable sur option sur POSIX. Elle prend en charge un fonctionnement non géré ainsi que des services système distincts pour le propriétaire d'exécution et le gardien du backend. Une architecture héritée à service unique est refusée : le détachement d'un processus enfant n'établit pas une propriété de service indépendante. Le remplacement du propriétaire ou de son runtime Node nécessite toujours une fenêtre de maintenance applicative.

Pour une présentation visuelle de la terminologie liée au propriétaire, au gardien, à la topologie des nœuds et à la Console, commencez par [le guide d'architecture](./architecture.md).

## Choisir le mécanisme de mise à jour {#choose-the-update-mechanism}

| Objectif | Point d'entrée | Périmètre |
| --- | --- | --- |
| Mettre à jour la supervision locale, la Console et les stacks enregistrées | `runtime update prepare` / `apply` | Examine le plan local complet et peut redémarrer les applications répertoriées ; voir [mises à jour du runtime local](./cli.md#local-runtime-updates). |
| Remplacer le backend résident local | `backend upgrade <sealed-dist>` via son superviseur local | Conserve le propriétaire et les processus applicatifs. La flotte ne peut pas mettre à jour son contrôleur initiateur. |
| Remplacer des backends gérés distants | `fleet rollout` ou Console **Nodes → Managed backend updates** | Utilise des builds scellés et un reçu unique, partagé et durable entre la CLI et la Console. |
| Amorcer un gardien indépendant plus ancien | `backend guardian prepare` natif et `apply` examiné | Une fenêtre distincte et qualifiée avant d'utiliser `kernelHandoff@1`. Conserve le backend et le propriétaire sélectionnés. |
| Remplacer le bundle d'espace de travail d'un hôte couplé | `fleet upgrade` ou Console **Advanced · workspace source bundle upgrades** | Utilise l'ancien contrat hôte/application et peut redémarrer des applications. Les hôtes supervisés indépendamment nécessitent le chemin de backend géré. |

La première transition d'un démon couplé vers un propriétaire indépendant nécessite toujours une fenêtre de maintenance applicative. Ni un plan de flotte ni une mise à jour du gardien ne transfère la propriété des applications à un nouveau processus propriétaire.

Pour une mise à jour du runtime local, l'état de santé de chaque application enregistré par `prepare` reste le seuil d'acceptation tout au long de `apply` et jusqu'à l'acceptation finale. Si une nouvelle vérification relève un état de santé dégradé, la mise à jour est refusée avant l'admission ou toute modification de processus, tout en laissant le plan examiné intact. Une amélioration de l'état de santé ne modifie pas à elle seule le condensé d'examen. Les vérifications de génération, de configuration, de rôle d'exécution et d'infrastructure continuent de s'appliquer ; une rotation de worker peut toujours invalider la génération ou l'inventaire examiné.

L'acceptation finale couvre tous les rôles, la disponibilité des applications, la surveillance des sources, les lancements conservés, la Console et l'infrastructure native dans le cadre d'un délai d'observation unique. Une indisponibilité transitoire au démarrage se distingue d'un conflit de propriété et d'un résultat inconnu. Une observation expirée ou perdue préserve le reçu non confirmé ; utilisez `runtime update reconcile <digest>` pour accepter un candidat actif entièrement observé sans nouveau redémarrage. Consultez [mises à jour du runtime local](./cli.md#local-runtime-updates) pour connaître la décision de reprise et les commandes associées.

L'installation du service natif se termine avant que le RPC du backend ne soit prêt. Pendant l'observation du démarrage examinée, la sortie JSON de `status` signale `DAEMON_UNAVAILABLE` ainsi qu'un état d'absence structuré (`stopped`, `stale`, `silent` ou `unknown`). Les trois premiers restent en attente dans la limite du délai partagé ; les échecs de transport inconnus et les identités conflictuelles interrompent l'acceptation. L'absence de RPC n'est jamais considérée comme un succès ni comme une autorisation de démarrer un autre propriétaire.

Sur la branche `main` actuelle, le démarrage à froid prend en charge la création de la Console via le même service de cycle de vie que les commandes CLI explicites. Le plan examiné sélectionne la Console cible pour une mise à jour et exactement la Console précédente pour une restauration, y compris lorsque le backend de récupération temporaire possède une autre version. Une Console précédemment désactivée reste désactivée. La mise à jour du runtime observe ce résultat au lieu de lancer un `webapp start` concurrent. Les transferts à chaud du backend conservent la Console active. Lorsque la récupération nécessite des ressources Console d'une autre version, le lanceur à froid doit annoncer `coldConsoleProtocol: 1`. La récupération vérifie cette capacité ainsi que l'artefact Console conservé avant d'arrêter le candidat ; un lanceur plus ancien non pris en charge laisse le reçu et les processus disponibles pour inspection.

La récupération doit également fonctionner lorsque le backend n'est jamais devenu prêt. `xec update local-stage` compile et installe une CLI de réparation scellée sans la sélectionner ni exiger de backend actif. Cette CLI peut récupérer un reçu exact plus ancien sans activer son propre runtime. Sur macOS, un chemin de récupération ciblé vérifie de manière indépendante un propriétaire candidat vide, inactif et non réclamé, son gardien, l'artefact sélectionné et les preuves de processus natifs. Il enregistre ce propriétaire sortant avant d'arrêter ses services, puis utilise la restauration du plan d'origine. Un backend vivant, une application, un worker, une opération en attente ou une identité de processus inconnue refuse ce chemin. Le reçu n'est jamais modifié manuellement, et les vérifications normales de récupération d'un backend actif restent en place.

L'admission des sauvegardes lors d'une mise à jour locale suit le reçu natif durable tout au long du remplacement et de la restauration du backend. Les planifications reprennent une fois qu'un reçu terminal est persisté, sans notification de libération distincte. Les opérations de sauvegarde à l'état inconnu conservent leurs réservations de ressources ; une mise à jour du runtime terminée ne les résout pas.

Vérifiez que l'outil de mise à jour exécuté implémente ce contrat et inspectez les rôles d'exécution observés de manière indépendante ; la simple préparation ou installation d'un artefact ne l'active pas.

## Compatibilité du propriétaire {#owner-compatibility}

Une enveloppe RPC compatible n'implique pas un comportement de cycle de vie compatible. Un backend scellé déclare les contrats de propriétaire dont il a besoin ; le propriétaire annonce les contrats qu'il implémente. Le contrat actuel `stackControl@1` inclut l'intention durable de stack, les barrières d'admission et l'arrêt confirmé des processus. L'admission d'arrêt et de lancement de stack couvre le même préfixe complet de stack, y compris les applications conservées portant d'anciens noms imbriqués. La surveillance et la récupération ne peuvent pas redémarrer une telle application tant que sa stack parente est verrouillée par une barrière.

Le contrat de propriétaire optionnel `executionScopes@1` réutilise ce mécanisme durable pour `{ project, stack, application? }`. Les opérations Netron privées `inspectExecution`, `stopExecution` et `enableExecution` lient l'arrêt d'une application à sa génération de lancement et à la révision de sa stack parente. Une barrière enfant survit au redémarrage du propriétaire ; l'activation du parent ne peut pas l'effacer. La reprise de l'enfant nécessite sa révision d'intention observée. La récupération des stacks installées refuse un enfant verrouillé séparément avant de lancer le moindre processus. Les propriétaires plus anciens sont refusés avant toute modification de RPC ou d'état de récupération.

Ce contrat est une primitive du propriétaire. L'opération publique nommée `stop` contrôle toujours l'exécution courante sans enregistrer cette barrière enfant durable ; elle ne doit pas être utilisée pour promettre une exclusion après une récupération au démarrage. Il n'existe pas non plus de sélecteur dans la Console ou la CLI pour basculer une application donnée entre son arbre de travail et une release. Son activation nécessite une transition de propriétaire, indépendamment d'une mise à jour du backend. Avant de rétrograder le propriétaire, réconciliez explicitement les barrières enfants : un propriétaire hérité ne les comprend pas.

Le contrat optionnel `stoppedStackReconciliation@1` permet à un démarrage explicite de stack locale de réconcilier le graphe complet d'applications d'une stack arrêtée, que sa source soit une release sélectionnée ou la configuration de développement enregistrée. Le propriétaire valide la révision parente courante, chaque génération conservée et l'absence de descripteurs de processus actifs. Il révoque les surveillances de sources obsolètes et ne retire que les enregistrements absents du graphe sélectionné. Les journaux, les archives de release, l'infrastructure et les autres stacks restent intacts. L'arrêt et la réconciliation partagent une frontière d'exécution en cours unique ; un démarrage parallèle ne peut pas rouvrir la stack.

Le contrôleur valide sa sélection de release SQLite existante derrière la barrière d'arrêt durable. Une écriture échouée, une réponse perdue ou une défaillance d'observateur laisse la stack verrouillée pour inspection et nouvelle tentative explicite ou restauration. Le démarrage ou la reprise automatique ne retire jamais les enregistrements conservés. Ce contrat est optionnel pour le transfert de backend ; les propriétaires plus anciens continuent de prendre en charge une composition de stack inchangée et refusent une modification du graphe avant que le contrôleur ne change la sélection. La mise à jour du propriétaire lui-même nécessite toujours une fenêtre de maintenance applicative. Voir [modifier les applications d'une stack locale](./releases.md#changing-a-local-stacks-applications).

Exécutez la **CLI du candidat** avec `backend upgrade <sealed-dist> --check` avant de planifier l'activation. Cela valide l'identité et les contrats du propriétaire de l'instance sélectionnée avant de déléguer à un gardien ou de drainer le backend. La vérification s'exécute à nouveau avant la préparation d'un transfert, et le candidat vérifie son propriétaire de manière indépendante avant de prendre le contrôle. Un propriétaire plus ancien sans déclaration de capacité ne peut pas satisfaire une nouvelle exigence. Une discordance de version est également refusée ; un numéro de version supérieur n'est pas supposé rétrocompatible.

`backend status --json` expose `execution.ownerCapabilities`. Un champ absent signifie que le backend ne signale pas ces contrats ; un objet vide signifie que son propriétaire n'en a annoncé aucun. `handoffSupported: true` décrit le mécanisme de transfert, et non la compatibilité avec chaque futur backend. Si un contrat requis est absent, maintenez le backend actuel en cours d'exécution et préparez une transition contrôlée du propriétaire avec inventaire des applications, budgets de disponibilité et retour en arrière. Ne contournez jamais le refus en remplaçant les fichiers actifs ou en modifiant une capacité annoncée.

Le contrôle préliminaire du candidat dispose d'un délai limite de 30 secondes. Les échecs conservent un code structuré `BACKEND_PREFLIGHT_*` accompagné du hachage du runtime, du PID enfant, du temps écoulé, de la dernière phase de chargement signalée, du code de sortie et d'une sortie stderr bornée. La sortie JSON de la CLI conserve les mêmes détails d'erreur transmis sur Netron. Un message de progression du chargement est purement diagnostique : l'admission exige toujours une réponse de protocole réussie. Une expiration avec la phase `not-reported` signifie qu'aucune progression valide n'a été reçue ; cela n'établit pas une cause particulière et ne justifie pas l'activation du candidat.

Une mise à jour à chaud nécessite `backendHandoffReviewProtocol: 1` sur le backend actif et son gardien. `--check --json` renvoie une admission en lecture seule contenant l'identité du contrôleur, le condensé de la configuration effective et les tentatives de sauvegarde exactes. Elle peut inspecter une sauvegarde détenue connue pendant que la récupération est `pending` ; elle ne publie pas de certificat de disponibilité, n'annule pas le travail en cours et n'autorise pas la mise hors service. Les résultats inconnus, les restaurations et les opérations étrangères continuent de bloquer l'examen.

Une commande `backend upgrade` autonome est une opération immédiate : elle obtient une nouvelle admission lors de cet appel. Un `--check` séparé constitue une inspection, et non une approbation enregistrée. Les plans de flotte et de local-sync conservent leur admission examinée d'un appel à l'autre.

L'application de l'admission utilise les vérifications de révision compare-and-set du journal des opérations de sauvegarde. Une tentative examinée et terminée est observée sans réexécution. Une nouvelle tentative ou une révision active modifiée nécessite un nouveau plan. Après le drainage, le contrôleur fige son point de contrôle et compare le registre, les définitions effectives, les déclarations d'infrastructure résolues et les identifiants natifs, l'environnement d'exécution, l'autorisation du propriétaire et l'inventaire des applications avec l'examen. Le candidat vérifie l'infrastructure native par rapport à ce point de contrôle exact figé avant la mise hors service. Un accusé de réception de préparation perdu n'est pas réessayé : inspectez le ticket d'origine et le point de contrôle avant de poursuivre.

## Première transition {#first-transition}

Exécutez `omnitron backend status --json` avant de planifier une mise à jour. `mode: coupled` signifie que le backend possède directement ses workers. Ces forks et threads actifs ne peuvent pas être transférés vers un autre parent sans modifier leur cycle de vie. **La première transition nécessite un redémarrage contrôlé des applications.** La commande de mise à niveau refuse un démon hérité avant de drainer ou d'arrêter quoi que ce soit.

Pendant une fenêtre de maintenance approuvée, préservez la configuration actuelle, les enregistrements de projets, l'inventaire en cours d'exécution et la version précédente. Fusionnez les paramètres suivants dans la configuration existante du démon ; ne remplacez pas ses réglages d'authentification ou d'accès :

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Le répertoire doit appartenir à l'utilisateur du démon, avoir le mode `0700` et être suffisamment court pour les chemins de sockets Unix (la plus longue socket générée doit tenir dans 100 octets). Les points de contrôle et les sockets utilisent `0600`. La configuration doit être sérialisable ; les hooks exécutables doivent résider dans les modules d'amorçage de l'application.

Partez d'un artefact backend scellé et vérifiez l'état de santé, la disponibilité, les PID enfants, l'appartenance aux pools et l'intégrité du runtime enregistré des applications. Les workers d'amorçage d'application utilisent l'adaptateur Omnitron et l'instance Titan installés dans leur application, ce qui préserve l'identité d'injection de dépendances indépendamment de l'arbre de dépendances du backend. Un adaptateur incompatible ou manquant est refusé avec une erreur explicite.

## Construction et scellement {#build-and-seal}

Effectuez la construction et les tests dans un répertoire de travail ou de préparation séparé. Ne reconstruisez jamais de dépendances sous une application en production. L'arborescence source doit être propre et le backend doit contenir un fichier `BUILD.json` valide.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

L'outil de gel copie la fermeture de dépendances runtime installée et l'exécutable Node actuel dans une nouvelle arborescence appartenant au compte de l'instance, réécrit les liens de paquets à l'intérieur de l'artefact et enregistre les empreintes de fichiers dans `RUNTIME.json`. Il n'exécute aucun script d'installation, aucune mise à niveau de paquet et aucune opération réseau. Des arguments facultatifs `package=compiled-package-directory` sélectionnent explicitement des paquets de l'espace de travail compilés ; leurs versions doivent correspondre au graphe installé. Conservez l'artefact scellé actuel pour le retour en arrière. Si le paquet inclut Console, sa sortie complète doit être présente à l'emplacement `webapp/dist/index.html` ; un répertoire `webapp` partiel est rejeté. Les paquets sans interface graphique omettent ce répertoire. Incluez le frontend avant le scellement plutôt que de modifier un artefact installé.

Utilisez l'exécutable Node et la CLI de l'artefact lors du démarrage de cette version :

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Installation permanente et démarrage à froid {#permanent-installation-and-cold-start}

`backend upgrade` installe à la fois la version candidate et la version de retour en arrière dans le stockage permanent de l'instance avant de drainer le backend. Chaque répertoire est adressé par son empreinte SHA-256 complète sous `$OMNITRON_HOME/runtime/releases/`. La copie ne déplace ni ne réécrit jamais une version en cours d'exécution. L'exécutable Node copié, le backend et la fermeture de dépendances sont revalidés avant publication et exécution ; un répertoire existant au contenu différent est refusé.

Le sélecteur de démarrage est stocké de manière transactionnelle dans `runtime/state.db`, en utilisant le magasin d'état existant du démon avec la durabilité SQLite complète. Il enregistre la version actuelle, la version précédente, la révision du sélecteur ainsi qu'une version de lanceur épinglée séparément. Un bail d'installation exclusif empêche les mises à niveau ou sélections concurrentes ; le bail d'un installateur mort peut être récupéré. Le démarrage à froid partage ce bail jusqu'à l'initialisation du démon, ce qui élimine la situation de compétition entre la sélection de version et le fichier PID.

Après la première mise à niveau réussie, utilisez le point d'entrée stable :

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Pour un autre `OMNITRON_HOME`, le lanceur se trouve dans le répertoire `runtime/bin` de cette instance et conserve le chemin de l'instance. Il suit la version sélectionnée et utilise le Node propre à cette version. Les chemins de démarrage normaux en mode détaché et au premier plan respectent également le sélecteur. Un artefact sélectionné manquant, modifié ou incompatible provoque une erreur, jamais un repli implicite vers un dépôt source.

Le démarrage au premier plan libère le bail d'installation après l'initialisation tout en maintenant le processus du démon en cours d'exécution. Un lanceur qui transmet l'exécution au runtime sélectionné attend ce processus et préserve son code de sortie. La qualification native de la CLI couvre le démarrage détaché, le démarrage installé au premier plan et la transmission depuis un autre runtime, y compris l'arrêt RPC et un appel répété sur un démon déjà en cours d'exécution.

Pour préparer une installation pendant que le backend et le propriétaire d'exécution sont arrêtés :

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` se contente de copier et de vérifier. `select` refuse un backend ou un propriétaire en cours d'exécution, une activation inachevée ainsi qu'une transition de migration incompatible. Utilisez `upgrade` pour une installation résidente en cours d'exécution. La sélection d'une version ne rejoue pas un ancien point de contrôle de transfert : un démarrage à froid normal lit le registre des projets et la configuration actuels. Un propriétaire actif doté d'applications existantes nécessite toujours une récupération validée plutôt qu'une réconciliation au démarrage.

L'intention d'activation est rendue durable avant le retrait ; le sélecteur ne valide la transaction qu'après les vérifications de disponibilité publique et d'identité des applications. Si le coordinateur meurt ou si la publication échoue, l'activation inachevée bloque le démarrage à froid. `backend recover` peut vérifier et acquitter un successeur déjà prêt sans lancer de second contrôleur ; dans le cas contraire, il restaure la version de retour en arrière vérifiée après avoir prouvé que le backend est absent et que l'inventaire du propriétaire est inchangé. Les diagnostics administratifs et la récupération restent accessibles via le lanceur stable dans cet état. Après une activation réussie, la version de gestion éprouvée devient l'amorçage de récupération ; une version candidate en échec ne peut pas la remplacer. Un retour en arrière ultérieur vers une version antérieure conserve cette version de gestion capable.

`execution/active-backend.json` reste un reçu de diagnostic. La base de données d'installation fait office de sélecteur de démarrage. Il n'y a pas de suppression automatique des versions : conservez les versions sélectionnée, de retour en arrière et de lanceur, ainsi que tout artefact encore utilisé par un propriétaire ou une application. En particulier, l'installation d'un backend permanent ne déplace pas un propriétaire déjà en cours d'exécution hors de son artefact d'origine.

## Remplacer le backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valide à la fois les artefacts candidat et de retour en arrière sans drainer les requêtes. L'activation répète la validation avant le retrait. Les fichiers de migration de base de données modifiés sont refusés par défaut. Une extension compatible du schéma maître nécessite le plan exact et distinct décrit ci-dessous. Un remplacement inspecte également le journal de migration existant via l'exécuteur Kysera partagé d'Omnitron avant d'ouvrir l'accès public. Des migrations en attente, modifiées ou inconnues non approuvées empêchent l'état prêt ; cette vérification ne crée jamais d'historique et n'applique aucune migration. Les enregistrements hérités sans somme de contrôle restent explicitement non vérifiés par `omnitron migrate verify --daemon`. L'application séparée d'une migration ne contourne pas la vérification de compatibilité de l'artefact.

Le remplacement s'effectue selon ces étapes :

1. Rejeter les sessions SSH actives, les transferts de fichiers, les pipelines et les builds de version. Drainer les appels RPC admis, les opérations sur les propriétés, les tâches Netron et la réconciliation d'infrastructure jusqu'à l'envoi de leurs réponses.
2. Vérifier et installer les artefacts candidat et de retour en arrière ; valider l'identité et les spécifications natives des conteneurs. Capturer la propriété des projets, les délais de nouvelle tentative, la configuration de supervision et les identités des applications dans un point de contrôle privé.
3. Mettre en pause la collecte des métriques et l'évaluation des alertes. Terminer la collecte des échantillons enfants demandés et persister le lot accepté. Attendre la fin du traitement des alertes déjà en cours. Une fois ces étapes réussies, enregistrer le nouvel octroi du contrôleur avant d'autoriser sa première mutation. Le propriétaire vérifie l'époque sur les écritures et les acquittements.
4. Retirer uniquement les services du backend. Le propriétaire continue d'exécuter les applications et de capturer les journaux.
5. Démarrer la version candidate et adopter l'infrastructure existante. Ouvrir le RPC public et reprendre la collecte des métriques une fois la version candidate prête.
6. Vérifier la disponibilité publique, l'identité du propriétaire, l'époque, les PID des applications, les heures de démarrage et les compteurs de redémarrage. C'est seulement ensuite que le retrait s'achève.

**Si le transfert expire avant le retrait.** Le backend actif reprend la collecte.
Vérifiez `omnitron --json backend installation` pour détecter une activation inachevée et
`omnitron --json status` pour connaître les générations du propriétaire et des applications.
`omnitron --json metrics` affiche la dernière écriture validée, les échantillons en file d'attente et
le nombre d'éléments abandonnés dans ce processus.

Un backend actif compilé à partir de `0f4b697b` ou d'un commit descendant indique ce qu'il
attendait à l'échéance des 30 secondes. Par exemple, `child metric sampling` identifie une
collecte en attente, `metric storage flush` identifie la persistance, et
`writing the firing delivery receipt` identifie une écriture en base de données après l'envoi
d'une alerte. `pendingSamples` et `writing` indiquent l'état de la file de métriques à cet instant précis.
La persistance des métriques peut se terminer alors qu'une notification est encore en cours de livraison.
Les versions plus anciennes signalaient un délai d'attente de métriques unique pour toutes ces attentes.

Un pool peut remplacer un worker après le transfert selon sa politique normale de recyclage. Comparez d'abord l'inventaire capturé au moment du transfert. Pour un changement de PID ultérieur, associez l'identifiant du worker dans le journal du propriétaire à sa raison de recyclage (par exemple, `max_lifetime`) et à son code de sortie.

Une version candidate en échec est arrêtée et l'artefact précédent est démarré sous une nouvelle époque. Le retour en arrière ne réutilise pas un ancien octroi. L'incapacité à prouver l'identité ou la préservation de l'inventaire interrompt la récupération automatique plutôt que de deviner quels processus tuer ou relancer.

Un service ayant échoué avant la création d'un conteneur peut transférer son état d'échec lorsque l'inspection Docker native confirme l'absence du conteneur. Le point de contrôle lie cette absence séparément du service souhaité et de son erreur ; la version candidate la vérifie à nouveau et préserve l'échec. Un démon Docker indisponible ne constitue pas une preuve d'absence. Un conteneur précédemment observé manquant, une identité ou une spécification de conteneur modifiée, ou un point de contrôle hérité sans cette preuve continuent de refuser le transfert. Le transfert ne répare pas l'infrastructure et ne rend pas sain un service en échec.

### Vérifier un reçu de montage antérieur {#historical-mounts}

Certains backends plus anciens enregistraient les montages dans l'ordre renvoyé par Docker.
Pendant le transfert, la version candidate vérifie une fois chaque conteneur conservé. Si la
comparaison canonique diffère, la version candidate peut comparer le reçu antérieur
complet aux mêmes observations dans leur ordre d'origine.
Elle ne peut ni mélanger les formats de comparaison entre services, ni tenter d'autres ordonnancements.

Après une correspondance, le moniteur utilise des comparaisons canoniques. Il conserve
l'approbation d'origine pour la récupération et vérifie à nouveau les ressources au retour. Si une
preuve requise manque, le transfert s'arrête. Un fichier de passerelle modifié nécessite une
[mise à jour de configuration examinée](./releases.md#prepare-gateway) distincte. Un conteneur
en cours d'exécution ne peut à lui seul prouver quelle configuration ses workers ont chargée.

## Récupération après un plantage du backend {#recovery-after-a-backend-crash}

Un backend résident scellé maintient un journal de récupération privé à côté du socket du propriétaire, dans `execution/recovery.db`. Il réutilise le magasin SQLite du démon avec `synchronous=FULL`. Avant de modifier le suivi de propriété, il invalide durablement le certificat précédent ; une écriture échouée refuse la mutation. Le dernier instantané reste disponible en privé à des fins de diagnostic, mais n'est jamais accepté comme certificat de récupération actuel.

Toutes les cinq secondes, un backend au repos lit l'état de son propriétaire, de son registre de projets et de son suivi d'infrastructure sans drainer le trafic entrant, provisionner de conteneurs ni mettre les applications en pause. Il ne publie qu'une génération stable sans mutation d'exécution ni opération de cycle de vie inachevée. Les sessions SSH actives, les transferts, les pipelines et les builds empêchent la certification. Les instantanés inchangés ne sont pas réécrits. `execution.recovery` signale `pending`, `ready` ou `unavailable` avec la raison ; une opération en attente ne constitue pas une défaillance de santé de l'application.

Exécutez `omnitron backend recover` sans point de contrôle pour restaurer un backend ayant planté à partir de son certificat actuel. La commande refuse un contrôleur actif, une activation inachevée, un artefact sélectionné non vérifié ou différent, un registre de projets modifié de l'extérieur, une autorisation propriétaire/contrôleur modifiée ou toute différence dans l'inventaire d'applications enregistré. L'adoption de l'infrastructure vérifie les spécifications réelles des conteneurs avant de déclarer la disponibilité publique. La récupération obtient une nouvelle autorisation cloisonnée et emprunte le même chemin de remplacement validé qu'une mise à jour planifiée ; elle ne rejoue jamais le démarrage des applications ni les migrations.

Un plantage pendant une mutation peut laisser la récupération non certifiée. Un inventaire de processus modifié, y compris un redémarrage d'application survenu après le certificat, nécessite également une réconciliation plutôt qu'une adoption automatique. Utilisez la raison signalée et le journal privé pour enquêter ; n'arrêtez pas un propriétaire actif pour faire passer la vérification. Si la récupération elle-même est interrompue après la préparation de son autorisation, l'installation d'exécution enregistre le point de contrôle de transfert explicite pour `omnitron backend recover /absolute/private/handoff-ID.json`.

Le journal n'installe pas lui-même de superviseur système et ne garantit pas la récupération en cas de défaillance du propriétaire ou de l'hôte. Le mode non géré nécessite toujours qu'un opérateur ou un contrôleur externe invoque la récupération après avoir prouvé que le backend est mort.

## Supervision indépendante par le système d'exploitation {#independent-os-supervision}

Lorsque `executionHost.enabled` est activé, `omnitron service install --prepare` écrit un plan vérifiable sous `runtime/supervision-plan` sans arrêter les processus ni charger les services du système d'exploitation. Le plan contient la configuration privée du runtime et les deux définitions de service. Pour un backend actif, la préparation exige son certificat de reprise actuel et récupère l'environnement depuis ce processus. Elle attend jusqu'à 15 secondes qu'un certificat en attente soit prêt, en libérant le bail d'installation entre les tentatives afin que l'éditeur puisse progresser. Chaque tentative répète les vérifications d'admission ; le certificat doit correspondre à la fois au PID actuel du backend et au runtime sélectionné. Un délai expiré signale le refus concret et ne publie aucun plan partiel. Cette attente n'arrête jamais les processus et ne contourne pas la validation de reprise. L'installation conserve l'environnement préparé pendant cette pause au lieu de le remplacer par les valeurs du shell effectuant l'installation. Un propriétaire actif non géré ne peut pas changer de propriété de service système sur place : effectuez un arrêt initial contrôlé avant d'exécuter `omnitron service install`. L'installation refuse de s'exécuter si un backend ou un propriétaire est en cours d'exécution au lieu de les arrêter implicitement.

Le plan par défaut épingle les deux rôles sur le runtime sélectionné. Pour préparer un autre propriétaire installé, utilisez `omnitron service install --prepare --owner-runtime <sha256>`. Le vérificateur d'artefacts habituel contrôle ses octets scellés, sa compatibilité native et ses capacités d'exécution par rapport au backend sélectionné. Le plan enregistre les deux empreintes et génère chaque rôle à partir de son propre exécutable ; l'installation exige les mêmes empreintes pour le propriétaire et le backend sélectionné, ainsi que la même portée de service. Cela permet une combinaison de reprise explicitement qualifiée sans modifier les fichiers de service générés. Cela n'établit pas la compatibilité applicative ni celle des schémas de données : qualifiez-les séparément, y compris toute limitation liée à la surveillance des sources.

Après avoir arrêté l'instance, relancez `omnitron service install --prepare` pour passer en revue un autre propriétaire installé ou un backend nouvellement sélectionné. La préparation valide la structure du plan enregistré, l'instance, le répertoire d'exécution, la portée de service et les identités natives des rôles. Elle copie à l'identique l'environnement privé enregistré, y compris ses secrets, même lorsque le shell qui effectue la préparation ne dispose pas des variables correspondantes. Un enregistrement sauvegardé invalide est refusé ; la préparation ne le remplace pas par les valeurs par défaut du shell. Passez en revue le nouveau plan avant d'installer. L'installation continue de refuser tout changement de sélection du propriétaire ou du backend tant qu'une préparation explicite n'a pas enregistré ces liaisons.

La préparation et l'installation partagent le verrou d'opération du runtime. L'installation exige également que les tâches launchd soient déchargées, ou que les unités systemd soient inactives sans aucune tâche en file d'attente, et revérifie les preuves liées aux processus avant d'écrire les fichiers actifs. Des résultats de requête système inconnus entraînent le refus de l'installation. Pour une fenêtre de maintenance planifiée du propriétaire, exigez d'abord un certificat de reprise prêt, un gardien prêt sans opération en attente et une sélection de runtime stabilisée ; un certificat peut devenir prêt avant la fin d'un transfert.

Pour une fenêtre de maintenance du propriétaire, examinez puis arrêtez chaque stack applicative avec `stack stop <project> <stack> --keep-infrastructure --dry-run`, puis exécutez le même mode avec son empreinte de révision. Cela conserve les bases de données, les caches, les autres conteneurs de la stack, la propriété et les versions sélectionnées, tout en désactivant durablement la reprise des applications et en bloquant les démarrages par watcher ou par reprise. Confirmez la fin des processus et chaque reçu par nœud avant d'arrêter les services natifs du propriétaire. Ne remplacez pas cette opération par un arrêt complet de la stack lorsque le plan exige que l'infrastructure reste disponible. Les conteneurs conservés ne prouvent pas à eux seuls la sûreté de la reprise applicative ou des schémas de données ; qualifiez séparément les versions exactes et la reprise métier. Une fois le nouveau propriétaire vérifié, démarrez explicitement les versions passées en revue et contrôlez leur état de santé. Un redémarrage du backend ou du propriétaire ne doit pas annuler silencieusement l'arrêt de maintenance.

Le propriétaire s'exécute dans `dev.omnitron.owner` sur macOS ou `omnitron-owner.service` sur Linux. Le service démon existant exécute un gardien, qui détient toutes les générations de backend. Il utilise les mêmes fonctions de remplacement et de reprise certifiée que la CLI. Les mises à niveau et la reprise via la CLI délèguent par l'intermédiaire de son socket Unix privé, de sorte qu'un successeur lancé depuis un shell ne puisse pas échapper à la supervision du système d'exploitation. L'identité de contrôle privée du backend sélectionné détermine le répertoire d'accueil de son instance avant la recherche du superviseur ; un socket public personnalisé n'est jamais redirigé vers l'instance par défaut du shell appelant. La reprise obtient l'instance à partir du point de contrôle validé ou du journal certifié et vérifie son répertoire d'exécution. Un gardien refuse la mise à niveau ou la reprise d'une autre instance. Aucun point de terminaison HTTP public n'expose ce socket.

Une inspection périodique de l'état de santé effectuée par le gardien ne constitue pas une opération opérateur. Une commande peut réserver son admission pendant que cette inspection en lecture seule se termine, pour une durée maximale de dix secondes. Une seconde commande, une reprise active ou un arrêt est refusé. L'admission répète les vérifications d'isolation avant de commencer le travail. Une commande ayant expiré n'est jamais exécutée ultérieurement, et `operationPending` inclut la commande réservée. Le correctif réside dans le gardien : remplacer uniquement le backend ne permet pas de mettre à jour le comportement d'admission d'un gardien plus ancien.

Avant d'accepter le propriétaire géré, le backend vérifie les PID principaux natifs launchd/systemd, son parent gardien et, sur Linux, des cgroups distincts pour le propriétaire et le backend. La configuration ou les variables d'environnement seules ne suffisent pas à établir l'isolation. Les points d'entrée des services vérifient leur artefact épinglé avant d'importer le runtime. Les candidats backend restent dans le groupe de processus du gardien ; les processus du propriétaire et des applications restent dans leur service distinct.

Si un backend s'arrête brutalement, le gardien ne le restaure qu'à partir d'un point de contrôle certifié ou d'une activation interrompue enregistrée. Si le gardien meurt, le système d'exploitation le redémarre et les mêmes vérifications de propriété s'appliquent. Les nouvelles tentatives de reprise utilisent un délai d'attente exponentiel borné et conservent la raison lorsque l'état ne peut pas être prouvé. `omnitron service status` lit les diagnostics du gardien même lorsque le backend est indisponible ; les fichiers privés `execution/supervisor.log`, `supervisor-state.json` et `backend-startup.log` fournissent les preuves sous-jacentes. Un backend actif non vérifié n'est jamais dupliqué ni tué automatiquement.

Le service propriétaire ne redémarre délibérément pas après un plantage au cours du même démarrage de l'hôte. Certaines applications classiques utilisent des groupes de processus distincts, de sorte qu'un nouveau propriétaire ne peut pas supposer que tous les processus de son prédécesseur ont disparu. Un reçu durable distingue un arrêt propre, un nouveau démarrage de l'hôte et une propriété incertaine. Rapprochez les processus survivants avant la reprise du propriétaire ; modifier le reçu seul ne constitue pas un rapprochement. Un `omnitron down` normal arrête à la fois les services et les applications, et `omnitron up` les redémarre. Les redémarrages système limités au backend conservent les applications lorsqu'un point de contrôle certifié est disponible.

Pour une portée système, effectuez la préparation en tant que propriétaire d'instance non-root avec `omnitron service install --scope system --prepare`, puis demandez à un administrateur d'installer les fichiers d'unité passés en revue aux chemins indiqués. Les unités système nomment ce compte explicitement. Ne préparez pas le runtime applicatif en tant que root et ne copiez pas de secrets dans les directives d'environnement des unités. L'enregistrement de supervision privé conserve les valeurs d'environnement requises par le runtime ; les définitions d'unité ne transportent que le chemin de l'instance.

### Migration d'un nœud Linux existant {#migrating-an-existing-linux-node}

Un démon couplé possède ses processus applicatifs. Sa première transition vers des services système indépendants nécessite un redémarrage contrôlé des applications. Les remplacements ultérieurs du **backend** conservent le propriétaire, les PID applicatifs et les liaisons aux dépendances du runtime. Le remplacement du propriétaire lui-même nécessite toujours une fenêtre de maintenance.

Préparez une copie scellée à l'aide de l'exécutable Node et des dépendances installées de ce nœud. Avant d'arrêter quoi que ce soit, validez ses lecteurs d'amorçage applicatif, son état de santé opérationnel, les permissions des sockets privés, l'identité native du superviseur et l'environnement enregistré. Sauvegardez l'ancienne configuration, les définitions d'unités, les enregistrements de projets et des sauvegardes SQLite à chaud ; préparez les nouvelles unités propriétaire/backend ainsi qu'une procédure de retour arrière concrète en parallèle de l'installation en cours d'exécution.

Un remplacement du propriétaire exige également des vérifications de reprise applicative à froid dans les deux sens. Exécutez l'admission de version habituelle sur les enregistrements de projets réels, les entrées de configuration et les archives sélectionnées pour le candidat et pour le retour arrière. Le descripteur de lancement conservé d'une application en cours d'exécution ne prouve pas qu'un nouveau propriétaire puisse charger sa version une fois ces entrées modifiées. Les seules vérifications réussies de transfert du backend ne suffisent pas à qualifier cette reprise. Résolvez toute dérive de déclaration avant la fenêtre ; ne contournez pas la vérification d'empreinte pendant la reprise.

Les processus enfants d'amorçage et les pools utilisent le `cwd` déclaré de l'application, avec repli sur son répertoire de projet. Les fichiers persistants doivent se trouver à cet endroit ou dans un répertoire de données explicitement configuré, jamais dans le runtime scellé du propriétaire. Validez cette frontière avec de véritables processus enfants ; une empreinte de paquet inchangée n'excuse pas des écritures inattendues dans une arborescence de runtime installée.

Conservez le compte de l'instance existante, son répertoire d'accueil et les liaisons aux dépendances applicatives. Faire passer une ancienne installation détenue par root vers un autre compte constitue une migration distincte : cela peut affecter les fichiers applicatifs, les identifiants et l'accès aux conteneurs. Le flux automatique `service install --prepare` continue d'exiger un compte non-root pour les nouvelles installations système. Une migration vérifiée par un administrateur d'une instance existante détenue par root doit explicitement conserver cette identité et les chemins de contrôle privés ; elle n'autorise ni un second démon ni des sockets partagés.

Pendant la fenêtre approuvée, désactivez la surveillance des fichiers, arrêtez les applications proprement, vérifiez que leurs processus se sont terminés, puis mettez hors service l'ancien démon. Activez l'exécution résidente, sélectionnez le runtime scellé et installez les deux services supervisés indépendamment. Démarrez le propriétaire avant le backend. Confirmez l'inventaire applicatif d'origine, l'état de santé opérationnel, un certificat de reprise prêt, les cgroups natifs distincts et la livraison durable des journaux avant de passer à un autre nœud.

Planifiez séparément le démarrage des processus et la disponibilité métier. Un processeur de flux peut être en ligne tout en reconstruisant une fenêtre d'observation complète ; une connexion saine ou un PID actif ne prouve pas que ses sorties soient exploitables. Définissez le budget d'acceptation à partir des besoins réels en données de la charge de travail, de sa latence de démarrage et de sa cadence d'échantillonnage. Par exemple, une fenêtre d'entrée de cinq minutes peut nécessiter une minute complète supplémentaire à la frontière. Un délai d'expiration de santé générique de quatre minutes forcerait un retour arrière inutile et créerait un second trou dans cette entrée.

Enregistrez le dernier contrôle en attente, sa raison et le temps d'attente écoulé. Une connexion réussie ultérieure remplace une erreur de socket antérieure dans le diagnostic ; ne signalez pas cette erreur obsolète lorsque la santé métier est le véritable blocage. Conservez le résultat de santé d'origine et retenez les sorties dépendantes jusqu'à ce qu'il réussisse. Ne fabriquez jamais une complétude artificielle, ne rejouez pas une prévision manquée et ne redémarrez pas de façon répétée un collecteur sain pour faire disparaître un avertissement de fenêtre de données. Incluez les mêmes exigences de disponibilité dans la vérification du retour arrière. Si la restauration du runtime a réussi mais que la disponibilité des données est en attente, signalez ces états séparément et vérifiez la reprise avant de clore le dossier de maintenance.

Le retour arrière restaure la propriété des services, la configuration et le runtime conservé. Il doit d'abord prouver que le nouveau propriétaire et ses processus applicatifs se sont arrêtés. Conservez les journaux nouvellement écrits, les acquittements de réplication et les données applicatives : ne restaurez pas un instantané SQLite antérieur à la transition par-dessus. Conservez le runtime et les journaux d'exécution de la transition échouée à des fins de diagnostic.

Le déploiement applicatif à distance reconnaît un backend géré scellé et stabilisé grâce à son runtime sélectionné, son parent gardien natif et ses cgroups distincts pour le propriétaire et le backend. Une sélection obsolète ou un processus non concordant est refusé. Le workflow couplé `fleet upgrade` refuse un nœud supervisé indépendamment avant d'arrêter ou de relier une quelconque application. Utilisez `fleet rollout` pour les backends gérés distants enregistrés et `backend upgrade <sealed-runtime>/packages/0/dist` pour le superviseur local. Conservez les paquets de framework encore référencés par les applications.

## Métadonnées de somme de contrôle sur les migrations existantes {#checksum-metadata-on-existing-migrations}

L'ajout d'une somme de contrôle déclarée à une migration procédurale existante ne modifie pas son opération de schéma. La vérification de compatibilité partagée utilisée par la sélection à froid et le remplacement du backend n'accepte ce changement que lorsque tous les fichiers et dossiers de migration sont inchangés et que la syntaxe exécutable du registre est identique après suppression de ces propriétés littérales de somme de contrôle. Les noms, l'ordre, les liaisons `up`/`down` importées et les références de migration SQL doivent rester inchangés. Les entrées dynamiques, les corps modifiés, les hooks, les instructions supplémentaires et le remplacement d'une somme de contrôle déjà déclarée sont refusés. L'inspection analyse les registres sans les importer ni exécuter de code de migration.

Un ancien gardien compare encore le registre complet octet par octet. La CLI candidate explique cette limitation avant d'effectuer tout drainage. Utilisez la [transition existante du gardien](#updating-the-guardian) pour installer un gardien doté de `migrationChecksumMetadata: 1`, tout en conservant le backend sélectionné, le propriétaire d'exécution et les processus applicatifs. Répétez ensuite `backend upgrade --check` et la transition de backend révisée. Cela ne nécessite pas de remplacement de propriétaire ; les autres modifications de capacités du propriétaire restent une opération de maintenance distincte.

Aucune ligne de l'historique des migrations n'est réécrite ni adoptée par cette vérification de compatibilité. Les sommes de contrôle historiques nulles restent inconnues, y compris leurs horodatages d'exécution d'origine. Un retour arrière vers un registre plus ancien peut supprimer les déclarations de somme de contrôle, mais ne supprime jamais les sommes de contrôle enregistrées dans la base de données. Cet ancien runtime peut être incapable de vérifier ces déclarations ; il ne doit pas être signalé comme une nouvelle preuve d'intégrité. Un SQL ou un schéma modifié nécessite toujours le plan de schéma distinct décrit ci-dessous.

## Extension de schéma compatible {#compatible-schema-expansion}

Les modifications de schéma et le remplacement du backend sont des opérations distinctes. `omnitron backend schema prepare` lit la base de données du maître en cours d'exécution et enregistre un plan privé ; `omnitron backend schema apply` applique ou reprend ce plan sous le même verrou consultatif Kysera que les migrations Omnitron normales.

Si le lanceur actif est antérieur à ces commandes, invoquez directement le candidat vérifié : `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. L'installation seule d'un artefact ne le sélectionne pas et ne met pas à jour le lanceur en cours d'exécution. Après une activation réussie du backend, le lanceur stable utilise la version sélectionnée.

Avant la préparation, activez un pont de compatibilité prenant en charge le protocole d'extension de schéma 1 tout en conservant le registre de migrations existant. Pour les services indépendants, mettez à jour le gardien vers une version qui comprend les plans de schéma. Ces deux étapes préservent le propriétaire d'exécution et les processus applicatifs. Un backend hérité dépourvu du protocole de compatibilité est refusé.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

La préparation installe le candidat scellé sans le sélectionner ni l'exécuter comme backend. À partir d'Omnitron 0.4.13, elle utilise la même revue récente de propriété que la passation du backend : une sauvegarde connue et détenue localement peut se poursuivre pendant l'inspection de la base de données. Cette revue n'annule pas la sauvegarde et ne certifie pas non plus la reprise. L'application du schéma exige toujours un certificat de reprise à l'état inactif valide ; aucun DDL n'est autorisé par la préparation seule. Le plan identifie les deux empreintes complètes de runtime, l'instance, la base de données PostgreSQL réelle et l'identité du schéma, les corps de migration inchangés, le registre ordonné, les nouvelles sommes de contrôle exactes, l'historique actuel et le propriétaire conservé. Il ne contient aucun mot de passe de base de données. Seules les migrations explicitement déclarées comme extensions rétrocompatibles dans la politique révisée du candidat sont éligibles. Un nouveau nom de fichier ne suffit pas. La politique publiée pour la version 0.4.13 couvre les résultats de reçus de réplication, l'historique des métriques, les baux de cluster et les enregistrements d'admission de pipeline nullables. Chaque candidat déclare ses extensions prises en charge dans `schema-expansion-policy.ts`. Un retour arrière du runtime conserve les colonnes additives et leurs données. Il ne doit pas exécuter de migration descendante destructive pour effacer les requêtes révisées ou l'historique de reprise. Qualifiez le runtime de retour arrière conservé par rapport au schéma étendu et à sa projection DTO publique.

L'application vérifie à nouveau l'instance active et la sélection. Elle publie durablement le reçu de compatibilité exact **avant** d'exécuter le DDL, puis revérifie l'historique sur la connexion verrouillée de Kysera. L'acquisition des verrous de base de données est bornée à cinq secondes par verrou et les instructions individuelles à soixante secondes ; une base de données bloquée produit une erreur, et non une attente de schéma illimitée. Une interruption du coordinateur peut laisser un plan approuvé : relancez la même commande `apply`. Les ajouts validés sont reconnus par leurs sommes de contrôle enregistrées et ne sont pas rejoués. Des modifications d'historique sans rapport, une dérive, des définitions manquantes ou une base de données différente arrêtent l'opération.

Le journal du démon stocke désormais les nouvelles sommes de contrôle de contenu via la colonne de somme de contrôle nullable de Kysera. Les noms existants, les horodatages et les sommes de contrôle héritées inconnues restent inchangés ; cela n'atteste pas rétroactivement l'ancien code source. L'inspection en lecture seule ne crée jamais cette colonne. Lors de la configuration de la migration, Kysera l'ajoute tout en détenant son verrou existant. Le journal déployé et l'identité du verrou sont conservés.

Un runtime de compatibilité n'accepte un historique de migration futur que lorsqu'un reçu privé correspond à son propre artefact immuable, aux corps de migration d'origine, à l'identité de la base de données et à chaque somme de contrôle future observée. Cela prend également en charge un redémarrage à froid après qu'une migration a été validée mais que le coordinateur s'arrête avant de marquer le plan comme terminé. Les lignes futures inconnues ou dépourvues de somme de contrôle sont refusées. Un runtime de compatibilité ne peut pas annuler des migrations dont il n'est pas propriétaire.

Dans les builds contenant `d52ccdde`, l'alerte **Linux storage degraded** ajoute la migration PostgreSQL `018_host_storage_alert` sur le maître et la migration `002_host_storage_alert` sur les nœuds SQLite. Avant l'extension, exécutez un backend compatible capable de distinguer les alertes générées localement des événements reçus d'un nœud authentifié. Omnitron vérifie le rédacteur conservé et le corps exact de la migration. Un événement antérieur dont l'origine ne peut être établie reste dans l'historique comme non vérifié. Le maître lie le nouveau schéma aux deux runtimes scellés dans son reçu local. Un nœud SQLite applique sa migration au démarrage et peut revenir à ce backend compatible avec son historique local intact.
[Diagnostics du stockage hôte](./diagnostics.md#host-storage-health)

Pour revenir au pont conservé, utilisez `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Le schéma reste étendu. La mise à niveau comme le retour arrière revalident le plan appliqué et la base de données ; `--schema-plan` n'est pas un contournement général de compatibilité. Conservez son plan, son reçu, son index de reçus ainsi que les deux versions scellées tant que le retour arrière reste nécessaire.

À partir d'Omnitron 0.4.13, une instance gérée arrêtée peut sélectionner un runtime installé en utilisant les mêmes preuves appliquées :

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

La base de données est inspectée via l'environnement géré privé. Le binaire de retour arrière d'origine reste épinglé ; un candidat corrigé doit conserver l'arborescence complète des migrations maître et nœud de la cible. L'approbation publiée, l'identité de la base de données, l'ordre du registre, les sommes de contrôle et l'historique sont revalidés. L'inspection utilise des sessions PostgreSQL en lecture seule. Aucun DDL ni aucune nouvelle approbation n'est impliqué. L'exigence normale de service arrêté et la revue d'infrastructure s'appliquent toujours. D'autres formats persistants, tels qu'une sauvegarde inconnue révisée, peuvent indépendamment interdire un backend plus ancien même lorsque son schéma SQL est compatible.

Après un retour arrière au niveau applicatif, le schéma additif peut déjà être validé. Pour un candidat corrigé présentant des **définitions de migration identiques**, préparez une nouvelle liaison à partir du plan appliqué conservé :

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La préparation vérifie les runtimes scellés d'origine, l'identité de la base de données, l'ordre du registre, les corps de migration, les sommes de contrôle et l'historique complet d'exécution. Elle conserve la ligne de base d'origine ; les sommes de contrôle héritées inconnues restent inconnues. L'application de la nouvelle liaison prend le même verrou de migration et n'effectue aucun DDL lorsque l'extension révisée est déjà complète. Un plan inachevé doit d'abord être repris ; une nouvelle migration, un historique modifié ou un runtime de retour arrière étranger est refusé. Le plan et le reçu d'origine restent disponibles pour l'audit et le retour arrière.

Ce flux de travail couvre actuellement les extensions PostgreSQL du maître. Les transitions SQLite des nœuds locaux, les modifications destructives de schéma, les changements d'ordre et les modifications des corps de migration déployés nécessitent un déploiement distinct. Aucun point de terminaison public de la Console ne peut exécuter des plans de schéma ou des artefacts locaux.

## Mise à jour du gardien {#updating-the-guardian}

`omnitron backend guardian` gère le gardien indépendamment de la sélection du backend et du propriétaire d'exécution. Pour les services utilisateur pris en charge et les services système Linux qualifiés appartenant à root, `omnitron backend guardian prepare` enregistre un plan et `omnitron backend guardian apply` l'applique ou le reprend :

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passez la racine du runtime scellé à `guardian prepare`, et non son sous-répertoire `packages/0/dist`. Ce répertoire compilé constitue l'entrée de `backend upgrade` ; l'installateur du gardien résout ses propres fichiers à partir du manifeste du runtime. La restauration examinée utilise l'artefact enregistré pour chaque rôle lorsque ces versions diffèrent.

Utilisez un runtime de gestion qui fournit `--check`. Il lit le plan préparé et revérifie le backend sélectionné, le propriétaire, l'inventaire, les opérations en attente, l'unité native et la limite d'arrêt Linux sans démarrer la transition. Vérifiez `phase: prepared` et `checked: true` avant l'approbation. Un plan terminé renvoie son reçu précédent avec `checked: false`, ce qui ne constitue pas une vérification récente de disponibilité. L'application effectue de nouveau les vérifications sous le bail d'installation.

Après avoir examiné les preuves actuelles, appliquez le même plan séparément.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Si le lanceur installé est antérieur à ces commandes, invoquez directement l'exécutable `node` du candidat et `packages/0/dist/cli/omnitron.js`. La préparation vérifie et installe le runtime de gestion scellé, enregistre le fichier d'unité chargé ainsi que les identités actuelles du propriétaire et des applications, puis sauvegarde un plan privé. Elle n'arrête pas les services. L'enregistrement contient la configuration de supervision et l'unité d'origine à des fins de récupération ; ne publiez pas son contenu.

Le backend actif fournit le chemin de son socket public via son service de contrôle privé authentifié. La lecture de cette configuration ne nécessite pas de certificat de récupération. Avec `backupHandoffProtocol: 1`, le plan enregistre également les tentatives de sauvegarde exactes détenues localement que la transition peut annuler. La préparation et `--check` se contentent d'inspecter ces opérations. Les restaurations, les résultats inconnus et les opérations sans propriété locale confirmée demeurent des éléments bloquants.

L'application transmet les références examinées à la passation ordinaire du backend. Une tentative déjà terminée est observée sans relecture ; une tentative active nouvelle ou modifiée nécessite un nouveau plan. Après avoir drainé les sauvegardes approuvées, le backend obtient son point de contrôle strict et enregistre une intention d'activation. Ce n'est qu'à ce moment qu'Omnitron arrête la tâche OS native du gardien, remplace son unité et sa configuration privée, puis démarre le nouveau gardien. La version existante du backend est restaurée avec une nouvelle époque de contrôleur. Les processus du propriétaire et des applications restent dans leur tâche distincte. Les requêtes de la CLI et de la Console sont mises en pause pendant la restauration du contrôle du backend.

Si la réponse de préparation est perdue, le plan reste à l'état `preparing`. La poursuite du même plan doit observer son ticket de contrôleur d'origine ; elle ne répète jamais une préparation non acquittée ni ne déduit le succès d'une réponse manquante.

Un pool peut recycler un worker pendant qu'un plan attend d'être examiné. Si la vérification en lecture seule refuse un inventaire modifié avant le retrait, préparez un nouveau plan et examinez ses nouvelles preuves de PID et d'inventaire. Conservez l'ancien reçu. Une modification survenue après le début de la transition exige l'inspection de sa phase et de son point de contrôle d'origine.

Le plan est reprenable : exécutez la même commande `apply` après une interruption du coordinateur. Il refuse les unités modifiées, un propriétaire différent, un inventaire d'applications modifié ou une activation concurrente. Un plan terminé renvoie son reçu d'origine sans démarrer un autre processus ; utilisez `omnitron backend status` pour connaître l'état actuel. Pour revenir à un gardien précédent, préparez un nouveau plan pour son runtime scellé conservé. Aucune migration de base de données n'est effectuée et les vérifications de compatibilité du backend candidat restent en vigueur.

Le remplacement du gardien prend en charge les services utilisateur launchd/systemd et les services système Linux appartenant à root dotés d'une unité chargée et pouvant être arrêtée indépendamment. Pour la portée système, la préparation vérifie l'unité installée, son exécutable, la propagation d'arrêt, les hooks et les fichiers drop-in. L'application revérifie ces propriétés et préserve le compte, l'environnement et le répertoire de travail de l'unité. Préparez et examinez un plan de gardien distinct pour les installations antérieures à la passation cloisonnée de la flotte. La mise à jour du runtime du propriétaire d'exécution nécessite toujours une fenêtre de maintenance applicative.

Sous Linux, le cgroup complet du gardien ne doit contenir que le gardien et le backend enregistrés, sans aucun descendant occupé. Un refus signale le groupe relatif ainsi que les PID attendus et observés séparément d'un état de groupe figé ou ambigu. Une inspection d'intégrité peut brièvement démarrer un autre processus dans le groupe racine. Pendant la préparation, Omnitron peut attendre jusqu'à 1,5 seconde entre deux inspections complètes lorsque les deux processus d'origine sont présents. Il vérifie les mêmes durées de vie de processus et n'accepte le plan qu'après le départ du processus supplémentaire. Si le refus persiste, inspectez les PID signalés. Un processus manquant, un descendant occupé ou un état de groupe ambigu fait échouer l'inspection. L'examen et l'application vérifient immédiatement la portée actuelle, y compris lors de la vérification précédant l'arrêt de l'unité.

Le noyau définit `cgroup.procs` comme un ensemble non ordonné de processus et peut répéter un PID lors d'une lecture. Le lecteur normalise l'ordonnancement et les entrées répétées tout en conservant un rejet strict des processus supplémentaires ou manquants. Les durées de vie des processus, les identités des exécutables et l'appartenance aux cgroups sont vérifiées deux fois de manière indépendante ; la normalisation ne dispense pas de ces contrôles. Consultez l'[interface Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Le moniteur de point de contrôle de récupération réessaie une fois après 250 ms lorsqu'un instantané est occupé. Cela évite d'échantillonner de façon répétée un court drainage de métriques à la même phase d'une période partagée de cinq secondes. Un propriétaire occupé n'est jamais certifié : la génération du contrôleur, les opérations en cours et la révision de propriété doivent toujours concorder. Un état durablement occupé reste à `pending`, et l'arrêt du moniteur annule la nouvelle tentative planifiée.

## Limites d'arrêt du propriétaire {#owner-shutdown-boundaries}

Une mise à jour du propriétaire est une opération de maintenance distincte d'une passation de backend. Drainez les applications via le service privé de contrôle du propriétaire, vérifiez que leurs PID se sont terminés, demandez un arrêt gracieux du propriétaire et attendez son reçu propre durable avant de décharger ou de remplacer le service natif. Un dépassement de délai constitue une transition échouée ; ne démarrez pas un second propriétaire et ne passez pas à l'hôte suivant.

Les nouvelles unités systemd du propriétaire utilisent `SendSIGKILL=no` tout en conservant leur cgroup et `Restart=no`. Un dépassement du délai d'arrêt laisse les processus non résolus en vue d'une récupération explicite ; il n'autorise pas une terminaison forcée. Les unités déjà installées conservent leurs anciens paramètres jusqu'à une mise à jour d'unité examinée. launchd conserve son délai d'expiration OS fini : terminez l'arrêt gracieux privé avant de décharger sa tâche, plutôt que de définir un délai d'arrêt système infini.

Le propriétaire journalise les étapes d'arrêt (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Les erreurs d'arrêt d'application n'omettent pas la tentative finale de terminaison du gestionnaire de processus. Tout échec lors de l'arrêt d'une application, du drainage du gestionnaire, de la terminaison ou de la persistance empêche l'émission d'un reçu propre ; des appels d'arrêt répétés conservent ce résultat d'échec. Les durées de vie des PID natifs et la vacuité des groupes de processus doivent toujours être vérifiées indépendamment. L'appel public `stopAll` des applications laisse le gestionnaire utilisable ; seul le cycle de vie du propriétaire effectue son arrêt terminal. Conservez un reçu non propre ainsi que le journal natif. La récupération exige une preuve concernant la durée de vie enregistrée du propriétaire, l'inventaire des applications arrêtées et les groupes de processus OS vides ; la modification d'un reçu seul ne constitue jamais une preuve. Conservez ces preuves et le reçu d'origine lors de l'enregistrement d'une réconciliation explicite.

La réconciliation explicite après plantage prend en charge launchd sur macOS et les services système systemd sur Linux. La CLI scelle l'observation native avant un drainage approuvé séparément, puis la vérifie de nouveau avant d'émettre un acquittement à usage unique. La préparation exige qu'il soit prouvé que toutes les identités enregistrées du propriétaire précédent ont disparu et qu'aucun socket de propriétaire actif n'existe. Un backend ou gardien survivant et son socket restent dans l'inventaire scellé ; ils n'empêchent pas de préparer un plan examinable. Ils doivent être arrêtés, ainsi que tous les processus et sockets d'application enregistrés, avant l'acquittement. La préparation n'autorise jamais un drainage et ne démarre jamais un nouveau propriétaire. Le propriétaire de remplacement vérifie les mêmes preuves sous un verrou noyau à descripteur hérité (`lockf` sur macOS, `flock` sur Linux). La sortie du programme auxiliaire laisse le verrou détenu par Node ; la mort du processus le libère sans suppression de fichier verrou obsolète. Le reçu non propre d'origine reste intact, et un enregistrement de consommation durable empêche toute relecture lors d'une publication d'acquittement interrompue.

Les preuves macOS lient le domaine launchd et l'UUID de session de démarrage, les identités de naissance des PID, les descendants observés, les groupes de processus conservés et les sockets Unix du répertoire d'exécution. Elles incluent les workers non-Node. Les barrières d'hôte et de durée de vie de processus partagent le `kern.bootsessionuuid` stable ; la modification du texte hérité `kern.boottime` ne constitue jamais une preuve de redémarrage. Un reçu hérité non propre est conservé et ne peut être lié à l'UUID actuel que par une réconciliation scellée explicite. Les reçus d'arrêt hérités propres restent valides pour un démarrage ordinaire ; l'assemblage des journaux conserve les rédacteurs actifs hérités incomparables. Les naissances de processus sont collectées en UTC via un contrat d'identité partagé unique pour la récupération des journaux, les preuves natives du propriétaire et la coordination du déploiement. Une identité héritée en heure locale demeure ambiguë tant que son PID est actif ; changer le fuseau horaire de l'observateur ne peut pas prouver la mort d'un processus ni lever une barrière de mise à jour. Les nouveaux plans de récupération macOS utilisent le protocole 2, de sorte que les outils de récupération antérieurs les refusent au lieu de mal interpréter l'identité UTC. Utilisez l'outil de récupération et le propriétaire actuels pour un tel plan ; un propriétaire hérité requiert une procédure de récupération compatible examinée séparément. Les journaux de déploiement conservent un champ de naissance hérité nul aux côtés de la durée de vie canonique afin que les anciens backends conservent par prudence un rédacteur actif lors d'une restauration. Contrairement aux cgroups Linux, les groupes de processus ne peuvent pas révéler un processus non enregistré qui s'est détaché et a changé de parent avant l'observation. Fournissez la cohorte enregistrée complète et auditez indépendamment le drainage ; des observations natives incomplètes refusent la récupération. La récupération n'envoie jamais de signaux aux processus et n'adopte pas leurs descripteurs. Consultez la [procédure de récupération CLI](./cli.md#recover-after-an-execution-owner-crash).

## Modification du routage des journaux du propriétaire {#changing-owner-log-routing}

Une unité launchd générée par la version actuelle d'Omnitron conserve stdout structuré avec stderr ; systemd utilise le journal natif. Consultez [journaux du propriétaire et du superviseur](./observability.md#owner-and-supervisor-journals) pour connaître les chemins et les limites de rétention. Les unités launchd générées précédemment peuvent encore contenir `StandardOutPath=/dev/null`.

Pour une correction portant uniquement sur la journalisation, conservez exactement le même runtime du propriétaire, le même exécutable Node, les mêmes arguments, le même environnement et la même politique de redémarrage. Sauvegardez l'unité installée et ne modifiez que sa destination stdout. Préparez la restauration avant de décharger la tâche : modifier uniquement un fichier plist sur le disque ne répare pas le stdout du propriétaire en cours d'exécution. Arrêtez gracieusement le backend et le propriétaire, vérifiez le reçu d'arrêt propre du propriétaire, rechargez la tâche corrigée, puis restaurez le backend et l'inventaire exact des applications. Confirmez que les nouveaux enregistrements JSON et stderr atteignent la destination. Si le démarrage ou l'état de santé des applications échoue, arrêtez gracieusement les tâches candidates et rechargez l'unité sauvegardée avec le même runtime épinglé. Préservez les bases de données et les données d'expérimentation ; ne restaurez pas un instantané de base de données obsolète par-dessus de nouvelles écritures. Un arrêt incertain du propriétaire nécessite une réconciliation, et non un second propriétaire automatique.

## Clients RPC de longue durée {#long-lived-rpc-clients}

Le backend se reconnecte également au propriétaire d'exécution résident après une rupture de socket privé. Chaque connexion revérifie la propriété et les permissions du socket, puis vérifie l'identité du propriétaire avant d'envoyer les curseurs d'événements conservés, les acquittements ou les mutations. Un autre propriétaire n'est jamais adopté automatiquement. L'interrogation d'observation utilise son propre transport avec une échéance de requête de quatre secondes ; une requête de surveillance lente ne peut pas accumuler d'interrogations abandonnées ni interrompre une opération applicative de longue durée. Un échec d'acquittement lève un diagnostic distinct de celui d'un échec d'observation. Les deux se résolvent une fois que l'opération correspondante réussit.

Les requêtes d'observation concurrentes partagent la même opération en attente. L'activation du rejeu attend cette opération, y compris la persistance et l'acquittement, au lieu de se terminer prématurément parce qu'une interrogation périodique est déjà en cours. Une écriture ou un acquittement échoué laisse tout de même des enregistrements dans le journal du propriétaire et lève le diagnostic de livraison ; la réussite d'une observation seule ne constitue pas une preuve de livraison durable.

Les clients renvoyés par `createDaemonClient()` et le client TCP de flotte se reconnectent lors de l'appel suivant après une déconnexion du backend. Les descripteurs de service obtenus avec `client.service(name)` restent utilisables : chaque appel résout le service sur la connexion courante. Netron conserve la responsabilité de la découverte, de la sérialisation, des propriétés distantes et du transport de flux.

Les appels répétés ou concurrents à `Netron.connect(address)` partagent un seul pair persistant sur cette instance. Un remplacement explicite annule une reconnexion planifiée devenue obsolète. Des principaux distincts ou des connexions détenues indépendamment nécessitent des instances Netron séparées avec des identifiants uniques.

Les poignées de main du transport binaire ont une durée de vie bornée. Une déconnexion rejette immédiatement une connexion inachevée ; l'arrêt de Netron annule les poignées de main en attente et les temporisateurs de reconnexion. Une déconnexion tardive provenant d'une connexion précédente ne peut pas supprimer un pair de remplacement ayant la même identité.

Une invocation déjà envoyée au moment où la connexion échoue est rejetée immédiatement avec `TransportLostError`, incluant son `pendingPacketId`. Il s'agit d'un résultat inconnu, et non d'un délai d'attente de requête dépassé. **Elle n'est jamais rejouée automatiquement :** l'absence de réponse ne prouve pas qu'une mutation n'a pas été validée. Inspectez l'identifiant d'opération ou l'état actuel avant de décider de renvoyer la requête. Les flux en direct et les références détenus par l'ancienne connexion doivent être rouverts par leur consommateur.

Lors d'un transfert ordonné, les nouvelles requêtes et tâches reçoivent un refus explicite `SHUTTING_DOWN` pendant que le travail déjà admis s'achève. Une déconnexion forcée peut tout de même rendre une réponse indisponible. La livraison persistante des journaux et des métriques suit un protocole distinct : les journaux et boîtes d'envoi conservent les identifiants d'origine jusqu'à ce qu'une validation en base de données soit confirmée, ce qui permet de rejouer en toute sécurité les acquittements perdus. Voir [capture, persistance et rejeu](./observability.md#capture-persistence-and-replay). Les appels RPC génériques, les flux en direct et les gestionnaires d'événements arbitraires n'acquièrent pas de livraison durable du simple fait d'une reconnexion de transport.

Mettez à jour les consommateurs de longue durée vers ce client avant de vous appuyer sur le remplacement du backend. La mise à jour du backend ne peut pas remplacer le code client déjà chargé dans un autre processus ; les anciens consommateurs qui conservent un proxy de service brut nécessitent un redémarrage contrôlé distinct avec la dépendance mise à jour. Épinglez cette dépendance indépendamment du backend, en particulier pour les applications dotées de contrôles d'intégrité à l'exécution enregistrés.

## Sondes de sockets éphémères {#short-lived-socket-probes}

Titan PM vérifie les anciens fichiers de socket Unix avant d'envisager leur suppression. Une connexion active reste ouverte jusqu'au premier message d'accueil du serveur, jusqu'à la fin de flux (EOF) ou jusqu'à un délai maximal borné de 250 ms ; seul un `ECONNREFUSED` explicite sur un ancien chemin sans propriétaire autorise la suppression. Cela évite de fermer immédiatement avant qu'une application conservée n'envoie son message d'accueil lors du démarrage du backend.

Netron annule également un message d'accueil non envoyé lorsque la connexion se ferme et observe le résultat de l'écriture. Une fermeture attendue avant la poignée de main est un événement de débogage ; un échec d'écriture sur une connexion ouverte est une erreur comportant `connectionId`, le transport et `phase: handshake`. Ne masquez pas toutes les erreurs d'écriture de transport : un RPC applicatif en échec nécessite sa propre évaluation de livraison.

## Opération interrompue {#interrupted-operation}

Vérifiez l'erreur de la commande d'origine ainsi que le répertoire d'exécution privé avant d'agir. N'affichez et ne publiez jamais le contenu des points de contrôle : ils contiennent la configuration résolue et les variables d'environnement.

| État | Action |
| --- | --- |
| Besoin d'un état en lecture seule alors que le RPC public est indisponible | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` signale la phase, `previousAdoptionChecked` et `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` ou `unconfirmed`) sans modifier l'état |
| Préparé, le backend d'origine ne s'est pas retiré | `omnitron backend abort /absolute/private/handoff-ID.json` le reprend |
| Le backend s'est retiré ou le candidat a échoué ; aucun backend n'est actif | `omnitron backend recover /absolute/private/handoff-ID.json` restaure l'artefact précédent avec une nouvelle époque |
| Le successeur est prêt, mais la publication de la sélection a été interrompue | `backend recover` valide son artefact, son propriétaire, son époque et son inventaire, puis acquitte ce processus existant |
| Blocage utilisateur macOS géré en état `prepared` après que la source restaurée a publié `ready` et s'est arrêtée | `omnitron --json backend recover --certified-source --check`, puis `--review <sha256>` pour archiver le blocage non confirmé et autoriser la poursuite sur la même version |
| Le marqueur du backend appartient à un processus actif sans rapport ou au backend actif d'origine | La récupération refuse la reprise ; inspectez-le ou abandonnez une préparation qui ne s'est pas retirée |
| Le propriétaire est mort, l'inventaire a changé ou le point de contrôle est périmé | La récupération automatique est refusée ; réconciliez l'état réel de l'application avant de planifier la maintenance |
| La validation du journal est incertaine | La récupération lit l'autorisation durable avant de préparer une autre époque |

Les points de contrôle de récupération décrivent un remplacement particulier, et non une sauvegarde continuellement mise à jour de l'état du projet. Ils ne doivent pas être rejoués après des modifications de configuration ou d'application sans rapport.

Pour les installations utilisateur macOS gérées où le backend précédent s'est arrêté alors que le propriétaire restait en `prepared`, la récupération sur source préparée exige un gardien de remplacement annonçant `preparedSourceRecoveryProtocol: 1`. Le remplacement du gardien vérifie à la fois le PID arrêté et le déchargement de la supervision launchd entre `bootout` et `bootstrap`, et enregistre `started` avant `bootstrap` afin que la reprise d'une étape interrompue n'émette jamais d'appels `bootout` ou `bootstrap` en double. Sous un blocage durable, le gardien annule uniquement le ticket d'origine exact non validé et demande un ticket de remplacement unique avec son `controllerId` persisté plutôt que de réessayer un acquittement perdu.

Lors de la vérification de l'infrastructure récupérée sur un transfert `preparedSource`, une sonde de santé Docker figée en dépassement de délai (`exitCode: -1`) ne peut être remplacée par une sonde ultérieure réussie (`exitCode: 0`) que pour un identifiant de conteneur identique, le même `startedAt`, un état en cours d'exécution/sain et des horodatages strictement croissants. `omnitron backend installation --recovery` sépare les contrôles d'environnement des contrôles de rédacteur et signale les catégories exactes de `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` ou `missing`). Pendant la poursuite `--certified-source`, la rotation du pool de workers n'est autorisée que lorsque l'appartenance aux applications, les générations, les surveillances et les nombres de workers correspondent et que l'adoption de l'infrastructure native est revérifiée.

## Diagnostics et accès {#diagnostics-and-access}

`omnitron status --json` inclut `execution` ; `omnitron backend status --json` signale le PID/l'identité du propriétaire, l'époque du contrôleur, la phase, l'âge de l'observation et les éléments bloquants. L'absence de connexion au propriétaire rend l'état des applications inconnu. Le backend ne déduit pas que les applications se sont arrêtées à partir d'une défaillance du canal de contrôle. `execution.connection` indique `connected`, `unavailable` ou `owner-changed`, l'horodatage de la dernière observation réussie et une erreur concrète. Une observation datant de plus de cinq secondes est considérée comme indisponible avant même le retour d'une requête en échec. `omnitron backend status` utilise le point de terminaison indépendant de statut de contrôle si l'inventaire des applications ne peut pas être lu. Dans Console, Paramètres → Général affiche les mêmes informations de connexion ainsi que le PID du gardien à supervision indépendante ; sa barre d'état marque les compteurs d'applications conservés comme périmés et vérifie indépendamment l'accessibilité du backend.

Lorsque le propriétaire et le backend contiennent tous deux `df0cf685`, les interrogations de statut de routine et les vérifications de transfert échangent les identités de processus, l'état de santé et les curseurs d'événements. Une demande portant sur la sortie récente d'une application lit la fin de son flux à la demande. Lors d'une mise à niveau progressive, un pair plus ancien continue d'utiliser l'inventaire complet. La commande habituelle `omnitron logs` lit toujours les enregistrements capturés, y compris l'historique conservé.

Le tampon borné d'observations en direct du propriétaire conserve 10 000 événements. Ce n'est pas l'archive durable des journaux. Les paires propriétaire/backend mises à jour capturent les enregistrements complets des applications dans un journal SQLite privé, puis ne confirment les identifiants exacts et le contenu qu'après validation en base de données et projection sur fichier. `capture: legacy-owner` identifie l'ancien chemin volatil, dont les messages de journal en direct peuvent être tronqués à 4 096 caractères ; une mise à jour du backend seul ne peut pas le corriger. Les observations en direct non acquittées peuvent être rejouées après un remplacement, et le débordement du tampon reste un diagnostic visible. Utilisez [l'état d'ingestion](./observability.md#interpreting-diagnostics) et les reçus de réplication pour évaluer la livraison durable indépendamment du tampon en direct.

Les rôles humains observateur, opérateur et administrateur, ainsi que l'identité explicite d'observateur de maillage, peuvent lire le statut du backend. L'activation d'artefact nécessite le socket Unix d'administrateur local. Les administrateurs HTTP ne peuvent pas obtenir cette adresse de contrôle privée. Netron applique la politique de méthode pour l'identité de l'appelant. La CLI locale utilise l'identité d'administrateur autorisée par le système d'exploitation sur le socket Unix. Console utilise le compte connecté sur HTTP et WebSocket. Les chemins d'artefacts exécutables ne sont acceptés que via l'interface d'administration locale.

La topologie locale des applications reste dans le propriétaire. Les transports publics du backend se reconnectent lors d'une mise à jour. Les consommateurs externes directs de services applicatifs exposés sur l'ancien transport Netron du démon ne sont pas automatiquement redirigés vers le propriétaire ; validez ces intégrations avant d'activer l'exécution résidente.

`OMNITRON_HOME=/absolute/instance` sélectionne un répertoire d'état de démon isolé pour les tests ou pour une instance configurée séparément. Les conteneurs Console portent un nom spécifique à l'instance et une étiquette de propriété ; l'instance par défaut conserve `omnitron-nginx`. Un conteneur hérité doit prouver sa propriété via son montage de configuration avant de pouvoir être remplacé ou arrêté. L'arrêt d'une instance sur laquelle Console n'est pas activé ne supprime jamais un conteneur Console. Les chemins d'application et l'infrastructure de la pile ne sont pas remappés ; des écouteurs distincts et une configuration d'infrastructure distincte restent nécessaires. Ne modifiez pas la variable `HOME` du shell pour isoler un démon.

## Mettre à niveau une flotte de backends gérés {#upgrade-a-fleet-of-managed-backends}

Un contrôleur autonome peut distribuer et activer un backend Omnitron sur un maximum de 128 serveurs Linux distants enregistrés dotés d'une supervision systemd indépendante. Toutes les cibles doivent disposer d'une clé d'hôte SSH épinglée, d'un propriétaire d'exécution sain et d'un guardian annonçant `kernelHandoff@1`. Le contrôleur met à jour les serveurs dans l'ordre demandé et vérifie chaque passation avant de contacter le serveur suivant pour l'activation. Les processus applicatifs restent rattachés à leur propriétaire existant.

La planification de flotte exécute la commande habituelle `backend upgrade --check` du candidat sur chaque nœud. La CLI, Console et une mise à niveau locale utilisent donc les mêmes contrats de propriétaire, le même périmètre de base de données attesté et les mêmes règles de compatibilité de migration. Un worker autonome vérifie son registre SQLite ; un contrôleur ou un worker enrôlé vérifie également le registre PostgreSQL. Des métadonnées de somme de contrôle compatibles nécessitent un guardian capable de les vérifier. Les changements de schéma réels exigent toujours la transition de base de données distincte ; la flotte n'applique pas de migrations et ne contourne pas un refus du guardian. Le superviseur revalide les identités du candidat et de l'instance active lors de l'application du plan examiné.

Pour un guardian plus ancien, qualifiez sa transition sur Linux natif avant la fenêtre de maintenance. Exécutez la fixture du dépôt sur un hôte natif isolé ou utilisez le workflow **Qualifier une passation de backend géré** avec les commits complets de service et candidat ainsi que la version exacte de Node cible. La publication sur GitHub et npm n'est pas requise pour une qualification à partir de sources locales vérifiées. Le résultat doit identifier les artefacts exacts et les rôles d'exécution testés ; un test uniquement en conteneur ne qualifie pas la supervision native des services. Le test démarre une application, remplace le guardian, vérifie l'identité du propriétaire et exerce une mise à jour et un retour arrière du backend tout en contrôlant les requêtes et les journaux de l'application.
Le scénario natif complet met d'abord à niveau le guardian, puis vérifie le remplacement et le retour arrière du backend sous ce guardian, la reprise après plantage et le retour arrière du guardian avec un coordinateur interrompu. Le scénario distinct `--backend-only` conserve délibérément le guardian d'origine et ne qualifie que cette opération plus restreinte.

La même fixture native qualifie également un remplacement du propriétaire d'exécution avec `--owner-roundtrip`. Elle vérifie que l'empreinte examinée contient exactement son application de compteur privée et aucun conteneur lui appartenant, puis utilise l'arrêt de stack habituel lié au condensat. La même opération fonctionne avec l'ancien backend conservé et le candidat ; cette fixture ne qualifie pas l'extension distincte de rétention d'infrastructure. Elle confirme l'arrêt propre de l'ancien propriétaire, sélectionne le candidat via la CLI publique et redémarre des services OS de test uniques. La stack doit rester arrêtée jusqu'à un démarrage explicite. La fixture répète la séquence pour le retour arrière, compare exactement le journal de migration existant et vérifie que chaque processus de test enregistré s'est terminé. Le journal du producteur est comparé aux lignes de journaux SQLite durables à travers les deux changements de propriétaire : les horodatages et le texte multiligne doivent correspondre, sans pertes ni doublons. Chaque service Linux privé propriétaire/guardian est limité à 2 Gio de mémoire, un CPU et 128 tâches, y compris ses descendants.
Ce scénario nécessite une pause de l'application dans une installation réelle ; une passation de backend réussie ne qualifie pas le remplacement du propriétaire.

Le propriétaire d'exécution, le guardian et le backend actif peuvent utiliser trois environnements d'exécution différents. Observez chaque rôle indépendamment et qualifiez la combinaison exacte avec `--initial-guardian` et `--initial-backend` ; les deux prennent par défaut l'artefact du propriétaire lorsqu'ils sont omis. Le retour arrière restaure chaque rôle d'origine. Par exemple, depuis la racine du dépôt :

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Pour tester une stack de développement et une version applicative épinglée à travers le même remplacement de propriétaire, ajoutez `--application-sdk <installed-package>` et `--application-sdk-commit <full-sha>` à la commande. Récupérez le SHA depuis la version applicative examinée. Avant de créer les services, la fixture vérifie le nom du paquet installé, l'estampille de build propre et le commit. Le résultat enregistre le commit du framework applicatif aux côtés du commit et du hachage d'artefact du propriétaire d'exécution. Cela prend en charge un SDK applicatif publié indépendamment du contrôleur.

Utilisez des artefacts scellés jetables compilés pour l'hôte et sa version exacte de Node. La fixture utilise des données applicatives privées et des tâches launchd/systemd uniques. Linux requiert l'autorisation de créer ses services système isolés. La qualification GitHub native inclut le remplacement du propriétaire et le retour arrière avec les versions précédente et candidate sélectionnées ; un propriétaire actif versionné séparément nécessite toujours la vérification de sa combinaison exacte de rôles avant activation.

Pour un projet nécessitant un contrôleur MASTER, utilisez la même fixture avec `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Il s'agit d'un mode distinct de `--owner-roundtrip` et `--backend-only`. Le fichier JSON doit appartenir à l'utilisateur, être un fichier régulier en mode 0600 et contenir des valeurs explicites pour `port` et `httpPort`. Préparez une base de données PostgreSQL de bouclage distincte et transmettez son URL via `OMNITRON_DATABASE_URL`. Le scénario exporte `managedMasterScenario(context)`, utilise `context.createClient()` pour les services publics, enregistre ses PID enfants avec `context.track(...)` et ne retourne `{ success: true }` qu'une fois ses assertions réussies. La fixture commune gère le cycle de vie et le nettoyage natifs du propriétaire/guardian ; le scénario ne doit pas lancer un autre démon anonyme ni dupliquer les migrations. Les fixtures de bases de données ou de stockage externes restent à la charge de l'appelant. Une variable Unix explicite `DOCKER_HOST` est transmise à l'environnement d'exécution natif avec les sélecteurs de contexte/TLS Docker concurrents effacés.

Les fichiers d'unités OS de la fixture sont créés de manière exclusive et suivis par identité, contenu et permissions. Un plan guardian vérifié n'autorise que son remplacement exact ; le nettoyage refuse tout fichier substitué. Cela protège les services non liés même lorsque la configuration ou la transition est interrompue. Il s'agit d'outils de qualification isolés, et non d'un chemin alternatif d'activation en production.

Une sonde de disponibilité en échec enregistre sa phase de transition, les résultats et durées distincts HTTP et RPC du propriétaire, les identités de processus retournées ainsi que le délai de boucle d'événements de l'observateur. Inspectez `availability-probe-failed` dans la sortie d'exécution et `probe-failures.jsonl` dans le répertoire de fixture conservé. L'application signale également les écritures lentes des preuves de journaux attendues par la fixture. `availability-final` et le fichier conservé `availability-summary.json` conservent les compteurs de sondes même lorsqu'une phase ultérieure échoue. Le coordinateur interrompu conserve son stdout, son stderr et son erreur terminale dans `coordinator-result.json` ; son budget de point de contrôle de 180 secondes inclut la vérification complète de l'artefact. L'échec d'un processus enfant est signalé immédiatement plutôt que réessayé en tant que vérification de disponibilité. Les délais d'expiration des sondes HTTP et RPC restent inchangés. Un échec de disponibilité rejette tout de même la qualification même lorsque les transitions de cycle de vie réussissent ; la rétention complète des journaux fait l'objet d'une vérification distincte.
Utilisez la [procédure de transition du guardian](#updating-the-guardian) pour l'installation initiale unique. La passation de flotte ne commence qu'une fois que le guardian prend en charge le protocole. Le premier environnement d'exécution de gestion doit être installé via un chemin natif qualifié séparément, plutôt que de demander à un guardian plus ancien d'effectuer une passation de flotte non prise en charge.

### Publier le lot sur le contrôleur {#publish-the-batch-to-the-controller}

Compilez et qualifiez le même commit Git propre pour chaque architecture Linux distincte et chaque version exacte de Node présente dans la flotte. Importez les répertoires scellés sous le compte démon du contrôleur. Un pipeline de publication peut effectuer cette étape une fois par variante. Plusieurs serveurs peuvent réutiliser un même build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Le catalogue privé enregistre le commit source, la plateforme cible et la version de Node, le SHA-256 de l'environnement d'exécution, le SHA-256 de l'archive compressée et la taille en octets. Une importation répétée du même build est sûre. Un environnement d'exécution différent pour le même commit et la même cible impose de résoudre l'écart de build. L'éditeur peut admettre des architectures étrangères sans exécuter le binaire Node contenu. Seul l'éditeur local peut fournir des chemins du système de fichiers.

Le nœud récepteur valide les entrées de l'archive avant extraction et restaure les permissions de chaque fichier régulier validé avant de vérifier le hachage de l'environnement d'exécution scellé. Les bits d'exécution restent identiques même lorsque le service utilise `umask 077` ; le récepteur ne modifie pas le masque à l'échelle du processus. Les bits de mode spéciaux, les entrées accessibles en écriture par le groupe ou les autres utilisateurs, les liens pointant hors de la structure d'archive validée et les changements de propriétaire sont refusés. La distribution ne modifie pas l'environnement d'exécution sélectionné et ne démarre pas de backend.

### Distribuer, examiner et activer {#distribute-review-and-activate}

Pour un déploiement canari suivi de la production, remplacez le commit réel de 40 caractères et les noms des nœuds enregistrés. Sans argument de nœud, le contrôleur sélectionne tous les nœuds distants enregistrés par ordre de nom. Le contrôleur local dispose de sa propre procédure de passation.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Pour un lot qualifié dans une fenêtre planifiée, la distribution, la qualification et l'activation peuvent être demandées en une seule commande.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Avec `--stage`, le contrôleur fait correspondre chaque environnement d'exécution actif à une variante exacte du catalogue, le transfère via la connexion SSH enrôlée et demande à l'installation réceptrice de le vérifier et de le stocker. La mise en attente préserve la sélection active. Omettez `--stage` pour inspecter les builds déjà installés via `omnitron backend install <runtime>`. Une seule cible bloquée empêche l'activation de l'ensemble du plan. Un plan réussi enregistre l'artefact de retour arrière exact, le candidat, la révision de sélection actuelle, le PID du backend, le propriétaire et l'inventaire applicatif. Il lie également le condensat de configuration effectif ainsi que les identifiants et révisions exacts des opérations de sauvegarde. La CLI et Console affichent ces autorisations d'annulation avant l'application ; les archives de sauvegarde terminées sont conservées.

Dans Console, ouvrez **Nœuds → Mises à jour de backend gérées → Planifier une mise à jour**. Choisissez un commit du catalogue et sélectionnez les serveurs dans l'ordre du canari, ou choisissez explicitement **Tous les nœuds distants enregistrés**. Une sélection vide n'autorise pas l'ensemble de la flotte. Activez **Mettre en attente depuis le catalogue du contrôleur** si la distribution est requise. Examinez les résultats par serveur et choisissez **Appliquer le plan examiné**. Le paramètre `?rollout=<plan-id>` de l'URL Nœuds et `fleet rollout status <plan-id>` désignent la même opération persistée. La CLI et Console affichent l'état global du lot et le résultat de chaque cible. Si la préparation est bloquée, inspectez la cible concernée dans Console ou son champ `data.targets[].reason` dans `omnitron --json fleet rollout status <plan-id>`. La raison décrit la vérification en échec. Par exemple, si le guardian signale une opération en cours, inspectez cette opération avant de préparer un nouveau plan. Le reçu d'origine reste disponible sous son identifiant.

Le panneau avancé des paquets source de l'espace de travail signale une opération héritée distincte.
Après chaque passation réussie, le contrôleur vérifie la disponibilité de l'application et l'identité du propriétaire, puis passe au serveur suivant. Si votre procédure d'acceptation exige également l'avancement d'un repère de réplication, la réussite d'une transaction publique ou l'inspection du résultat par un opérateur, utilisez un plan dédié pour le canari. Effectuez cette vérification avant de soumettre un second plan pour les serveurs restants. Les sessions d'administration peuvent préparer, démarrer et réconcilier un déploiement. L'accès en lecture permet aux opérateurs et aux observateurs de suivre la progression. Chaque opération serveur revérifie l'autorité de l'administrateur initiateur.

Une rotation saine du pool peut modifier un PID ou un condensat d'inventaire après la qualification. Si la distribution n'a pas commencé, créez un nouveau plan et examinez ses nouvelles identités. Conservez le reçu d'origine à des fins d'audit. Un refus pour obsolescence ne prouve pas qu'une activation a eu lieu ni qu'un retour arrière s'est exécuté. Après la distribution, inspectez l'identifiant d'origine. Suivez une opération toujours en cours et réconciliez un résultat incertain avant de créer un autre plan.

La reprise automatique suit l'autorisation de contrôleur prouvée du successeur et préserve la configuration examinée. Sa liste d'annulation est vide : le retour arrière ne peut pas annuler les sauvegardes démarrées après l'examen initial. Une nouvelle tentative active doit se terminer avant que le retour arrière puisse se vider. Les plans historiques dépourvus d'admission de sauvegarde examinée restent lisibles, mais ne peuvent pas être activés ; préparez un nouveau plan pour le protocole actuel.

### Revenir en arrière sur un nœud accepté {#reverse-an-accepted-node}

Revenez en arrière sur une cible saine et acceptée avec succès à l'aide d'un nouvel identifiant de plan. Désignez exactement un nœud et utilisez son commit source complet précédent. Son environnement d'exécution conservé est déjà installé ; omettez donc `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspectez le JSON avant d'appliquer. Confirmez qu'il y a exactement une cible prête et que l'identité et le PID du propriétaire sont inchangés. Son champ `previous` doit correspondre à l'environnement d'exécution accepté. Son champ `candidate` doit correspondre au SHA-256 complet enregistré pour ce nœud dans le reçu initial. Le JSON expose les hachages complets.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Si l'état de disponibilité s'est dégradé, arrêtez les mises à jour ultérieures et inspectez la sélection, le propriétaire et l'inventaire. Réconciliez d'abord tout reçu incertain. La réconciliation observe le résultat sans l'inverser. Un plan de retour arrière refusé nécessite une procédure de reprise cloisonnée examinée séparément.

### Suivre un lot ou reprendre un transfert interrompu {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La planification renvoie un identifiant pendant que la qualification se poursuit. Avec `--apply`, la CLI attend la qualification avant de soumettre l'identité examinée. Utilisez `--json` pour l'automatisation et `--request-id <uuid>` lorsqu'un appelant a besoin d'une planification idempotente. Le même identifiant lie le commit demandé, la sélection des nœuds et le choix de mise en attente (staging). La fermeture d'un client après soumission laisse le travail accepté sur le contrôleur.

En cas d'échec d'activation, le contrôleur arrête la distribution vers les nœuds suivants et enregistre le résultat observé. Avant la distribution, un refus laisse l'instance en place intacte. Une cible `failed` peut décrire un environnement d'exécution d'origine, un PID et une révision de sélection inchangés. Une cible `rolled-back` exige une preuve d'activation suivie d'un retour à l'environnement d'exécution précédent épinglé. Le simple fait de constater l'artefact précédent ne prouve pas un retour arrière.

Un candidat confirmé dont la vérification de disponibilité a échoué peut être restitué lorsque le gardien vérifie toujours la propriété. Les nœuds ayant réussi précédemment conservent leurs versions acceptées. Un lot peut donc être `failed` alors qu'une cible antérieure est `succeeded` et que les cibles suivantes n'ont jamais été distribuées. La CLI et la Console conservent ces résultats par cible, y compris le résultat de réconciliation faisant autorité lorsqu'une lecture de suivi est indisponible.

Un reçu `uncertain` après distribution bloque tout nouveau déploiement jusqu'à ce que la réconciliation vérifie les preuves en direct. La réconciliation observe le nœud sans rejouer le transfert ni réparer une application défaillante. Si l'identité ne peut pas être prouvée, l'opération reste incertaine. Après avoir examiné un résultat terminal, créez un nouveau plan pour tous les nœuds restants.

Les clusters multi-contrôleurs élus nécessitent un cloisonnement (fencing) côté destinataire entre les leaders ; ce workflow refuse la distribution dans cette configuration. La mise à niveau du propriétaire d'exécution, le changement de version de Node ou l'application de modifications de schéma nécessitent chacun une transition qualifiée séparément. Le conteneur Console local suit la procédure de publication de son contrôleur.

### Préservation du fichier d'unité de service {#service-unit-file-preservation}

La reprise systemd préserve le propriétaire et les bits de permission du fichier de service examiné, y compris sous un umask de processus restrictif. Elle écrit un fichier régulier temporaire exclusif, le vide sur disque (flush), revérifie l'identité et le contenu d'origine, puis remplace atomiquement le fichier et vide son répertoire sur disque. Un lien symbolique sur l'un ou l'autre chemin ou une modification concurrente entraîne le refus du remplacement plutôt que de suivre le lien.
