---
id: "fr/omnitron/release-readiness"
slug: "/fr/docs/omnitron/release-readiness"
title: "Préparation à la publication"
description: "Plan ordonné d'implémentation et d'acceptation pour le plan de contrôle, l'exécution, la sécurité, la Console et les intégrations de paquets."
locale: "fr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "cf9ba43e530767b6"
---

# Préparation à la publication {#release-readiness}

Cette page définit les jalons d'implémentation et d'acceptation. Il ne s'agit pas d'un rapport d'état des publications en direct. Chaque jalon exige du code, des tests adversariaux, de la documentation et une vérification sous forme de paquet. L'activation d'une installation nécessite son propre enregistrement validé. Suivez séparément les états **implémenté**, **vérifié** et **activé** : un test réussi sur le code source ne garantit pas que le parc en cours d'exécution a reçu un correctif. Appuyez-vous sur le reçu de qualification du candidat et sur l'état de chaque installation pour prendre ces décisions.

Le périmètre inclut les blocages de publication connus ainsi que les limitations produit identifiées précédemment. Ne reportez pas tacitement un élément en le renommant fonctionnalité de feuille de route. Si une dépendance externe empêche l'achèvement, consignez la dépendance exacte et maintenez la fonctionnalité indisponible ou explicitement limitée jusqu'à ce que ses critères d'acceptation soient validés.

## Qualification npm finale {#final-npm-qualification}

Figez un commit source et préparez son lot d'archives exact. Vérifiez les reçus avec `--status`. Réservez `--finish` au [responsable de publication autorisé](../community/contributing.md#release-process) sur le registre Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

La préparation compile et empaquette une seule fois, puis conserve les archives avant de vérifier trois consommateurs npm indépendants : le runtime minimal, l'ensemble des paquets publics réunis et Lumen seul. Chacun vérifie l'identité des archives installées et exécute un audit ; le consommateur Lumen vérifie également le comportement SSR, MCP et navigateur. `release.json` n'est écrit qu'après la réussite de l'acceptation et du nettoyage. Un consommateur rejeté peut retenter l'acceptation sur la base du même producteur et des mêmes octets d'archive ; des entrées modifiées ou des archives endommagées interdisent toute réutilisation.

`--status` et la publication vérifient l'inventaire des archives acceptées, les reçus canoniques du producteur et d'acceptation, le commit source, la recette, la politique et le fichier de verrouillage des dépendances. La publication ne répète ni les compilations, ni les vérifications des consommateurs, ni le hachage de l'arborescence du runtime. Le processus de publication peut utiliser une version de Node ou un environnement différent de celui du producteur enregistré. Une acceptation manquante, un nettoyage incomplet ou des preuves modifiées bloquent la publication.

La qualification du runtime constitue une opération distincte :

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Elle vérifie la préparation acceptée en tant que première compilation propre, effectue une seconde compilation indépendante et exige la CI ainsi que la transition et le retour arrière natifs sur les versions de Node configurées. La comparaison, la CI et la qualification native s'exécutent simultanément et conservent chacune les preuves de leur étape. Une étape en échec ou indisponible reste en échec ou indisponible ; l'acceptation npm ne s'y substitue pas. Les mises à jour gérées du runtime exigent cette qualification. Une qualification complète du runtime n'est pas un prérequis pour la publication npm.

L'acceptation du runtime couvre également le contrat d'admission de l'installation cible :

1. L'admission d'une publication distante utilise le protocole vérifié du propriétaire résident et la cible Node exacte que l'installation utilisera. Une application figée possède son propre SDK ; l'égalité avec le commit Git du propriétaire ne constitue pas un contrat de compatibilité. Une identité manquante, un protocole propriétaire non pris en charge, une fermeture incomplète ou une cible différente doivent entraîner le refus de la livraison. Voir [l'admission des publications](./releases.md).
2. Les vérifications du compilateur et du linter couvrent le code de production ainsi que toutes les fixtures de test. Les tests serveur d'Omnitron héritent de ses options backend strictes ; les tests de la Console utilisent sa configuration navigateur. Les deux font partie de la vérification de types normale de l'espace de travail.
3. La qualification native déploie une application compilée avec le SDK candidat via le propriétaire d'exécution précédent, vérifie son graphe de dépendances privé, réutilise l'installation vérifiée et restaure l'application conservée. Une version correspondante du contrôleur ne suffit pas à prouver la compatibilité applicative. Consignez l'acceptation de la CLI et de la Console séparément des fixtures isolées.

Ne réutilisez pas un résultat réussi d'un commit antérieur comme preuve pour le commit sélectionné. La préparation et la publication n'activent pas le parc. Toute interruption en direct requise nécessite d'abord un plan explicite de transition, de vérification et de retour arrière.

Pour un export de SDK destiné aux mainteneurs, exécutez le jalon de reproductibilité depuis le dépôt source :

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Cette commande autonome exécute l'installation figée standard et la compilation complète dans deux copies de travail indépendantes, puis compare à la fois le runtime scellé et chaque archive de paquet normalisée. Une sortie réussie contient `runtime/`, `sdk/framework-manifest.json`, les archives du SDK et `QUALIFICATION.json`. Considérez le reçu de qualification comme le marqueur d'achèvement ; un répertoire partiel ne constitue pas un export accepté. Sans `--revision`, le commit sélectionné est `HEAD`.

Le [workflow de publication pour les mainteneurs](../community/contributing.md#release-process) réutilise la préparation acceptée comme première compilation de reproductibilité, tandis que la commande autonome réalise les deux à partir de zéro. Exportez depuis les archives vérifiées. Un état Git propre ne rend pas canonique un répertoire de compilation existant : la publication de la Console conserve les anciennes ressources hachées afin que les onglets ouverts puissent continuer à charger leurs fragments. Ces générations servies n'ont pas leur place dans une nouvelle archive SDK. Ne remplacez pas les archives de préparation scellées par un empaquetage ultérieur d'une copie de travail.

## Invariants {#invariants}

- Un projet possède plusieurs environnements/piles ; une allocation identifie son projet, sa pile, sa charge de travail, sa révision et son incarnation de nœud. Les noms d'affichage et les adresses réseau n'établissent pas la propriété.
- Kysera gère les primitives de base de données et les mécanismes de migration ; Titan fournit le cycle de vie réutilisable, les politiques, les contrats et l'intégration ; Omnitron gère l'intention d'infrastructure et les opérations. Xec gère l'exécution et SSH ; Prism gère l'interaction réutilisable.
- La CLI, la Console et les agents utilisent les mêmes contrats serveur, permissions, journaux d'opérations et motifs de diagnostic. Les clients ne décident jamais si une opération est sûre.
- Chaque mutation est admise au regard de l'autorité courante et des ressources exactes. Un délai d'attente expiré signifie un résultat inconnu jusqu'à réconciliation, et non un succès ni une autorisation de rejouer l'opération.
- Les applications en cours d'exécution, les expérimentations épinglées, les données et les preuves historiques survivent aux mises à niveau de développement et du backend. Le remplacement du propriétaire de processus exige un plan examiné de pause et de retour arrière. Les compilations depuis les sources utilisent des sorties isolées.
- Les fonctionnalités optionnelles restent importables indépendamment. Un démon de base ne nécessite pas de SDK d'agent, d'éditeur navigateur, de compte cloud ni de service de consensus.

## Jalons de livraison ordonnés {#ordered-delivery-gates}

| Jalon | Périmètre d'implémentation et d'architecture | Preuves d'acceptation | Dépend de |
| --- | --- | --- | --- |
| G00 — État de référence | Inventorier les révisions sources, les artefacts actifs, les propriétaires, les PID/heures de démarrage des applications, le schéma de base de données, les reçus de réplication et l'environnement d'expérimentation figé. Établir un environnement de test isolé reproductible et des fixtures de défaillance. | Inventaire avant/après, artefacts de retour arrière immuables, aucun remplacement de dépendance en direct pendant le développement. | — |
| G01 — Autorité du cluster | Supprimer l'autorité d'élection anonyme ; lier l'identité machine aux opérations autorisées. Remplacer les hypothèses de leadership volatiles par une coordination durable, une sémantique d'échec explicite et du fencing. Rejeter toute publication réseau non sécurisée avec des identifiants d'administrateur pré-initialisés. Préciser exactement quelle disponibilité de base de données et de coordination le cluster exige. | Tests d'identité falsifiée, de rejeu, d'époque obsolète, de redémarrage, de contrôleurs concurrents, de partitionnement, de perte de base de données et de réponse retardée. Aucun leadership ni effet n'est admis sur une autorité incertaine. | G00 |
| G02 — Cycle de vie des stacks | Arrêt confirmé par le nœud avec propriété exacte projet/stack/allocation, sérialisation et identité d'opération durable. Préserver l'observation à distance et l'infrastructure en cas d'échec partiel. Gérer les nouvelles tentatives, les réponses perdues, les nœuds injoignables et les identités de déploiement héritées sans arrêter une autre stack. | Tests multi-nœuds avec un nœud injoignable, échec d'arrêt, incarnation obsolète, redémarrage du contrôleur et requête répétée. La CLI et la Console s'accordent sur les états arrêté, partiel et inconnu. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` détient l'implémentation protocolaire revue dérivée de `ssh2`, son attribution MIT, les contrats clients, SFTP et les baux de connexion. Xec Core adapte ce paquet à l'exécution de commandes ; les applications n'ajoutent pas d'autre client SSH ni de politique protocolaire. Auditer les défauts amont et le fork détenu ; vérifier la confiance, le streaming, PTY/redimensionnement, la redirection, l'annulation et les échéances. Les types publics et le protocole doivent s'installer et fonctionner depuis les mêmes archives. | Fixtures d'interopérabilité OpenSSH indépendantes ; authentification par mot de passe/clé/agent ; discordance de clé d'hôte ; transfert Unicode/binaire ; canaux parallèles ; contre-pression ; transfert interrompu ; libération des tunnels ; aucune fuite de processus, de descripteurs ni de secrets. Les vérifications de frontières de dépendances distinguent les imports directs des entrées transitives du fichier de verrouillage. Reproduire les signalements amont pertinents et consigner les mesures d'atténuation. | G00 ; G02 avant activation de la flotte |
| G04 — Politique d'accès partagée | Finaliser les autorisations à portée de ressource, les rôles personnalisés, le refus explicite, les plafonds de délégation, la révocation de session et la suspension de compte dans la couche de politique partagée. Séparer les identités humaines, de service et d'agent ; des identifiants machine privilégiés ne peuvent pas devenir une délégation utilisateur. Concevoir MFA/SSO comme des adaptateurs d'identité optionnels avec enrôlement et récupération testés. | Même matrice autorisation/refus via HTTP, Netron, CLI et Console ; isolation inter-projets ; révocation en direct ; tests d'élévation de privilèges et de session obsolète ; tests d'intégration applicative. | G01 |
| G05 — Transaction de publication | Découvrir tous les espaces de travail publiables ; valider les exports et l'ordre des dépendances. Rendre le dry-run en lecture seule, les balises de pré-version exactes, les modifications Git ciblées, la poussée des tags exacte et la publication partielle reprenable sans écraser les versions déjà publiées. Réparer les points d'entrée de publication manquants. | Registre bac à sable et dépôts distants Git couvrant la publication interrompue, la version existante, le tag divergent, l'arbre de travail sale, la réexécution et la pré-version ; l'inventaire des paquets ne comporte aucune omission. La publication reste une action opérateur distincte. | G00 |
| G06 — Intégration au registre | Publier les artefacts Xec/Kysera vérifiés, consommer les versions du registre dans les manifestes d'Omnitron et des applications, et supprimer les chemins frères et surcharges vendor au moment de la publication. Préserver les espaces de travail de développement intentionnels comme mode explicite. Maintenir les migrations accessibles via la façade d'Omnitron. | Installation/build/tests propres depuis des archives tarball avec les dépôts frères indisponibles ; cohérence entre manifestes et fichiers de verrouillage ; vérifications de clôture d'exécution et de migration pour chaque application. | G03, G04, G05 |
| G07 — Jalons de qualité requis | Corriger les erreurs de lint/typage, les fixtures obsolètes et les commandes de test qui masquent les échecs. Exiger le lint, le compilateur, des tests unitaires/d'intégration/de sécurité pertinents, les exports de paquets, la documentation et les vérifications d'installation propre en CI. Isoler les fixtures de service et préserver l'échec d'origine lors du nettoyage. | Les tests en échec font échouer la CI ; les fixtures requises indisponibles échouent clairement ; la matrice Node/plateformes prise en charge passe ; le site web se compile avec vérification des liens et du contenu. | G01–G06 ; à étendre pour chaque jalon ultérieur |
| G08 — Diagnostics durables | Finaliser les acquittements de journaux/métriques/audits, les files bornées, la signalisation d'échec et les budgets de requête. Préserver les horodatages exacts et frontières multilignes, les identités de déduplication et les lacunes historiques explicites. Ajouter des curseurs reprenables et un adaptateur de notification Titan avec livraison durable, nouvelles tentatives et visibilité en file de lettres mortes. | Tests de plantage/délai d'attente/rejeu/charge, réconciliation de la source vers la base de données, comportement borné en mémoire et stockage, codes de diagnostic identiques entre CLI et Console. Les effets sensibles disposent de preuves d'audit durables ou sont refusés. | G01, G02, G04 |
| G09 — Topologie canonique | Finaliser les modèles d'environnement, d'allocation, de liaison de ressources et de routage, y compris Docker/bare-metal/multi-nœuds et les contrats de services inter-projets isolés. Étendre l'éditeur de topologie et le modèle de lecture existants ; ne pas introduire de registre de projets parallèle. | Configuration portable en aller-retour ; propriété sans ambiguïté ; arêtes de dépendance issues de preuves déclarées et observées ; distinction entre preuves obsolètes et manquantes ; éditeur accessible aux formats étroits et larges. | G02, G04, G08 |
| G10 — Opérations durables et reprise | Réutiliser un même cycle de vie persisté planification/admission/exécution/vérification pour le déploiement, la migration, le remplacement et la mise à l'échelle. Ajouter le fencing par incarnation de nœud, les réservations de capacité, les domaines de panne, les pools de réserve, les budgets de disponibilité et la compensation. La reprise avec état exige un contrat de données et de fencing spécifique au fournisseur. | Plantage du contrôleur à chaque transition ; livraison dupliquée ; perte de nœud ; capacité épuisée ; propriétaire obsolète ; remplacement sans état sûr ; exercices de reprise avec état et de retour arrière spécifiques au fournisseur. Aucun rejeu aveugle ni basculement automatique des données. | G01, G02, G08, G09 |
| G11 — Automatisation Xec | Stocker les révisions exécutables immuables et les entrées, exposer la validation/progression/sortie, et ajouter une planification durable et l'admission de webhooks. Séparer le travail redémarrable des effets exigeant une réconciliation. L'exécution non fiable utilise une véritable frontière d'isolation avec budgets de ressources et de secrets. | Parité CLI/Console ; rejet d'altération d'artefact ; comportement d'annulation/redémarrage ; déduplication des déclencheurs ; limites d'évasion de bac à sable ; consommation bornée des sorties et des ressources. | G03, G04, G08, G10 |
| G12 — Adaptateurs d'agents | Les adaptateurs SDK fournisseurs optionnels utilisent les mêmes identités déléguées et les contrats d'opération revus. Prendre en charge l'analyse des journaux, métriques, topologie et alertes avant toute exécution privilégiée. Résoudre l'authentification par abonnement/API à partir des contrats fournisseurs pris en charge, sans hériter de jetons administrateur. | Application côté serveur des limites par outil, ressource, durée et budget ; les autorisations révoquées stoppent les effets suivants ; approbation exacte du plan ; audit reproductible ; aucun contournement par terminal arbitraire. | G04, G08, G10, G11 |
| G13 — Fichiers et terminal | Préserver le modèle à deux/plusieurs panneaux tout en ajoutant des flux de transfert Netron efficaces, des copies nœud à nœud reprenables, des vérifications de conflit/version, des aperçus bornés et une édition sûre. Finaliser le retour sur le cycle de vie SSH et la récupération/réattachement de session explicitement autorisés. | Copie/édition sur nœud réel avec changements de permissions, annulation, reconnexion, transfert partiel et édition concurrente ; tests d'évasion de chemin/lien symbolique ; propriété et expiration de session ; vérification au clavier et sur format mobile. | G03, G04, G08 |
| G14 — Cohérence produit de la Console | Appliquer un seul modèle d'interaction Prism à la navigation, aux tableaux, filtres, menus, boîtes de dialogue, journaux, topologie, métriques, fichiers et SSH. L'acquittement immédiat, la progression d'opération, la nouvelle tentative/annulation et les erreurs exploitables partagent l'état du backend. Limiter la portée des commandes clavier sans piéger le focus ; exposer des raccourcis découvrables. Réduire les bundles initiaux par frontières de capacités. | Parcours navigateur pour les portées administrateur/opérateur/lecteur/personnalisée, utilisation uniquement au clavier, restauration du focus, libellés pour lecteur d'écran, fenêtres étroites/larges, reconnexion et opérations lentes/en échec ; budgets de bundle et de rendu mesurés. | G02, G04, G08–G13 |
| G15 — Acceptation coordonnée | Construire les candidats scellés, vérifier l'expansion de migration et le retour arrière, activer le backend sans changer les propriétaires d'applications lorsque c'est possible, puis valider les applications et les interfaces publiques. Publier la documentation complète des paquets/API/opérations ainsi que les notes de version en précisant exactement les limites restantes. | Suite complète en installation propre, build du site web, vérifications des rôles/SSH/fichiers/déploiement via la CLI et la Console réelles, identités applicatives stables, réconciliation de la réplication et des reçus, artefacts d'expérimentation protégés inchangés. | G00–G14 |

G05 peut être préparé tant qu'aucune modification d'exécution active n'est en attente.
G07 s'étoffe avec chaque jalon implémenté ; il n'est pas repoussé à la fin. La
progression s'effectue par petits commits faciles à relire. Les versions de paquets
ne deviennent des candidats à la publication qu'après que leur runtime, leurs types
publics et leurs artefacts empaquetés ont satisfait aux mêmes contrats. La compatibilité
du SDK exige également une mise à niveau et un retour arrière d'application via le
même propriétaire résident, y compris pour une installation de développement dont le
chemin d'amorçage reste inchangé. Enregistrez la capacité du propriétaire
`applicationRuntimeResolution: 1` séparément de la version du backend. Le démarrage
d'un nouveau propriétaire et les imports dans un shell neuf ne qualifient pas cette
transition.

## Contrat d'activation et de retour arrière {#activation-and-rollback-contract}

Chaque enregistrement d'activation nomme les empreintes actuelle et candidate, les
processus concernés, les modifications de configuration/schéma, les commandes exactes,
le délai limite de disponibilité, les sondes d'acceptation, le déclencheur de retour
arrière et les commandes de retour arrière. Effectuez des sauvegardes avant la bascule
et vérifiez l'artefact de retour arrière avant de demander une pause. Ne considérez
pas un passage de relais limité au backend comme l'autorisation de remplacer un
propriétaire d'exécution ou de redémarrer les applications.

Les modifications de schéma additives compatibles restent en place lors d'un retour
arrière binaire ; un retour arrière destructif de schéma exige une décision distincte
de récupération des données. Vérifiez les anciens et nouveaux binaires pris en charge
par rapport au schéma étendu. Pour les changements de cycle de vie à distance,
maintenez l'observation et la reprise disponibles même si un nœud ne peut pas
confirmer un effet.

L'enregistrement de version doit distinguer les échecs, l'attente de disponibilité du
domaine et les preuves indisponibles. Il ne doit pas déclarer le succès sur la foi
d'un indicateur de processus vert, masquer un avertissement en abaissant son seuil, ni
déduire qu'un processus injoignable s'est arrêté. Les identités d'expérimentation
existantes et les lacunes historiques restent intactes.

### Déployer un groupe de modifications {#roll-out-a-group-of-changes}

Sélectionnez un commit source propre pour le lot et attendez l'exécution de sa CI.
Compilez pour chaque OS cible, architecture et runtime Node. Consignez séparément
les révisions actuelles du backend, du propriétaire de processus et de la Console,
ainsi que l'identité et l'état de santé des applications. Un passage de relais du
backend peut faire avancer le contrôleur pendant que le propriétaire existant continue
d'exécuter les applications.

Mettez d'abord à jour un nœud de test. Avant de passer au nœud suivant, vérifiez le
RPC authentifié, la progression des acquittements de réplication, la livraison d'un
nouvel enregistrement de journal et l'état de santé des applications par rapport à la
référence. Sur un contrôleur qui sert la Console, vérifiez également la version des
ressources publiées et testez l'UI concernée. Si une nouvelle fonctionnalité exige un
autre propriétaire ou un redémarrage de la Console, documentez les processus concernés,
les critères d'arrêt, l'artefact de retour arrière et le budget de reprise avant
d'ouvrir cette fenêtre. Consignez la dernière révision acceptée pour chaque composant
et chaque nœud.

## Contrat de documentation {#documentation-contract}

Mettez à jour la documentation de la couche responsable en même temps que le code : Xec pour l'exécution, Kysera pour les primitives de base de données, Titan pour l'intégration réutilisable, Omnitron pour les opérations et la Console, et les dépôts d'application pour le comportement spécifique au domaine. Fournissez d'abord un chemin fonctionnel court, puis la configuration, la sémantique de panne et de reprise, les permissions et des exemples. La documentation publique du framework utilise des projets d'exemple génériques ; les détails de déploiement privés relèvent des preuves opérateur en dehors du paquet.

L'architecture détaillée reste dans [Plan de contrôle résilient](./resilient-control-plane.md). Ce plan fournit l'ordre de livraison et les jalons d'acceptation, et non une architecture concurrente.


## Preuves d'implémentation actuelles {#current-implementation-evidence}

La CI compare les artefacts de version issus de deux extractions indépendantes. Omnitron 0.4.13 utilise les contrats publiés de Xec 0.13.2 pour l'inspection et l'arrêt durables des ressources d'exécution, la production de versions conservées et l'API distincte `@xec-sh/ssh`. Le fichier de verrouillage commité enregistre les versions résolues et leur intégrité. La préparation de version vérifie à la fois les déclarations et les versions installées avant de modifier les versions ou de compiler. La qualification vérifie les archives réelles et le graphe de dépendances installé ; le reçu d'une version antérieure ne qualifie pas un candidat modifié. Le chemin de livraison npm est le suivant :

1. Publier et vérifier les paquets Xec qui fournissent ces contrats.
2. Générer le fichier de verrouillage réel du registre et vérifier une installation figée d'Omnitron. Les alias sources utilisés dans les tests isolés ne satisfont pas ce jalon.
3. Préparer le lot d'archives scellées d'Omnitron et vérifier ses consommateurs npm exacts. Ne publier qu'après confirmation de l'acceptation, du nettoyage et des reçus canoniques.
4. Qualifier les consommateurs de documentation par rapport aux versions publiées de Lumen et Prism.

Avant de mettre à jour un environnement d'exécution géré, terminez séparément la comparaison de builds indépendante, la CI ainsi que la transition et le retour arrière natifs sur les versions Node sélectionnées. Réutilisez les preuves uniquement via le contrat d'identité d'entrée vérifié de la recette, puis appliquez le plan de transition et de retour arrière révisé de l'installation. La qualification peut s'exécuter en parallèle de la livraison npm ; la publication ne certifie pas qu'elle a réussi.

Il s'agit d'exigences de dépendance et d'acceptation, et non d'une affirmation en production qu'un candidat sélectionné est publié, qualifié pour des changements d'exécution ou actif.

Exécutez `pnpm audit --audit-level low` pour vérifier les dépendances d'exécution et de développement, et `pnpm check:packages` pour vérifier chaque export public à l'intérieur des archives empaquetées. La CI et la préparation de version installent en outre les archives réelles dans un consommateur npm indépendant et auditent ses dépendances de production : les surcharges d'espace de travail ne protègent pas un consommateur publié. KB publie son arbre de dépendances d'extraction testé à l'aide des dépendances groupées standard de npm. L'admission du framework vérifie l'identité, les fichiers et les arêtes de dépendances déclarées de chaque paquet inclus, à la fois dans l'installation npm et après la matérialisation du graphe applicatif portable. Les paquets groupés non déclarés, les fichiers altérés, les dépendances manquantes et les liens d'archives restent des motifs de refus. Chaque cible nécessite toujours sa propre identité d'exécution, ses preuves de lancement et son enregistrement de déploiement.

G09 et G14 incluent une vérification sous Chromium du composant de topologie en production et de son worker de routage. Exécutez `pnpm --filter @omnitron/console test:browser` après avoir installé Playwright Chromium. Le jeu de test exerce les services partagés à 320, 768 et 1440 pixels CSS. Tous les liens déclarés doivent être rendus, les limites du panneau et de l'inspecteur doivent s'ajuster correctement, et les positions modifiées au pointeur ou au clavier doivent survivre au rechargement. Sur une installation en cours d'exécution, comparez également le nombre de liens rendus avec l'inventaire et ouvrez une connexion pour inspecter ses preuves. Voir les [contrôles de topologie](./console.md#topology).

Pour la [vue Système](./console.md#system), lisez un instantané récent sur chaque nœud rapporteur, puis comparez son nom d'hôte et le PID de son démon avec la même cible sélectionnée via le contrôleur en CLI et dans la Console. La CI vérifie qu'une identité machine peut rapporter son propre hôte et ne peut pas utiliser la méthode destinée à l'utilisateur pour relayer une requête vers un nœud tiers.

Les tests d'acceptation HTTP du démon exercent la vivacité et la disponibilité publiques, les erreurs d'authentification pour les cinq RPC de santé détaillés, ainsi que l'accès en lecture humain et machine. Les tests de réplication utilisent un véritable pair TCP exposant une boîte d'envoi non protégée et vérifient que le contrôleur le rejette. L'acquittement réservé aux machines et la réconciliation administrative font l'objet de tests séparés. Les tests de reprise du WAL incluent les acquittements perdus, les réponses partielles, les erreurs disque et l'éviction par capacité.

G05 utilise les opérations de version de Xec pour la découverte d'espaces de travail, la préparation d'archives immuables, la vérification des étiquettes et la réconciliation avec le registre. La CI simule une publication interrompue, une reprise, un condensat en conflit, un canal RC et une étiquette sans rapport sur des points de terminaison Git et npm isolés. Voir la [procédure de publication pour les mainteneurs](../community/contributing.md#release-process).

G01 et G02 implémentent l'admission signée du destinataire pour les arrêts de pile gérée et la reprise des versions applicatives conservées. PostgreSQL identifie le leader actuel et SQLite conserve l'époque la plus élevée de chaque destinataire. Le test de prise de contrôle transfère le leadership après l'étape applicative et vérifie que l'ancien contrôleur ne peut pas retirer l'infrastructure, même après avoir recréé le destinataire. Les méthodes du protocole de nœud requièrent une identité machine. Le transfert de leadership requiert un administrateur. La CLI et la Console affichent le nœud, l'époque et le résultat du reçu. L'acceptation de reprise transfère un véritable bail PostgreSQL entre des lancements applicatifs consécutifs et vérifie que l'ancien contrôleur ne peut pas distribuer le suivant. Les tests du propriétaire exercent de vrais processus et des preuves de version. L'activation de flotte et l'acceptation bout en bout en conditions réelles sont des jalons distincts. Les allocations antérieures requièrent une preuve explicite de propriété. Le provisionnement, le routage et la reprise avec état nécessitent encore une isolation spécifique à chaque opération.

Le candidat Xec 0.13 de G03 déplace l'implémentation du protocole dans `@xec-sh/ssh`. Il s'agit d'un fork interne dérivé de `ssh2`, conservant l'attribution MIT d'origine ; ce n'est pas un protocole SSH nouvellement inventé. Le paquet gère l'authentification, la vérification d'hôte, les canaux, SFTP, la redirection et les baux de connexion. Core gère l'adaptation d'exécution et traduit les défaillances distantes dans son contrat de résultat commun. Les applications SSH directes importent le paquet partagé ; l'automatisation d'Omnitron utilise l'adaptateur de Core et son pilote de terminal utilise `SSHClient`.

La politique de confiance et d'authentification fait partie intégrante de l'identité de connexion. Une connexion mise en pool revalide la confiance avant tout nouvel emprunt ; un refus de confiance empêche tout nouveau travail sans interrompre silencieusement un autre bail actif. La vérification stricte de l'hôte est activée par défaut. Les commandes, les écouteurs redirigés et les transferts conservent leurs propres limites de requête et d'annulation. Une fois une commande envoyée, la perte du transport peut laisser son issue inconnue ; l'annulation ne constitue pas une preuve que le processus distant s'est arrêté et n'autorise jamais de rejeu automatique. Les tunnels actifs conservent leurs baux malgré les délais d'inactivité et de durée de vie. Le nettoyage normal reprend après la libération, et les erreurs de nettoyage restent observables par le propriétaire.

Les tests avec pair indépendant et sur artefacts installés du paquet couvrent les paquets malformés, le dépassement de fenêtre de réception, les écritures mises en tampon lors de la fermeture de canal, les écritures ChaCha imbriquées, la gestion des réponses et de la fermeture SFTP, l'authentification, la confiance des clés d'hôte et le nettoyage borné. La réussite des tests sur les sources constitue une preuve pour ces entrées sources ; elle n'établit pas l'acceptation des futures archives npm. G03 et G06 exigent les mêmes tests et les mêmes imports de consommateurs publics sur la fermeture de paquets Core/SSH sélectionnée, sans qu'aucun alias source frère ne supplée un contrat manquant. Après l'activation, enregistrez la version en cours d'exécution et répétez les vérifications de rôle, de clé d'hôte et de session via la CLI et la Console sur les nœuds cibles.
