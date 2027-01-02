---
id: "fr/omnitron/release-readiness"
slug: "/fr/docs/omnitron/release-readiness"
title: "Préparation à la publication"
description: "Plan ordonné d'implémentation et d'acceptation pour le plan de contrôle, l'exécution, la sécurité, Console et les intégrations de paquets."
locale: "fr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "05c065ab86797f86"
---

# Préparation à la publication {#release-readiness}

Cette page définit les jalons d'implémentation et d'acceptation. Il ne s'agit pas
d'un rapport d'état de publication en direct. Chaque jalon exige du code, des tests
adversariaux, de la documentation et une vérification sur paquets assemblés.
L'activation d'une installation nécessite son propre enregistrement validé. Suivez
séparément les états **implémenté**, **vérifié** et **activé** : un test réussi sur
les sources ne garantit pas que le parc en cours d'exécution a bien reçu un correctif.
Appuyez-vous sur le reçu de qualification du candidat et sur l'état de chaque
installation pour prendre ces décisions.

Le périmètre inclut les facteurs bloquants connus pour la publication ainsi que les
limitations produit précédemment identifiées. Ne reportez pas silencieusement un
élément en le requalifiant de fonctionnalité de feuille de route. Si une dépendance
externe empêche l'achèvement, consignez la dépendance exacte et maintenez la capacité
indisponible ou explicitement limitée tant que ses critères d'acceptation ne sont pas
satisfaits.

## Qualification npm finale {#final-npm-qualification}

Gelez un commit source et préparez son lot d'archives exact. Vérifiez les reçus avec `--status`. Réservez `--finish` au [responsable de publication autorisé](../community/contributing.md#release-process) sur le registre Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

La préparation compile et empaquette une seule fois, puis conserve les archives avant
de contrôler trois consommateurs npm indépendants : le runtime minimal, l'ensemble des
paquets publics réunis et Lumen seul. Chacun vérifie l'identité des archives installées
et exécute un audit ; le consommateur Lumen contrôle également le comportement SSR, MCP
et navigateur. `release.json` n'est écrit qu'après la réussite de l'acceptation et du
nettoyage. Un consommateur rejeté peut relancer l'acceptation sur le même producteur et
les mêmes octets d'archive ; toute modification des entrées ou tout endommagement des
archives empêche leur réutilisation.

`--status` et la publication vérifient l'inventaire des archives acceptées, les reçus
canoniques du producteur et d'acceptation, le commit source, la recette, la politique
et le fichier de verrouillage des dépendances. La publication ne répète ni les
compilations, ni les vérifications des consommateurs, ni le hachage de l'arborescence
du runtime. Le processus de publication peut utiliser une version de Node ou un
environnement différent de celui enregistré pour le producteur. Une acceptation
manquante, un nettoyage incomplet ou des preuves modifiées bloquent la publication.

La qualification du runtime est une opération distincte :

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Elle vérifie la préparation acceptée en tant que première compilation propre, effectue
une seconde compilation indépendante, et exige la CI ainsi qu'une
transition/restauration native sur les versions de Node configurées. La comparaison, la
CI et la qualification native s'exécutent simultanément et conservent leurs propres
preuves d'étape. Une étape en échec ou indisponible reste en échec ou indisponible ;
l'acceptation npm ne la remplace pas. Les mises à jour gérées du runtime exigent cette
qualification. Une qualification complète du runtime n'est pas un prérequis pour la
publication npm.

L'acceptation du runtime couvre également le contrat d'admission de l'installation cible :

1. L'admission de version à distance utilise le protocole vérifié du propriétaire
   résident et la cible Node exacte que l'installation utilisera. Une application figée
   possède son propre SDK ; l'égalité avec le commit Git du propriétaire ne constitue
   pas un contrat de compatibilité. Une identité manquante, un protocole de propriétaire
   non pris en charge, une fermeture incomplète ou une cible différente doit entraîner
   le refus de la livraison. Voir [admission de version](./releases.md).
2. Les vérifications du compilateur et du linter couvrent le code de production ainsi
   que toutes les fixtures de test. Les tests serveur d'Omnitron héritent de ses
   options backend strictes ; les tests de Console utilisent sa configuration navigateur.
   Les deux font partie de la vérification de types normale de l'espace de travail.
3. La qualification native livre une application compilée avec le SDK candidat via le
   propriétaire d'exécution précédent, vérifie son graphe de dépendances privé, réutilise
   l'installation vérifiée et restaure l'application conservée. Une version de contrôleur
   identique ne suffit pas à prouver la compatibilité de l'application. Consignez
   l'acceptation de la CLI et de Console séparément des fixtures isolées.

Ne réutilisez pas un résultat concluant d'un commit antérieur comme preuve pour le
commit sélectionné. La préparation et la publication n'activent pas le parc. Toute pause
en production requise nécessite au préalable un plan explicite de transition, de
vérification et de restauration.

Pour un export SDK par un mainteneur, exécutez le jalon de reproductibilité depuis le dépôt source :

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Cette commande autonome exécute l'installation figée ordinaire et la compilation complète
dans deux extractions indépendantes, puis compare à la fois le runtime scellé et chaque
archive de paquet normalisée. Un résultat réussi contient `runtime/`,
`sdk/framework-manifest.json`, les archives du SDK et `QUALIFICATION.json`. Considérez
le reçu de qualification comme le marqueur d'achèvement ; un répertoire partiel ne
constitue pas un export accepté. Sans `--revision`, le commit sélectionné est `HEAD`.

Le [workflow de publication des mainteneurs](../community/contributing.md#release-process)
réutilise la préparation acceptée comme première compilation de reproductibilité, tandis
que la commande autonome réalise les deux à partir de zéro. Exportez depuis les archives
vérifiées. Un état Git propre ne rend pas un répertoire de compilation existant
canonique : la publication de Console conserve d'anciennes ressources hachées afin que
les onglets ouverts puissent continuer à charger leurs fragments. Ces générations
servies n'ont pas leur place dans une nouvelle archive SDK. Ne remplacez pas des
archives de préparation scellées par un empaquetage ultérieur d'une copie de travail.

## Invariants {#invariants}

- Un projet possède plusieurs environnements/stacks ; une allocation identifie son
  projet, sa stack, sa charge de travail, sa révision et son incarnation de nœud. Les
  noms d'affichage et les adresses réseau n'établissent pas la propriété.
- Kysera gère les primitives de base de données et la mécanique de migration ; Titan
  fournit le cycle de vie réutilisable, les politiques, les contrats et l'intégration ;
  Omnitron gère l'intention d'infrastructure et les opérations. Xec gère l'exécution et
  SSH ; Prism gère l'interaction réutilisable.
- La CLI, Console et les agents utilisent les mêmes contrats serveur, permissions,
  journaux d'opérations et motifs de diagnostic. Les clients ne décident jamais si une
  opération est sûre.
- Chaque mutation est admise au regard de l'autorité actuelle et des ressources exactes.
  Un délai d'attente dépassé signifie un résultat inconnu jusqu'à réconciliation, ni un
  succès ni une autorisation de rejouer l'opération.
- Les applications en cours d'exécution, les expériences épinglées, les données et les
  preuves historiques survivent aux mises à niveau de développement et du backend. Le
  remplacement du propriétaire de processus nécessite un plan de pause et de
  restauration validé. Les compilations depuis les sources utilisent des sorties
  isolées.
- Les fonctionnalités optionnelles restent importables indépendamment. Un démon de base
  ne nécessite ni SDK d'agent, ni éditeur navigateur, ni compte cloud, ni service de
  consensus.

## Jalons de livraison ordonnés {#ordered-delivery-gates}

| Jalon | Frontière d'implémentation et d'architecture | Preuves d'acceptation | Dépend de |
| --- | --- | --- | --- |
| G00 — Base de référence | Inventorier les révisions sources, les artefacts actifs, les propriétaires, les PID et heures de démarrage des applications, le schéma de base de données, les reçus de réplication et l'environnement d'expérimentation figé. Établir un environnement de test isolé reproductible et des fixtures de défaillance. | Inventaire avant/après, artefacts de retour arrière immuables, aucun remplacement de dépendance à chaud pendant le développement. | — |
| G01 — Autorité du cluster | Supprimer l'autorité d'élection anonyme ; lier l'identité machine aux opérations autorisées. Remplacer les hypothèses de leadership volatil par une coordination durable, une sémantique d'échec explicite et du fencing. Rejeter toute publication réseau non sécurisée utilisant des identifiants d'administrateur pré-remplis. Indiquer exactement la disponibilité de base de données et de coordination requise par le cluster. | Tests d'identité falsifiée, de rejeu, d'époque obsolète, de redémarrage, de contrôleurs concurrents, de partition, de perte de base de données et de réponse retardée. Aucun leadership ni effet n'est admis en cas d'autorité incertaine. | G00 |
| G02 — Cycle de vie des stacks | Arrêt confirmé par le nœud avec appartenance exacte projet/stack/allocation, sérialisation et identité d'opération durable. Préserver l'observation distante et l'infrastructure en cas d'échec partiel. Gérer les tentatives, les réponses perdues, les nœuds injoignables et les identités de déploiement héritées sans arrêter une autre stack. | Tests multi-nœuds avec un nœud injoignable, échec d'arrêt, incarnation obsolète, redémarrage du contrôleur et requête répétée. La CLI et la Console s'accordent sur les états arrêté, partiel et inconnu. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` détient l'implémentation de protocole auditée dérivée de `ssh2`, son attribution MIT, les contrats clients, SFTP et les baux de connexion. Xec Core adapte ce paquet à l'exécution de commandes ; les applications n'ajoutent pas d'autre client SSH ni de politique de protocole. Auditer les défauts en amont et le fork maintenu ; vérifier la confiance, le streaming, le PTY et le redimensionnement, la redirection de ports, l'annulation et les échéances. Les types publics et le protocole doivent s'installer et fonctionner à partir des mêmes archives. | Fixtures d'interopérabilité OpenSSH indépendantes ; authentification par mot de passe/clé/agent ; discordance de clé d'hôte ; transfert Unicode/binaire ; canaux parallèles ; contre-pression ; transfert interrompu ; libération des tunnels ; aucune fuite de processus, de descripteurs ou de secrets. Les vérifications de frontières de dépendances distinguent les imports directs des entrées transitives du fichier de verrouillage. Reproduire les signalements amont pertinents et consigner les mesures d'atténuation. | G00 ; G02 avant l'activation sur le parc |
| G04 — Politique d'accès partagée | Finaliser les autorisations ciblées par ressource, les rôles personnalisés, le refus explicite, les plafonds de délégation, la révocation de session et la suspension de compte dans la couche de politique partagée. Séparer les identités humaines, de service et d'agent ; les identifiants machine privilégiés ne peuvent pas devenir une délégation utilisateur. Concevoir le MFA/SSO comme des adaptateurs d'identité optionnels avec enrôlement et récupération testés. | Même matrice d'autorisation/refus via HTTP, Netron, CLI et Console ; isolation inter-projets ; révocation en direct ; tests d'élévation de privilèges et de session obsolète ; tests d'intégration applicative. | G01 |
| G05 — Transaction de publication | Découvrir tous les espaces de travail publiables ; valider les exports et l'ordre des dépendances. Rendre le mode simulation en lecture seule, les tags de préversion exacts, les modifications git ciblées, la poussée des tags exacte, et la publication partielle reprenable sans écraser les versions déjà publiées. Réparer les points d'entrée de publication manquants. | Registre bac à sable et dépôts distants git couvrant une publication interrompue, une version existante, un tag divergent, un arbre de travail modifié, une relance et une préversion ; l'inventaire des paquets ne comporte aucune omission. La publication reste une action opérateur distincte. | G00 |
| G06 — Intégration du registre | Publier des artefacts Xec/Kysera vérifiés, consommer les versions du registre dans Omnitron et les manifestes applicatifs, et supprimer les chemins frères ou surcharges locales au moment de la publication. Préserver les espaces de travail de développement intentionnels en tant que mode explicite. Maintenir les migrations accessibles via la façade d'Omnitron. | Installation, compilation et tests propres à partir d'archives tar avec les dépôts frères indisponibles ; cohérence entre manifestes et fichiers de verrouillage ; vérifications de fermeture d'exécution et de migration pour chaque application. | G03, G04, G05 |
| G07 — Contrôles qualité obligatoires | Corriger les erreurs de lint et de typage, les fixtures obsolètes et les commandes de test qui masquent les échecs. Exiger dans la CI le lint, le compilateur, des tests unitaires, d'intégration et de sécurité pertinents, ainsi que la vérification des exports de paquets, de la documentation et de l'installation propre. Isoler les fixtures de service et préserver l'échec d'origine lors du nettoyage. | Les tests en échec font échouer la CI ; les fixtures requises indisponibles échouent clairement ; la matrice Node et plateformes prise en charge passe ; le site web se compile avec vérification des liens et du contenu. | G01–G06 ; étendre à chaque jalon ultérieur |
| G08 — Diagnostics durables | Finaliser les acquittements de journaux, métriques et audits, les files bornées, la signalisation d'échec et les budgets de requête. Préserver les horodatages exacts et les frontières multilignes, les identités de déduplication et les lacunes historiques explicites. Ajouter des curseurs reprenables et un adaptateur de notification Titan avec livraison durable, tentatives et visibilité sur les lettres mortes. | Tests de plantage, délai d'expiration, rejeu et charge, réconciliation de la source à la base de données, consommation bornée de mémoire et de stockage, codes de diagnostic identiques dans la CLI et la Console. Les effets sensibles disposent d'une preuve d'audit durable ou sont refusés. | G01, G02, G04 |
| G09 — Topologie canonique | Compléter les modèles d'environnement, d'allocation, de liaison de ressources et de routage, incluant Docker, bare-metal, multi-nœud et les contrats de service inter-projets isolés. Étendre l'éditeur de topologie et le modèle de lecture existants ; ne pas introduire de registre de projets parallèle. | Configuration portable aller-retour sans perte ; appartenance sans ambiguïté ; arêtes de dépendance issues de preuves déclarées et observées ; distinction entre preuves obsolètes et manquantes ; éditeur accessible sur écrans étroits et larges. | G02, G04, G08 |
| G10 — Opérations durables et reprise | Réutiliser un cycle de vie unique et persisté (planification, admission, exécution, vérification) pour le déploiement, la migration, le remplacement et la mise à l'échelle. Ajouter le fencing d'incarnation de nœud, les réservations de capacité, les domaines de défaillance, les pools de réserve, les budgets de disponibilité et la compensation. La reprise avec état nécessite un contrat de données et de fencing spécifique au fournisseur. | Plantage du contrôleur à chaque transition ; livraison dupliquée ; perte de nœud ; capacité épuisée ; propriétaire obsolète ; remplacement sans état sûr ; exercices de reprise avec état et de retour arrière spécifiques au fournisseur. Aucun rejeu aveugle ni basculement automatique des données. | G01, G02, G08, G09 |
| G11 — Automatisation Xec | Stocker les révisions exécutables et les entrées immuables, exposer la validation, la progression et la sortie, et ajouter la planification durable ainsi que l'admission des webhooks. Séparer le travail redémarrable des effets nécessitant une réconciliation. L'exécution non fiable utilise une véritable frontière d'isolation avec des budgets de ressources et de secrets. | Parité CLI/Console ; rejet des artefacts altérés ; comportement d'annulation et de redémarrage ; déduplication des déclencheurs ; limites d'évasion du bac à sable ; sortie et consommation de ressources bornées. | G03, G04, G08, G10 |
| G12 — Adaptateurs d'agents | Les adaptateurs SDK fournisseurs optionnels utilisent les mêmes identités déléguées et contrats d'opérations audités. Prendre en charge l'analyse des journaux, métriques, topologies et alertes avant toute exécution privilégiée. Résoudre l'authentification par abonnement ou API à partir des contrats fournisseurs pris en charge, sans hériter des jetons administrateur. | Application côté serveur des limites par outil, ressource, durée et budget ; les autorisations révoquées bloquent les effets ultérieurs ; approbation exacte du plan ; audit reproductible ; aucun contournement arbitraire par terminal. | G04, G08, G10, G11 |
| G13 — Fichiers et terminal | Préserver le modèle à deux ou plusieurs panneaux tout en ajoutant des flux de transfert Netron efficaces, des copies nœud à nœud reprenables, des vérifications de conflit et de version, des aperçus bornés et une édition sûre. Finaliser le retour d'état du cycle de vie SSH ainsi que la récupération et le rattachement de session explicitement autorisés. | Copie et édition sur nœud réel avec changements de permissions, annulation, reconnexion, transfert partiel et édition concurrente ; tests d'évasion par chemin ou lien symbolique ; appartenance et expiration de session ; vérification au clavier et sur format mobile. | G03, G04, G08 |
| G14 — Cohérence produit de la Console | Appliquer un modèle d'interaction Prism unique à la navigation, aux tableaux, filtres, menus, boîtes de dialogue, journaux, topologies, métriques, fichiers et SSH. L'acquittement immédiat, la progression des opérations, les actions réessayer/annuler et les erreurs exploitables partagent l'état du backend. Cibler les commandes clavier sans piéger le focus ; exposer des raccourcis découvrables. Réduire les paquets initiaux selon les frontières fonctionnelles. | Parcours navigateur pour les portées administrateur, opérateur, lecteur et personnalisée, utilisation exclusivement au clavier, restauration du focus, libellés pour lecteurs d'écran, fenêtres étroites et larges, reconnexion et opérations lentes ou défaillantes ; budgets de taille de bundle et de rendu mesurés. | G02, G04, G08–G13 |
| G15 — Acceptation coordonnée | Construire des candidats scellés, vérifier l'expansion et le retour arrière des migrations, activer le backend sans changer les propriétaires d'applications lorsque c'est possible, puis valider les applications et les interfaces publiques. Publier la documentation complète des paquets, des API et d'exploitation ainsi que les notes de version en indiquant exactement les limites restantes. | Suite complète d'installation propre, compilation du site web, vérifications des rôles, du SSH, des fichiers et des déploiements via la CLI et la Console réelles, identités applicatives stables, réconciliation de la réplication et des reçus, artefacts d'expérimentation protégés inchangés. | G00–G14 |

G05 peut être préparé tant qu'aucune modification d'exécution active n'est en attente. G07 s'enrichit à chaque
jalon implémenté ; il n'est pas reporté à la fin. L'avancement s'effectue par petits
commits vérifiables. Les versions des paquets ne deviennent des versions candidates qu'une fois que leur
exécution, leurs types publics et leurs artefacts empaquetés respectent les mêmes contrats. La compatibilité du SDK
exige également une mise à niveau et un retour arrière d'application via le même propriétaire résident,
y compris pour une installation de développement dont le chemin d'amorçage reste inchangé. Consignez
la capacité du propriétaire `applicationRuntimeResolution: 1` séparément de la version
du backend. Un démarrage avec un nouveau propriétaire et des imports dans un shell neuf ne qualifient pas cette transition.

## Contrat d'activation et de retour arrière {#activation-and-rollback-contract}

Chaque enregistrement d'activation nomme les condensats actuel et candidat, les processus concernés,
les modifications de configuration et de schéma, les commandes exactes, le délai de disponibilité, les sondes d'acceptation,
le déclencheur de retour arrière et les commandes de retour arrière. Effectuez des sauvegardes avant le basculement et vérifiez
l'artefact de retour arrière avant de demander une pause. Ne traitez pas un transfert limité au backend comme
une autorisation de remplacer un propriétaire d'exécution ou de redémarrer les applications.

Les modifications additives compatibles du schéma restent en place lors d'un retour arrière binaire ; un retour arrière destructif
du schéma nécessite une décision distincte de récupération de données. Vérifiez les anciens
et nouveaux binaires pris en charge vis-à-vis du schéma étendu. Pour les modifications de cycle de vie à distance, maintenez
l'observation et la reprise disponibles même si un nœud ne peut pas confirmer un effet.

L'enregistrement de version doit distinguer les échecs, l'attente de disponibilité d'un domaine et
l'indisponibilité des preuves. Il ne doit pas déclarer le succès à partir d'un voyant de processus vert,
masquer un avertissement en abaissant son seuil, ni déduire qu'un processus injoignable s'est
arrêté. Les identités d'expérimentation existantes et les lacunes historiques restent intactes.

### Déployer un groupe de modifications {#roll-out-a-group-of-changes}

Sélectionnez un commit source propre pour le lot et attendez son exécution CI. Compilez pour
chaque OS, architecture et environnement d'exécution Node cibles. Consignez séparément les révisions actuelles du backend,
du propriétaire de processus et de la Console, ainsi que l'identité et l'état de santé
de l'application. Un transfert du backend peut faire avancer le contrôleur tandis que le propriétaire
existant continue d'exécuter les applications.

Mettez d'abord à jour un nœud de test. Avant de passer au nœud suivant, vérifiez le RPC
authentifié, la progression des acquittements de réplication, la livraison d'un nouvel enregistrement de journal et
l'état de santé de l'application par rapport à la base de référence. Sur un contrôleur qui sert la Console,
vérifiez également la version publiée des ressources et testez l'interface utilisateur concernée. Si une nouvelle
fonctionnalité exige un autre propriétaire ou un redémarrage de la Console, documentez ses processus
concernés, critères d'arrêt, artefact de retour arrière et budget de reprise avant d'ouvrir
cette fenêtre d'intervention. Consignez la dernière révision acceptée pour chaque composant et chaque nœud.

## Contrat de documentation {#documentation-contract}

Mettez à jour la documentation de la couche propriétaire en même temps que le code :
Xec pour l'exécution, Kysera pour les primitives de base de données, Titan pour
l'intégration réutilisable, Omnitron pour les opérations et la Console, et les dépôts
applicatifs pour le comportement propre au domaine. Fournissez d'abord un court chemin
fonctionnel, puis la configuration, la sémantique de panne et de reprise, les
permissions et des exemples. La documentation publique du framework utilise des projets
d'exemple génériques ; les détails de déploiement privés relèvent des preuves opérateur
hors du paquet.

L'architecture détaillée reste dans [Plan de contrôle résilient](./resilient-control-plane.md).
Ce plan fournit l'ordre de livraison et les jalons d'acceptation, et non une architecture concurrente.


## Preuves d'implémentation actuelles {#current-implementation-evidence}

La CI compare les artefacts de version à partir de deux extractions indépendantes.
Omnitron 0.4.47 utilise les contrats publiés de Xec `^0.13.11` pour l'inspection et
la terminaison durables des ressources d'exécution, la production de versions conservées
et l'API distincte `@xec-sh/ssh` (`scripts/ci/workspace-build.mjs` vérifiant les graphes
de tâches Turbo et les condensats d'entrée, et Xec validant les source maps autonomes
dans les archives de version empaquetées). Le fichier de verrouillage validé dans le
dépôt enregistre les versions résolues et leur intégrité. La préparation de version
vérifie à la fois les déclarations et les versions installées avant de modifier les
versions ou de lancer le build. La qualification vérifie les archives réelles et le
graphe de dépendances installé ; le reçu d'une version antérieure ne qualifie pas un
candidat modifié. Le chemin de livraison npm est le suivant :

1. Publier et vérifier les paquets Xec qui fournissent ces contrats.
2. Générer le véritable fichier de verrouillage du registre et vérifier une installation
   figée d'Omnitron. Les alias de source utilisés dans les tests isolés ne satisfont pas
   ce jalon.
3. Préparer le lot d'archives scellées d'Omnitron et vérifier ses consommateurs npm exacts.
   Ne publier qu'après confirmation de l'acceptation, du nettoyage et des reçus canoniques.
4. Qualifier les consommateurs de documentation par rapport aux versions publiées de
   Lumen et Prism.

Avant de mettre à jour un runtime géré, exécutez séparément la comparaison de builds
indépendants, la CI et la transition/restauration native sur les versions de Node
sélectionnées. Réutilisez les preuves uniquement via le contrat d'identité d'entrée
vérifié de la recette, puis appliquez le plan de transition et de restauration revu
de l'installation. La qualification peut s'exécuter en parallèle de la livraison npm ;
la publication ne certifie pas sa réussite.

Il s'agit d'exigences de dépendance et d'acceptation, et non d'une affirmation en
production qu'un candidat sélectionné est publié, qualifié pour des changements de
runtime ou actif.

Exécutez `pnpm audit --audit-level low` pour vérifier les dépendances d'exécution et
de développement, ainsi que `pnpm check:packages` pour contrôler chaque export public
dans les archives empaquetées. La CI et la préparation de version installent en plus
les archives réelles dans un consommateur npm indépendant et auditent ses dépendances
de production : les surcharges de l'espace de travail ne protègent pas un consommateur
publié. KB publie son arbre de dépendances d'extraction testé à l'aide de dépendances
groupées npm standard. L'admission du framework vérifie l'identité, les fichiers et
les arcs de dépendance déclarés de chaque paquet inclus, tant dans l'installation npm
qu'une fois le graphe applicatif portable matérialisé. Les paquets groupés non déclarés,
les fichiers altérés, les dépendances manquantes et les liens d'archive restent des
motifs de refus.
Chaque cible requiert toujours sa propre identité d'exécution, sa preuve de lancement
et son journal de déploiement.

G09 et G14 incluent une vérification sous Chromium du composant de topologie en
production et de son worker de routage. Exécutez `pnpm --filter @omnitron/console test:browser`
après avoir installé Playwright Chromium. Le jeu de test exerce les services partagés
à 320, 768 et 1440 pixels CSS. Tous les liens déclarés doivent être rendus, les
dimensions du panneau et de l'inspecteur doivent tenir dans l'espace disponible, et
les positions modifiées au pointeur ou au clavier doivent survivre au rechargement.
Sur une installation en cours d'exécution, comparez également le nombre de liens rendus
avec l'inventaire et ouvrez une connexion pour inspecter sa preuve. Consultez les
[contrôles de topologie](./console.md#topology).

Pour la [vue Système](./console.md#system), lisez un instantané récent sur chaque
nœud rapporteur, puis comparez son nom d'hôte et le PID de son démon avec la même
cible sélectionnée via le contrôleur en CLI et dans la Console. La CI vérifie qu'une
identité machine peut signaler son propre hôte et ne peut pas utiliser la méthode
destinée aux utilisateurs pour relayer une requête vers un nœud tiers.

Les tests d'acceptation HTTP du démon vérifient la vivacité et la disponibilité publiques, les erreurs d'authentification pour les cinq RPC Health détaillées, ainsi que l'accès en lecture humain et machine. Les tests de réplication utilisent un véritable pair TCP exposant une boîte d'envoi non protégée et vérifient que le contrôleur le rejette. L'acquittement réservé aux machines et la réconciliation administrative disposent de tests distincts. Les tests de reprise du WAL couvrent la perte d'acquittements, les réponses partielles, les erreurs disque et l'éviction pour capacité.

G05 utilise les opérations de publication de Xec pour la découverte de l'espace de
travail, la préparation d'archives immuables, la vérification des étiquettes et la
réconciliation avec le registre. La CI simule une publication interrompue, une reprise,
un condensat en conflit, un canal RC et une étiquette non liée face à des points de
terminaison Git et npm isolés. Consultez la
[procédure de publication des mainteneurs](../community/contributing.md#release-process).

G01 et G02 implémentent l'admission signée par le destinataire pour les arrêts de piles
gérées et la reprise des versions applicatives conservées. PostgreSQL identifie le
leader actuel et SQLite conserve l'époque la plus élevée de chaque destinataire.
Le test de prise de contrôle transfère le leadership après l'étape applicative et
vérifie que l'ancien contrôleur ne peut pas retirer l'infrastructure, même après
recréation du destinataire. Les méthodes du protocole de nœud exigent une identité
machine. Le transfert de leadership exige un administrateur. La CLI et la Console
affichent le nœud, l'époque et le résultat du reçu.
L'acceptation de la reprise transfère un véritable bail PostgreSQL entre des lancements
applicatifs consécutifs et vérifie que l'ancien contrôleur ne peut pas distribuer le
suivant. Les tests du propriétaire exercent de vrais processus et de véritables preuves
de version. L'activation de la flotte et l'acceptation de bout en bout en production
constituent des jalons distincts. Les allocations antérieures requièrent une preuve
explicite de propriété. Le provisionnement, le routage et la reprise avec état
nécessitent toujours un cloisonnement spécifique à chaque opération.

Le candidat Xec 0.13 de G03 déplace l'implémentation du protocole dans `@xec-sh/ssh`.
Il s'agit d'un fork maintenu en propre dérivé de `ssh2`, conservant l'attribution MIT
d'origine ; ce n'est pas un protocole SSH nouvellement inventé. Le paquet gère
l'authentification, la vérification d'hôte, les canaux, le SFTP, la redirection et les
baux de connexion. Core gère l'adaptation d'exécution et traduit les défaillances
distantes dans son contrat de résultat commun. Les applications SSH directes importent
le paquet partagé ; l'automatisation Omnitron utilise l'adaptateur de Core et son pilote
de terminal utilise `SSHClient`.

La politique de confiance et d'authentification fait partie intégrante de l'identité de
connexion. Une connexion issue du pool revalide la confiance avant tout nouvel emprunt ;
un refus de confiance empêche tout nouveau travail sans interrompre silencieusement un
autre bail actif. La vérification stricte de l'hôte est activée par défaut. Les
commandes, les écouteurs redirigés et les transferts conservent leurs propres limites
de requête et leur annulation. Une fois une commande expédiée, une perte de transport
peut laisser son résultat inconnu ; l'annulation ne prouve pas que le processus distant
s'est arrêté et n'autorise jamais de rejeu automatique. Les tunnels actifs conservent
leurs baux malgré les délais d'inactivité et de durée de vie. Le nettoyage normal
reprend après la libération, et les erreurs de nettoyage restent observables par le
propriétaire.

Les tests sur pair indépendant et sur artefact installé du paquet couvrent les paquets
malformés, le débordement de la fenêtre de réception, les écritures mises en tampon lors
de la fermeture du canal, les écritures ChaCha imbriquées, la gestion des réponses et de
la fermeture SFTP, l'authentification, la confiance des clés d'hôte et le nettoyage borné.
La réussite des tests sur les sources constitue une preuve pour ces entrées sources ; elle
n'établit pas l'acceptation des futures archives npm. G03 et G06 exigent les mêmes tests
et imports de consommateurs publics sur la clôture de paquets Core/SSH sélectionnée, sans
qu'aucun alias de source voisin ne supplée un contrat manquant. Après activation,
consignez la version en cours d'exécution et répétez les vérifications de rôle, de clé
d'hôte et de session via la CLI et la Console sur les nœuds cibles.
