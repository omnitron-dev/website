---
id: "fr/omnitron/release-readiness"
slug: "/fr/docs/omnitron/release-readiness"
title: "Préparation à la publication"
description: "Plan ordonné d'implémentation et de recette pour le plan de contrôle, l'exécution, la sécurité, la Console et les intégrations de paquets."
locale: "fr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "27e53cd9bdc8cea6"
---

# Préparation à la publication {#release-readiness}

Cette page définit les jalons d'implémentation et de recette. Il ne s'agit pas
d'un rapport d'état des publications en direct. Chaque jalon exige du code,
des tests adversariaux, de la documentation et une vérification sous forme de
paquets. L'activation d'une installation nécessite son propre enregistrement
validé. Suivez séparément les états **implémenté**, **vérifié** et **activé** :
un test réussi sur le code source n'établit pas que le parc en cours d'exécution
a reçu un correctif. Appuyez-vous sur le reçu de qualification du candidat et
sur l'état de chaque installation pour prendre ces décisions.

Le périmètre inclut les facteurs bloquants connus pour la publication ainsi que
les limitations produit précédemment identifiées. Ne reportez pas silencieusement
un élément en le renommant fonctionnalité de feuille de route. Si une dépendance
externe empêche l'achèvement, consignez la dépendance exacte et maintenez la
capacité indisponible ou explicitement limitée jusqu'à ce que ses critères
d'acceptation soient satisfaits.

## Qualification npm finale {#final-npm-qualification}

Figez un commit source et préparez son lot d'archives exact. Vérifiez les reçus avec `--status`. Réservez `--finish` à l'[éditeur autorisé](../community/contributing.md#release-process) sur le registre Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Les artefacts de publication volumineux de GitHub Actions (`8–160 MiB` sur
`github.com`) sont diffusés via une seule requête GET native bornée de
l'archive ZIP lors de la qualification Linux, en ne basculant sur des plages
d'octets de `1 MiB` réparties sur jusqu'à `6` travailleurs concurrents (délai
d'expiration de `300 s` par requête) que si le GET échoue avant l'arrivée des
premiers octets. Les plages vérifiées restent en mémoire, la concurrence est
divisée par deux jusqu'à `2` au fil des nouvelles tentatives lors d'erreurs
transitoires `GET failed`, et une plage isolée bloquée se termine en deux
sous-plages sans rejouer les téléchargements déjà vérifiés. Passez
`--native-archive <file>` à `xec update fetch` ou `xec host-operator` pour
réutiliser un ZIP privé vérifié après un échec de transfert (en revérifiant
indépendamment l'identifiant d'exécution et le SHA-256). Les tâches CI en échec
sont signalées explicitement lors de la préparation des archives, et le
destinataire vérifie le SHA-256 complet du ZIP ainsi que la liste blanche exacte
des fichiers prévus avant d'écrire les fichiers en mode `0600` dans une zone de
transit en mode `0700`.

La préparation compile et empaquette une seule fois, puis conserve les archives
avant de vérifier trois consommateurs npm indépendants : le runtime minimal,
l'ensemble des paquets publics réunis et Lumen seul. Chacun vérifie les
identités des archives installées et exécute un audit ; le consommateur Lumen
contrôle également le SSR, MCP et le comportement navigateur. `release.json`
n'est écrit qu'après la réussite de la recette et du nettoyage. Un consommateur
rejeté peut retenter la recette avec le même producteur et les mêmes octets
d'archive ; des entrées modifiées ou des archives endommagées interdisent toute
réutilisation.

`--status` et la publication vérifient l'inventaire des archives acceptées, les
reçus canoniques du producteur et de la recette, le commit source, la recette
d'assemblage, la politique et le fichier de verrouillage des dépendances. La
publication ne répète ni les compilations, ni les vérifications des
consommateurs, ni le hachage de l'arborescence d'exécution. Le processus de
publication peut utiliser une version de Node ou un environnement différent de
celui du producteur enregistré. Une recette manquante, un nettoyage incomplet ou
une preuve modifiée bloque la publication.

La qualification du runtime est une opération distincte :

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Elle vérifie la préparation acceptée en tant que première compilation propre,
effectue une seconde compilation indépendante et exige la CI ainsi que la
transition et le retour arrière natifs sur les versions de Node configurées. La
comparaison, la CI et la qualification native s'exécutent simultanément et
conservent chacune les preuves de leur étape. Une étape en échec ou
indisponible reste en échec ou indisponible ; la recette npm ne s'y substitue
pas. Les mises à jour gérées du runtime exigent cette qualification. Une
qualification complète du runtime n'est pas un prérequis à la publication npm.

La recette du runtime couvre également le contrat d'admission de l'installation cible :

1. L'admission d'une publication distante utilise le protocole vérifié du
   propriétaire résident et la cible Node exacte que cette installation utilisera.
   Une application figée possède son propre SDK ; l'égalité avec le commit Git
   du propriétaire ne constitue pas un contrat de compatibilité. Une identité
   manquante, un protocole propriétaire non pris en charge, une fermeture
   incomplète ou une cible différente doit entraîner le refus de la livraison.
   Voir [admission des publications](./releases.md).
2. Les vérifications du compilateur et du linter couvrent le code de production
   et toutes les fixtures de test. Les tests serveur d'Omnitron héritent de ses
   options backend strictes ; les tests Console utilisent sa configuration
   navigateur. Les deux font partie de la vérification de types normale de
   l'espace de travail.
3. La qualification native déploie une application compilée avec le SDK candidat
   via le propriétaire d'exécution précédent, vérifie son graphe de dépendances
   privé, réutilise l'installation vérifiée et restaure l'application conservée.
   Une version correspondante du contrôleur ne suffit pas à elle seule à prouver
   la compatibilité de l'application. Consignez la recette de la CLI et de la
   Console séparément des fixtures isolées.

Ne réutilisez pas un résultat réussi d'un commit antérieur comme preuve pour le
commit sélectionné. La préparation et la publication n'activent pas le parc.
Toute pause en production requise nécessite d'abord un plan explicite de
transition, de vérification et de retour arrière.

Pour un export SDK de mainteneur, exécutez le jalon de reproductibilité depuis le dépôt source :

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Cette commande autonome exécute l'installation figée ordinaire et la compilation
complète dans deux copies de travail indépendantes, puis compare à la fois le
runtime scellé et chaque archive de paquet normalisée. Une sortie réussie
contient `runtime/`, `sdk/framework-manifest.json`, les archives du SDK et
`QUALIFICATION.json`. Considérez le reçu de qualification comme le marqueur
d'achèvement ; un répertoire partiel ne constitue pas un export accepté. Sans
`--revision`, le commit sélectionné est `HEAD`.

Le [workflow de publication du mainteneur](../community/contributing.md#release-process)
réutilise la préparation acceptée comme première compilation de reproductibilité,
tandis que la commande autonome génère les deux à partir de zéro. Exportez
depuis les archives vérifiées. Un état Git propre ne rend pas un répertoire de
compilation existant canonique : la publication de la Console conserve les
anciennes ressources hachées afin que les onglets ouverts puissent continuer à
charger leurs fragments. Ces générations servies n'ont pas leur place dans une
nouvelle archive SDK. Ne remplacez pas des archives de préparation scellées par
un empaquetage ultérieur d'une copie de travail.

## Invariants {#invariants}

- Un projet possède plusieurs environnements/piles ; une allocation identifie
  son projet, sa pile, sa charge de travail, sa révision et son incarnation de
  nœud. Les noms d'affichage et les adresses réseau n'établissent pas la
  propriété.
- Kysera gère les primitives de base de données et la mécanique de migration ;
  Titan fournit le cycle de vie, les politiques, les contrats et l'intégration
  réutilisables ; Omnitron gère l'intention et les opérations d'infrastructure.
  Xec gère l'exécution et SSH ; Prism gère l'interaction réutilisable.
- La CLI, la Console et les agents utilisent les mêmes contrats serveur,
  permissions, journal d'opérations et motifs de diagnostic. Les clients ne
  décident jamais si une opération est sûre.
- Chaque mutation est admise au regard de l'autorité courante et des ressources
  exactes. Un délai d'expiration signifie un résultat inconnu jusqu'à
  réconciliation, ni un succès ni une autorisation de rejouer.
- Les applications en cours d'exécution, les expériences épinglées, les données
  et les preuves historiques survivent aux mises à niveau de développement et de
  backend. Le remplacement du propriétaire de processus exige un plan de pause
  et de retour arrière validé. Les compilations depuis les sources utilisent des
  sorties isolées.
- Les fonctionnalités optionnelles restent importables indépendamment. Un démon
  de base ne nécessite ni SDK d'agent, ni éditeur navigateur, ni compte cloud, ni
  service de consensus.

## Jalons de livraison ordonnés {#ordered-delivery-gates}

| Jalon | Implémentation et périmètre architectural | Preuves d'acceptation | Dépend de |
| --- | --- | --- | --- |
| G00 — Base de référence | Inventorier les révisions source, les artefacts actifs, les propriétaires, les PID/heures de démarrage des applications, le schéma de base de données, les accusés de réplication et l'environnement d'expérimentation figé. Établir un environnement de test isolé reproductible et des fixtures de défaillance. | Inventaire avant/après, artefacts de retour arrière immuables, aucun remplacement de dépendance en direct pendant le développement. | — |
| G01 — Autorité du cluster | Supprimer l'autorité d'élection anonyme ; lier l'identité de la machine aux opérations autorisées. Remplacer les hypothèses de leadership volatiles par une coordination durable, une sémantique d'échec explicite et un cloisonnement (fencing). Rejeter la publication réseau non sécurisée avec des identifiants d'administrateur pré-remplis. Indiquer exactement quelle disponibilité de base de données/coordination le cluster exige. | Tests d'identité falsifiée, de rejeu, d'époque obsolète, de redémarrage, de contrôleurs concurrents, de partitionnement, de base de données perdue et de réponse retardée. Aucun leadership ni effet n'est admis sur une autorité incertaine. | G00 |
| G02 — Cycle de vie de la pile | Arrêt confirmé par le nœud avec propriété exacte projet/pile/allocation, sérialisation et identité d'opération durable. Préserver l'observation distante et l'infrastructure en cas d'échec partiel. Gérer les tentatives, les réponses perdues, les nœuds injoignables et les identités de déploiement héritées sans arrêter une autre pile. | Tests multi-nœuds avec un nœud injoignable, échec d'arrêt, incarnation obsolète, redémarrage du contrôleur et requête répétée. CLI et Console s'accordent sur les résultats arrêté, partiel et inconnu. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` détient l'implémentation de protocole auditée dérivée de `ssh2`, son attribution MIT, ses contrats clients, SFTP et ses baux de connexion. Xec Core adapte ce paquet à l'exécution de commandes ; les applications n'ajoutent pas d'autre client SSH ni d'autre politique de protocole. Auditer les défauts amont et le fork géré ; vérifier la confiance, le streaming, PTY/redimensionnement, la redirection, l'annulation et les échéances. Les types publics et le protocole doivent s'installer et fonctionner depuis les mêmes archives. | Fixtures d'interopérabilité OpenSSH indépendantes ; authentification par mot de passe/clé/agent ; discordance de clé d'hôte ; transfert Unicode/binaire ; canaux parallèles ; contre-pression ; transfert interrompu ; libération de tunnel ; aucune fuite de processus, de descripteur ou de secret. Les vérifications de frontières de dépendances distinguent les imports directs des entrées transitives du verrou. Reproduire les rapports amont pertinents et consigner les mesures d'atténuation. | G00 ; G02 avant l'activation de la flotte |
| G04 — Politique d'accès partagée | Compléter les attributions à portée ressource, les rôles personnalisés, le refus explicite, les plafonds de délégation, la révocation de session et la suspension de compte dans la couche de politique partagée. Séparer les identités humaines, de service et d'agent ; les identifiants machine privilégiés ne peuvent pas devenir des délégations utilisateur. Concevoir MFA/SSO comme des adaptateurs d'identité optionnels avec enrôlement et récupération testés. | Même matrice autoriser/refuser via HTTP, Netron, CLI et Console ; isolation inter-projets ; révocation en direct ; tests d'élévation de privilèges et de session obsolète ; tests d'intégration applicative. | G01 |
| G05 — Transaction de publication | Découvrir tous les espaces de travail publiables ; valider les exports et l'ordre des dépendances. Rendre la simulation à blanc (dry-run) strictement en lecture seule, les étiquettes de préversion exactes, les modifications git ciblées, le push d'étiquette exact et la publication partielle reprenable sans écraser les versions publiées. Réparer les points d'entrée de publication manquants. | Registre bac à sable et dépôts git distants couvrant publication interrompue, version existante, étiquette divergente, arborescence modifiée, réexécution et préversion ; l'inventaire des paquets ne comporte aucune omission. La publication reste une action opérateur distincte. | G00 |
| G06 — Intégration du registre | Publier des artefacts Xec/Kysera vérifiés, consommer les versions du registre dans les manifestes d'Omnitron et des applications, et supprimer les chemins frères/surcharges vendor au moment de la publication. Préserver les espaces de travail de développement intentionnels en tant que mode explicite. Maintenir l'accessibilité des migrations via la façade d'Omnitron. | Installation/build/test propres depuis les archives tar avec dépôts frères indisponibles ; concordance entre manifestes et fichiers de verrouillage ; vérifications de fermeture d'exécution et de migration pour chaque application. | G03, G04, G05 |
| G07 — Jalons de qualité requis | Réparer les erreurs de lint/typage, les fixtures obsolètes et les commandes de test qui masquent les échecs. Exiger dans la CI le lint, le compilateur, des tests unitaires/d'intégration/de sécurité pertinents, les exports de paquets, la documentation et les vérifications d'installation propre. Isoler les fixtures de service et préserver l'échec d'origine lors du nettoyage. | Les tests en rouge font échouer la CI ; les fixtures requises indisponibles échouent clairement ; la matrice Node/plateforme supportée passe ; le site web se construit avec vérification des liens et du contenu. | G01–G06 ; à étendre pour chaque jalon ultérieur |
| G08 — Diagnostics durables | Compléter les acquittements de journaux/métriques/audit, les files bornées, le signalement d'échec et les budgets de requête. Préserver les horodatages exacts/frontières multilignes, les identités de déduplication et les lacunes historiques explicites. Ajouter des curseurs reprenables et un adaptateur de notification Titan avec livraison durable, tentatives et visibilité des lettres mortes. | Tests de crash/expiration/rejeu/charge, réconciliation source vers base de données, comportement borné en mémoire/stockage, codes de diagnostic identiques entre CLI et Console. Les effets sensibles disposent d'une preuve d'audit durable ou sont refusés. | G01, G02, G04 |
| G09 — Topologie canonique | Compléter les modèles d'environnement, d'allocation, de liaison de ressources et de route, y compris les contrats de service Docker/bare-metal/multi-nœuds et inter-projets isolés. Étendre l'éditeur de topologie et le modèle de lecture existants ; ne pas introduire de registre de projets parallèle. | Configuration portable en aller-retour ; propriété sans ambiguïté ; arêtes de dépendance issues de preuves déclarées et observées ; distinction entre preuves obsolètes et manquantes ; éditeur accessible sur écrans étroits et larges. | G02, G04, G08 |
| G10 — Opérations durables et reprise | Réutiliser un cycle de vie persisté plan/admission/exécution/vérification pour le déploiement, la migration, le remplacement et la mise à l'échelle. Ajouter le cloisonnement par incarnation de nœud, les réservations de capacité, les domaines de défaillance, les pools de réserve, les budgets de disponibilité et la compensation. La reprise avec état nécessite un contrat de données et de cloisonnement spécifique au fournisseur. | Panne du contrôleur à chaque transition ; livraison dupliquée ; perte de nœud ; capacité épuisée ; propriétaire obsolète ; remplacement sans état sûr ; exercices de reprise avec état et de retour arrière spécifiques au fournisseur. Aucun rejeu aveugle ni basculement automatique des données. | G01, G02, G08, G09 |
| G11 — Automatisation Xec | Stocker des révisions et des entrées exécutables immuables, exposer la validation/progression/sortie et ajouter une planification durable ainsi que l'admission de webhooks. Séparer le travail redémarrable des effets nécessitant une réconciliation. L'exécution non fiable utilise une véritable frontière d'isolation avec budgets de ressources et de secrets. | Parité CLI/Console ; rejet de l'altération d'artefacts ; comportement d'annulation/redémarrage ; déduplication des déclencheurs ; limites d'évasion de bac à sable ; sortie et consommation de ressources bornées. | G03, G04, G08, G10 |
| G12 — Adaptateurs d'agents | Les adaptateurs de SDK fournisseur optionnels utilisent les mêmes identités déléguées et contrats d'opération audités. Prendre en charge l'analyse des journaux, des métriques, de la topologie et des alertes avant toute exécution privilégiée. Résoudre l'authentification par abonnement/API depuis les contrats fournisseur pris en charge, sans hériter des jetons administrateur. | Application côté serveur des limites par outil, ressource, durée et budget ; les attributions révoquées stoppent les effets suivants ; approbation du plan exact ; audit reproductible ; aucun contournement arbitraire par terminal. | G04, G08, G10, G11 |
| G13 — Fichiers et terminal | Préserver le modèle double/multi-panneaux tout en ajoutant des flux de transfert Netron efficaces, des copies nœud-à-nœud reprenables, des vérifications de conflit/version, des aperçus bornés et une édition sûre. Compléter le retour d'état du cycle de vie SSH ainsi que la récupération/le rattachement de session explicitement autorisés. | Copie/édition sur nœud réel avec changement de permissions, annulation, reconnexion, transfert partiel et édition concurrente ; tests d'évasion de chemin/lien symbolique ; propriété et expiration de session ; vérification au clavier et sur format mobile. | G03, G04, G08 |
| G14 — Cohérence produit de la Console | Appliquer un unique modèle d'interaction Prism à la navigation, aux tableaux, filtres, menus, boîtes de dialogue, journaux, topologie, métriques, fichiers et SSH. L'acquittement immédiat, la progression d'opération, la réessai/annulation et les erreurs exploitables partagent l'état du backend. Limiter la portée des commandes clavier sans piéger le focus ; exposer des raccourcis découvrables. Réduire les bundles initiaux selon les frontières de capacité. | Parcours navigateur pour les portées administrateur/opérateur/lecteur/personnalisée, utilisation uniquement au clavier, restauration du focus, libellés de lecteur d'écran, fenêtres étroites/larges, reconnexion et opérations lentes/en échec ; budgets mesurés de bundle et de rendu. | G02, G04, G08–G13 |
| G15 — Recette coordonnée | Construire des candidats scellés, vérifier l'expansion de migration et le retour arrière, activer le backend sans changer les propriétaires d'applications lorsque c'est possible, puis valider les applications et les interfaces publiques. Publier une documentation complète des paquets/API/opérations ainsi que des notes de version précisant exactement les limites restantes. | Suite complète d'installation propre, build du site web, vérifications rôle/SSH/fichiers/déploiement via les véritables CLI et Console, identités d'application stables, réconciliation de réplication et d'accusés, artefacts d'expérimentation protégés inchangés. | G00–G14 |

G05 peut être préparé tant qu'aucune modification active à l'exécution n'est en attente. G07 grandit avec chaque jalon implémenté ; il n'est pas reporté à la fin. L'avancement s'effectue par petits commits faciles à relire. Les versions de paquets ne deviennent des candidats à la publication qu'après validation des mêmes contrats par leur exécution, leurs types publics et leurs artefacts empaquetés. La compatibilité SDK exige également une mise à niveau et un retour arrière d'application via le même propriétaire résident, y compris sur une installation de développement dont le chemin d'amorçage reste inchangé. Consignez la capacité du propriétaire `applicationRuntimeResolution: 1` séparément de la version du backend. Le démarrage d'un nouveau propriétaire et les imports depuis un nouveau shell ne qualifient pas cette transition.

## Contrat d'activation et de retour arrière {#activation-and-rollback-contract}

Chaque enregistrement d'activation nomme les empreintes courante et candidate, les processus affectés, les modifications de configuration/schéma, les commandes exactes, le délai de disponibilité, les sondes d'acceptation, le déclencheur de retour arrière et les commandes de retour arrière. Effectuez des sauvegardes avant le basculement et vérifiez l'artefact de retour arrière avant de demander une pause. Ne considérez pas un passage de relais limité au backend comme une autorisation de remplacer un propriétaire d'exécution ou de redémarrer les applications.

Les modifications de schéma additives compatibles restent en place lors d'un retour arrière binaire ; un retour arrière destructif du schéma exige une décision distincte de récupération des données. Vérifiez l'ancien et le nouveau binaire pris en charge par rapport au schéma étendu. Pour les changements de cycle de vie distants, maintenez l'observation et la récupération disponibles même si un nœud ne peut pas confirmer un effet.

Le dossier de publication doit distinguer les échecs, l'attente de disponibilité du domaine et les preuves indisponibles. Il ne doit pas déclarer le succès à partir d'un indicateur de processus vert, masquer un avertissement en abaissant son seuil, ni déduire qu'un processus injoignable s'est arrêté. Les identités d'expérimentation existantes et les lacunes historiques restent intactes.

### Déployer un groupe de modifications {#roll-out-a-group-of-changes}

Sélectionnez un commit source propre pour le lot et attendez la fin de son exécution CI. Construisez pour chaque OS cible, architecture et environnement d'exécution Node. Consignez séparément la révision courante du backend, du propriétaire de processus et de la Console, ainsi que l'identité et l'état de santé de l'application. Un passage de relais du backend peut faire avancer le contrôleur tandis que le propriétaire existant continue d'exécuter les applications.

Mettez d'abord à jour un nœud de test. Avant de passer au nœud suivant, vérifiez le RPC authentifié, la progression des acquittements de réplication, la livraison d'un nouvel enregistrement de journal et la santé des applications par rapport à la base de référence. Sur un contrôleur qui sert la Console, vérifiez également la version des ressources publiées et exercez l'interface utilisateur concernée. Si une nouvelle fonctionnalité nécessite un autre propriétaire ou un redémarrage de la Console, documentez ses processus affectés, ses critères d'arrêt, son artefact de retour arrière et son budget de reprise avant d'ouvrir cette fenêtre. Consignez la dernière révision acceptée pour chaque composant et chaque nœud.

## Contrat de documentation {#documentation-contract}

Mettez à jour la documentation de la couche propriétaire en même temps que le code :
Xec pour l'exécution, Kysera pour les primitives de base de données, Titan pour
l'intégration réutilisable, Omnitron pour les opérations et Console, ainsi que les
dépôts applicatifs pour les comportements propres au domaine. Présentez d'abord un
chemin fonctionnel court, puis la configuration, la sémantique de panne et de reprise,
les permissions et des exemples. La documentation publique du framework utilise des
projets d'exemple génériques ; les détails de déploiement privés relèvent des preuves
opérateur en dehors du paquet.

L'architecture détaillée reste décrite dans [Plan de contrôle résilient](./resilient-control-plane.md).
Ce plan fournit l'ordre de livraison et les jalons d'acceptation, et non une architecture concurrente.


## Preuves d'implémentation actuelles {#current-implementation-evidence}

La CI compare les artefacts de version issus de deux extractions indépendantes. Omnitron 0.4.49
utilise les contrats Xec publiés `^0.13.11` pour l'inspection et la terminaison durables
des ressources d'exécution, la production des versions conservées et l'API distincte `@xec-sh/ssh`
(avec `scripts/ci/workspace-build.mjs` qui vérifie les graphes de tâches Turbo et les empreintes d'entrée,
Xec qui valide les sourcemaps autonomes à l'intérieur des archives de version empaquetées,
une couverture CI en installation scellée de `@omnitron-dev/omnitron/storage-bootstrap`
et du rattachement après perte de bail via `node test/runtime/storage-bootstrap.js dist`, ainsi que
des vérifications de pagination S3 de `titan-storage` qui rejettent les listages partiels non-200 ou bornés
inférieurement par `StartAfter`/`Delimiter` avant le règlement des quotas).
Le fichier de verrouillage commité enregistre les versions résolues et leur intégrité.
La préparation de version vérifie à la fois les déclarations et les versions installées
avant toute modification de version ou compilation. La qualification contrôle les archives
réelles et le graphe de dépendances installé ; le reçu d'une version antérieure ne qualifie
pas un candidat modifié. Le chemin de livraison npm est le suivant :

1. Publier et vérifier les paquets Xec qui fournissent ces contrats.
2. Générer le véritable fichier de verrouillage du registre et vérifier une installation figée d'Omnitron.
   Les alias de source utilisés dans les tests isolés ne satisfont pas ce jalon.
3. Préparer le lot d'archives scellées d'Omnitron et vérifier ses consommateurs npm exacts.
   Ne publier qu'une fois l'acceptation, le nettoyage et les reçus canoniques confirmés.
4. Qualifier les consommateurs de documentation par rapport aux versions publiées de Lumen et de Prism.

Avant de mettre à jour un environnement d'exécution géré, effectuez séparément la comparaison
de builds indépendants, la CI ainsi que la transition et le retour arrière natifs sur les
versions de Node sélectionnées. Ne réutilisez les preuves qu'à travers le contrat d'identité
d'entrée vérifié de la recette, puis appliquez le plan de transition et de retour arrière révisé
de l'installation. La qualification peut s'exécuter en parallèle de la livraison npm ; la publication
ne certifie pas qu'elle a réussi.

Il s'agit d'exigences de dépendance et d'acceptation, et non d'une affirmation indiquant
qu'un candidat sélectionné est publié, qualifié pour des changements d'exécution ou actif en production.

Exécutez `pnpm audit --audit-level low` pour contrôler les dépendances d'exécution et de développement,
et `pnpm check:packages` pour vérifier chaque export public à l'intérieur des archives empaquetées.
La CI et la préparation de version installent en outre les archives réelles dans un consommateur
npm indépendant et auditent ses dépendances de production : les surcharges d'espace de travail ne protègent
pas un consommateur publié. KB publie son arbre de dépendances d'extraction testé à l'aide de dépendances
empaquetées npm standard. L'admission du framework vérifie l'identité, les fichiers et les arêtes de
dépendances déclarées de chaque paquet inclus, tant dans l'installation npm qu'après la matérialisation
du graphe d'application portable. Les paquets empaquetés non déclarés, les fichiers altérés, les dépendances
manquantes et les liens d'archive restent des motifs de refus.
Chaque cible nécessite toujours sa propre identité d'exécution, sa preuve de lancement et son journal de déploiement.

Les jalons G09 et G14 incluent une vérification sous Chromium du composant de topologie de production et de son
worker de routage. Exécutez `pnpm --filter @omnitron/console test:browser` après avoir installé
Playwright Chromium. Le jeu de test exerce les services partagés à 320, 768 et 1440 pixels CSS.
Tous les liens déclarés doivent s'afficher, les limites du panneau et de l'inspecteur doivent tenir dans le cadre,
et les positions modifiées au pointeur ou au clavier doivent survivre au rechargement. Sur une installation
en cours d'exécution, comparez également le nombre de liens affichés avec l'inventaire et ouvrez
une connexion pour inspecter sa preuve. Consultez les [contrôles de topologie](./console.md#topology).

Pour la [vue Système](./console.md#system), lisez un instantané récent sur chaque nœud
rapporteur, puis comparez son nom d'hôte et le PID de son démon avec la même cible sélectionnée via
le contrôleur en CLI et dans Console. La CI vérifie qu'une identité machine peut signaler son
propre hôte et ne peut pas utiliser la méthode destinée aux utilisateurs pour relayer une requête vers un nœud tiers.

Les tests d'acceptation HTTP du démon exercent la disponibilité publique (liveness et readiness), les erreurs d'authentification pour les cinq RPC de santé détaillées, ainsi que l'accès en lecture humain et machine. Les tests de réplication utilisent un véritable pair TCP exposant une boîte d'envoi (outbox) non protégée et vérifient que le contrôleur le rejette. L'acquittement réservé aux machines et la réconciliation administrative disposent de tests distincts. Les tests de reprise du WAL couvrent les acquittements perdus, les réponses partielles, les erreurs disque et l'éviction par capacité.

Le jalon G05 utilise les opérations de publication de Xec pour la découverte de l'espace de travail,
la préparation d'archives immuables, la vérification des étiquettes et la réconciliation avec le registre.
La CI simule une publication interrompue, une reprise, un condensat conflictuel, un canal RC et une
étiquette sans rapport face à des points de terminaison Git et npm isolés. Consultez la
[procédure de publication des mainteneurs](../community/contributing.md#release-process).

Les jalons G01 et G02 implémentent l'admission signée des destinataires pour les arrêts de piles gérées et la reprise des versions d'application conservées. PostgreSQL
identifie le leader actuel et SQLite conserve l'époque la plus élevée de chaque destinataire.
Le test de prise de relais transfère le leadership après l'étape applicative et vérifie que
l'ancien contrôleur ne peut pas retirer l'infrastructure, même après recréation du
destinataire. Les méthodes du protocole de nœud exigent une identité machine. Le transfert de leadership
requiert un administrateur. La CLI et Console affichent le nœud, l'époque et le résultat du reçu.
L'acceptation de reprise transfère un véritable bail PostgreSQL entre des lancements applicatifs consécutifs et vérifie que l'ancien contrôleur ne peut pas distribuer le suivant. Les tests de propriétaire exercent de vrais processus et des preuves de version. L'activation de flotte et l'acceptation de bout en bout en conditions réelles constituent des jalons distincts. Les allocations antérieures
nécessitent une preuve explicite de propriété. Le provisionnement, le routage et la reprise avec état
requièrent encore un cloisonnement (fencing) spécifique à chaque opération.

Le candidat Xec 0.13 du jalon G03 déplace l'implémentation du protocole vers `@xec-sh/ssh`.
Il s'agit d'un fork interne dérivé de `ssh2`, conservant l'attribution MIT d'origine ;
ce n'est pas un protocole SSH nouvellement inventé. Le paquet gère l'authentification,
la vérification d'hôte, les canaux, SFTP, la redirection de ports et les baux de connexion. Core gère
l'adaptation d'exécution et transpose les défaillances distantes dans son contrat de résultat commun.
Les applications SSH directes importent le paquet partagé ; l'automatisation Omnitron utilise
l'adaptateur de Core et son pilote de terminal utilise `SSHClient`.

La politique de confiance et d'authentification fait partie intégrante de l'identité de connexion. Une connexion
issue d'un pool revalide la confiance avant tout nouvel emprunt ; un refus de confiance empêche tout nouveau
travail sans mettre fin silencieusement à un autre bail actif. La vérification stricte de l'hôte
est le comportement par défaut. Les commandes, les écouteurs redirigés et les transferts conservent leurs propres
limites de requête et mécanismes d'annulation. Une fois une commande envoyée, la perte du transport
peut laisser son issue inconnue ; l'annulation ne prouve pas que le processus distant
s'est arrêté et n'autorise jamais une relance automatique. Les tunnels actifs conservent leurs baux
malgré les délais d'inactivité et de durée de vie. Le nettoyage normal reprend après la libération, et
les erreurs de nettoyage restent observables par le propriétaire.

Les tests sur pair indépendant et sur artefact installé du paquet couvrent les paquets
malformés, le dépassement de fenêtre de réception, les écritures mises en mémoire tampon pendant la fermeture d'un canal, les écritures
ChaCha imbriquées, le traitement des réponses et fermetures SFTP, l'authentification, la confiance des clés d'hôte
et le nettoyage borné. La réussite des tests sur les sources constitue une preuve pour ces entrées sources ;
elle n'établit pas l'acceptation des futures archives npm. Les jalons G03 et G06 exigent
les mêmes tests et les mêmes imports de consommateurs publics vis-à-vis de la fermeture de paquets Core/SSH
sélectionnée, sans aucun alias de source frère venant suppléer un contrat manquant. Après
l'activation, consignez la version en cours d'exécution et répétez les vérifications de rôle, de clé d'hôte et de session
via la CLI et Console sur les nœuds cibles.
