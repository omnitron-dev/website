---
id: "fr/omnitron/release-readiness"
slug: "/fr/docs/omnitron/release-readiness"
title: "Préparation à la mise en production"
description: "Plan ordonné d'implémentation et d'acceptation pour le plan de contrôle, l'exécution, la sécurité, la Console et les intégrations de paquets."
locale: "fr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "22e9a2bc4f33007d"
---

# Préparation à la mise en production {#release-readiness}

Cette page définit les jalons d'implémentation et d'acceptation. Il ne s'agit pas
d'un rapport d'état de version en direct. Chaque jalon exige du code, des tests
adversariaux, de la documentation et une vérification sous forme empaquetée.
L'activation d'une installation nécessite son propre enregistrement validé. Suivez
séparément les états **implémenté**, **vérifié** et **activé** : un test source
réussi ne prouve pas que le parc actif a reçu un correctif. Appuyez-vous sur le
reçu de qualification du candidat et sur l'état de chaque installation pour
prendre ces décisions.

Le périmètre inclut les facteurs bloquants connus pour la mise en production ainsi
que les limitations produit précédemment identifiées. Ne reportez pas
silencieusement un élément en le renommant fonctionnalité de feuille de route. Si
une dépendance externe empêche l'achèvement, consignez la dépendance exacte et
maintenez la fonctionnalité indisponible ou explicitement limitée jusqu'à ce que
ses critères d'acceptation soient validés.

## Qualification npm finale {#final-npm-qualification}

Gelez un commit source et préparez son lot d'archives exact. Vérifiez les reçus
avec `--status`. Réservez `--finish` au
[responsable de publication autorisé](../community/contributing.md#release-process)
sur le registre Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Les transferts publics GitHub Actions appliquent uniformément une limite d'archive
native de `160 MiB` tant au pré-contrôle qu'à la sélection du téléchargement. Pour
la qualification de version, `xec update qualify`, `xec update fetch` et
`xec host-operator`, les archives `>= 8 MiB` sont téléchargées en parallèle par
plages d'octets de `1 MiB` sur un maximum de `6` travailleurs concurrents (délai
d'expiration de `300 s` par requête). Lors de la première passe, dès que `5`
(`width - 1`) plages se bloquent et sont différées, le répartiteur relance ces
plages bloquées avant que le transfert ne se dégrade en un seul travailleur
sérialisant la queue ; les plages vérifiées restent en mémoire, la concurrence est
divisée par deux jusqu'à `2` au fil des nouvelles tentatives sur erreurs
transitoires `GET failed`, et une plage isolée restante est scindée en deux
sous-plages sans rejouer les téléchargements vérifiés. Les petites archives
(`< 8 MiB`) et les restaurations CI utilisent une seule requête GET ZIP native
bornée, régie par l'échéance globale de transfert et un chien de garde
d'inactivité de 5 minutes (`300 s`) (signalant la progression tous les `16 MiB`,
rejetant les corps partiels et réessayant par plages dans la même échéance
uniquement si l'échec survient avant la réception du moindre octet après
revérification de la sélection de l'artefact). `xec host-operator` écrit la
progression du transfert sur `stderr` et conserve son reçu JSON sur `stdout`.
Passez `--native-archive <file>` à `xec update fetch` ou `xec host-operator` pour
réutiliser un ZIP privé vérifié après un transfert échoué (en revérifiant
indépendamment l'identifiant d'exécution et le SHA-256). Les tâches CI en échec
sont signalées explicitement pendant la préparation de l'archive, et le
destinataire vérifie le SHA-256 complet du ZIP ainsi que la liste exacte des
fichiers autorisés prévus avant d'écrire les fichiers `0600` dans une zone de
transit `0700`.

La préparation compile et empaquette une seule fois, puis conserve les archives
avant de contrôler trois consommateurs npm indépendants : le runtime minimal,
l'ensemble des paquets publics réunis et Lumen seul. Chacun vérifie l'identité des
archives installées et exécute un audit ; le consommateur Lumen vérifie également
le comportement SSR, MCP et navigateur. `release.json` n'est écrit qu'après la
réussite de l'acceptation et du nettoyage. Un consommateur rejeté peut retenter
l'acceptation avec le même producteur et les mêmes octets d'archive ; toute
modification des entrées ou dégradation des archives interdit la réutilisation.

`--status` et la publication vérifient l'inventaire des archives acceptées, le
producteur canonique et les reçus d'acceptation, le commit source, la recette, la
politique et le fichier de verrouillage des dépendances. La publication ne répète
ni les compilations, ni les contrôles des consommateurs, ni le hachage de
l'arborescence d'exécution. Le processus de publication peut utiliser une version
de Node ou un environnement différent de celui du producteur enregistré. Une
acceptation manquante, un nettoyage incomplet ou une modification des preuves
bloque la publication.

La qualification du runtime est une opération distincte :

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Elle vérifie la préparation acceptée en tant que première compilation propre,
effectue une seconde compilation indépendante et exige la CI ainsi que la
transition/restauration native sur les versions de Node configurées. La
comparaison, la CI et la qualification native s'exécutent simultanément et
conservent leurs propres preuves d'étape. Une étape en échec ou indisponible reste
en échec ou indisponible ; l'acceptation npm ne la remplace pas. Les mises à jour
managées du runtime requièrent cette qualification. Une qualification complète du
runtime n'est pas un prérequis pour la publication npm.

L'acceptation du runtime couvre également le contrat d'admission de
l'installation cible :

1. L'admission de version distante utilise le protocole vérifié du propriétaire
   résident et la cible Node exacte que l'installation utilisera. Une application
   gelée possède son SDK ; l'égalité avec le commit Git du propriétaire n'est pas
   un contrat de compatibilité. Une identité manquante, un protocole de
   propriétaire non pris en charge, une fermeture incomplète ou une cible
   différente doivent refuser la livraison. Voir
   [l'admission des versions](./releases.md).
2. Les vérifications du compilateur et du linter couvrent le code de production et
   toutes les fixtures de test. Les tests serveur d'Omnitron héritent de ses
   options backend strictes ; les tests de la Console utilisent sa configuration
   navigateur. Tous deux font partie de la vérification de types normale de
   l'espace de travail.
3. La qualification native déploie une application compilée avec le SDK candidat
   via le propriétaire d'exécution précédent, vérifie son graphe de dépendances
   privé, réutilise l'installation vérifiée et restaure l'application conservée.
   Une version de contrôleur correspondante ne prouve pas à elle seule la
   compatibilité de l'application. Consignez l'acceptation de la CLI et de la
   Console séparément des fixtures isolées.

Ne réutilisez pas un résultat positif d'un commit antérieur comme preuve pour
celui sélectionné. La préparation et la publication n'activent pas le parc. Toute
interruption à chaud requise nécessite d'abord un plan explicite de transition, de
vérification et de restauration.

Pour un export SDK par un mainteneur, exécutez le jalon de reproductibilité
depuis le dépôt source :

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Cette commande autonome exécute l'installation gelée habituelle et la compilation
complète dans deux extractions indépendantes, puis compare à la fois le runtime
scellé et chaque archive de paquet normalisée. Une sortie réussie contient
`runtime/`, `sdk/framework-manifest.json`, les archives SDK et
`QUALIFICATION.json`. Considérez le reçu de qualification comme le marqueur
d'achèvement ; un répertoire partiel ne constitue pas un export accepté. Sans
`--revision`, le commit sélectionné est `HEAD`.

Le [workflow de publication des mainteneurs](../community/contributing.md#release-process)
réutilise la préparation acceptée comme première compilation de reproductibilité,
tandis que la commande autonome réalise les deux à partir de zéro. Exportez depuis
les archives vérifiées. Un état Git propre ne rend pas un répertoire de
compilation existant canonique : la publication de la Console conserve d'anciens
actifs hachés afin que les onglets ouverts puissent continuer à charger leurs
fragments. Ces générations servies n'ont pas leur place dans une nouvelle archive
SDK. Ne remplacez pas des archives de préparation scellées par un empaquetage
ultérieur d'une copie de travail.

## Invariants {#invariants}

- Un projet détient plusieurs environnements/stacks ; une allocation identifie
  son projet, sa stack, sa charge de travail, sa révision et son incarnation de
  nœud. Les noms d'affichage et les adresses réseau n'établissent pas la propriété.
- Kysera gère les primitives de base de données et la mécanique de migration ;
  Titan fournit le cycle de vie réutilisable, les politiques, les contrats et
  l'intégration ; Omnitron gère l'intention d'infrastructure et les opérations.
  Xec gère l'exécution et SSH ; Prism gère l'interaction réutilisable.
- La CLI, la Console et les agents utilisent les mêmes contrats serveur,
  permissions, journaux d'opérations et motifs de diagnostic. Les clients ne
  décident jamais si une opération est sûre.
- Chaque mutation est admise au regard de l'autorité courante et des ressources
  exactes. Un délai d'expiration signifie un résultat inconnu jusqu'à
  réconciliation, ni un succès ni une autorisation de rejouer.
- Les applications en cours d'exécution, les expériences épinglées, les données et
  l'historique des preuves survivent aux mises à niveau de développement et de
  backend. Le remplacement du propriétaire de processus nécessite un plan de pause
  et de restauration validé. Les compilations depuis les sources utilisent des
  sorties isolées.
- Les fonctionnalités optionnelles restent importables indépendamment. Un démon de
  base ne nécessite ni SDK d'agent, ni éditeur navigateur, ni compte cloud, ni
  service de consensus.

## Jalons de livraison ordonnés {#ordered-delivery-gates}

| Jalon | Périmètre d'implémentation et d'architecture | Preuves d'acceptation | Dépend de |
| --- | --- | --- | --- |
| G00 — Base de référence | Inventorier les révisions sources, les artefacts actifs, les propriétaires, les PID et heures de démarrage des applications, le schéma de base de données, les reçus de réplication et l'environnement d'expérimentation figé. Établir un environnement de test isolé reproductible et des fixtures de défaillance. | Inventaire avant/après, artefacts immuables de retour arrière, aucun remplacement de dépendance en direct pendant le développement. | — |
| G01 — Autorité du cluster | Supprimer l'autorité d'élection anonyme ; lier l'identité de la machine aux opérations autorisées. Remplacer les hypothèses volatiles de leadership par une coordination durable, une sémantique d'échec explicite et du fencing. Rejeter la publication réseau non sécurisée avec des identifiants administrateur pré-initialisés. Préciser exactement la disponibilité de base de données et de coordination requise par le cluster. | Tests d'identité falsifiée, de rejeu, d'époque obsolète, de redémarrage, de contrôleurs concurrents, de partitionnement, de perte de base de données et de réponse retardée. Aucun leadership ni effet n'est admis sur une autorité incertaine. | G00 |
| G02 — Cycle de vie des stacks | Arrêt confirmé par le nœud avec propriété exacte de projet/stack/allocation, sérialisation et identité d'opération durable. Préserver l'observation à distance et l'infrastructure en cas d'échec partiel. Gérer les nouvelles tentatives, les réponses perdues, les nœuds injoignables et les identités de déploiement héritées sans arrêter un autre stack. | Tests multi-nœuds avec un nœud injoignable, échec d'arrêt, incarnation obsolète, redémarrage du contrôleur et requête répétée. La CLI et la Console s'accordent sur les résultats arrêtés, partiels et inconnus. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` détient l'implémentation de protocole revue et dérivée de `ssh2`, sa mention MIT, les contrats clients, SFTP et les baux de connexion. Xec Core adapte ce paquet à l'exécution de commandes ; les applications n'ajoutent ni autre client SSH ni autre politique de protocole. Auditer les défauts en amont et le fork maintenu ; vérifier la confiance, le streaming, PTY/redimensionnement, la redirection, l'annulation et les échéances. Les types publics et le protocole doivent s'installer et fonctionner à partir des mêmes archives. | Fixtures d'interopérabilité OpenSSH indépendantes ; authentification par mot de passe/clé/agent ; discordance de clé d'hôte ; transfert Unicode/binaire ; canaux parallèles ; contre-pression ; transfert interrompu ; libération de tunnel ; aucune fuite de processus, de descripteur ou de secret. Les vérifications des frontières de dépendances distinguent les importations directes des entrées transitives du fichier de verrouillage. Reproduire les signalements amont pertinents et consigner les mesures d'atténuation. | G00 ; G02 avant l'activation sur la flotte |
| G04 — Politique d'accès partagée | Compléter les autorisations à l'échelle des ressources, les rôles personnalisés, le refus explicite, les plafonds de délégation, la révocation de session et la suspension de compte dans la couche de politique partagée. Séparer les identités humaines, de service et d'agent ; les identifiants machine privilégiés ne peuvent pas devenir une délégation utilisateur. Concevoir la MFA et le SSO comme des adaptateurs d'identité optionnels avec enrôlement et récupération testés. | Même matrice autoriser/refuser via HTTP, Netron, CLI et Console ; isolation inter-projets ; révocation en direct ; tests d'élévation de privilèges et de session obsolète ; tests d'intégration applicative. | G01 |
| G05 — Transaction de publication | Découvrir tous les espaces de travail publiables ; valider les exports et l'ordre des dépendances. Rendre l'exécution à blanc en lecture seule, les tags de préversion corrects, les modifications git ciblées, la poussée de tags exacte, et la publication partielle reprenable sans écraser les versions déjà publiées. Réparer les points d'entrée de publication manquants. | Registre en bac à sable et dépôts distants git couvrant la publication interrompue, la version existante, le tag divergent, l'arborescence modifiée, la réexécution et la préversion ; l'inventaire des paquets ne comporte aucune omission. La publication reste une action distincte de l'opérateur. | G00 |
| G06 — Intégration au registre | Publier les artefacts Xec/Kysera vérifiés, consommer les versions du registre dans les manifestes d'Omnitron et des applications, et supprimer les chemins frères et surcharges fournisseur lors de la publication. Préserver les espaces de travail de développement intentionnels en tant que mode explicite. Garder les migrations accessibles via la façade d'Omnitron. | Installation/compilation/test propres à partir des archives tarballs avec les dépôts frères indisponibles ; concordance entre manifestes et fichiers de verrouillage ; vérifications de fermeture d'exécution et de migration pour chaque application. | G03, G04, G05 |
| G07 — Jalons de qualité requis | Corriger les erreurs de lint/typage, les fixtures obsolètes et les commandes de test qui masquent les échecs. Exiger le lint, le compilateur, des tests unitaires/d'intégration/de sécurité pertinents, les exports de paquets, la documentation et les vérifications d'installation propre en CI. Isoler les fixtures de service et préserver l'échec d'origine lors du nettoyage. | Les tests en échec font échouer la CI ; les fixtures requises indisponibles échouent clairement ; la matrice Node/plateformes prise en charge passe ; le site web se compile avec vérification des liens et du contenu. | G01–G06 ; à étendre pour chaque jalon ultérieur |
| G08 — Diagnostics durables | Compléter les accusés de réception des journaux/métriques/audits, les files bornées, la signalisation des défaillances et les budgets de requête. Préserver les horodatages exacts et les limites multilignes, les identités de déduplication et les lacunes historiques explicites. Ajouter des curseurs reprenables et un adaptateur de notification Titan avec livraison durable, nouvelles tentatives et visibilité en file de lettres mortes. | Tests de plantage/délai d'attente/rejeu/charge, réconciliation de la source vers la base de données, comportement borné en mémoire et en stockage, codes de diagnostic identiques dans la CLI et la Console. Les effets sensibles disposent d'une preuve d'audit durable ou sont refusés. | G01, G02, G04 |
| G09 — Topologie canonique | Compléter les modèles d'environnement, d'allocation, de liaison de ressources et de route, y compris pour Docker, le bare-metal, le multi-nœud et les contrats de service inter-projets isolés. Étendre l'éditeur de topologie et le modèle de lecture existants ; ne pas introduire de registre de projets parallèle. | Configuration portable aller-retour ; propriété sans ambiguïté ; arcs de dépendance issus de preuves déclarées et observées ; distinction entre preuves obsolètes et manquantes ; éditeur accessible aux largeurs d'écran étroites et larges. | G02, G04, G08 |
| G10 — Opérations durables et récupération | Réutiliser un cycle de vie persisté plan/admission/exécution/vérification pour le déploiement, la migration, le remplacement et la mise à l'échelle. Ajouter le fencing par incarnation de nœud, les réservations de capacité, les domaines de défaillance, les pools de réserve, les budgets de disponibilité et la compensation. La récupération avec état exige un contrat de données et de fencing spécifique au fournisseur. | Plantage du contrôleur à chaque transition ; livraison dupliquée ; perte de nœud ; capacité épuisée ; propriétaire obsolète ; remplacement sûr sans état ; exercices de récupération avec état et de retour arrière spécifiques au fournisseur. Aucun rejeu aveugle ni basculement automatique des données. | G01, G02, G08, G09 |
| G11 — Automatisation Xec | Stocker des révisions exécutables et des entrées immuables, exposer la validation/progression/sortie et ajouter l'admission durable par planification et webhook. Séparer le travail redémarrable des effets nécessitant une réconciliation. L'exécution non approuvée utilise une véritable frontière d'isolation avec des budgets de ressources et de secrets. | Parité CLI/Console ; rejet de falsification d'artefact ; comportement d'annulation/redémarrage ; déduplication des déclencheurs ; limites d'évasion de bac à sable ; sortie et consommation de ressources bornées. | G03, G04, G08, G10 |
| G12 — Adaptateurs d'agents | Les adaptateurs SDK de fournisseurs optionnels utilisent les mêmes identités déléguées et les mêmes contrats d'opérations revus. Prendre en charge l'analyse des journaux, des métriques, de la topologie et des alertes avant toute exécution privilégiée. Résoudre l'authentification par abonnement/API à partir des contrats fournisseurs pris en charge, sans hériter de jetons administrateur. | Application côté serveur des limites par outil, ressource, durée et budget ; les autorisations révoquées stoppent les effets ultérieurs ; approbation du plan exact ; audit reproductible ; aucun contournement arbitraire par terminal. | G04, G08, G10, G11 |
| G13 — Fichiers et terminal | Préserver le modèle double/multi-panneaux tout en ajoutant des flux de transfert Netron efficaces, des copies nœud à nœud reprenables, des vérifications de conflit/version, des aperçus bornés et une édition sûre. Compléter les retours de cycle de vie SSH et la récupération/réattachement de session explicitement autorisés. | Copie/édition sur nœud réel avec changements de permissions, annulation, reconnexion, transfert partiel et édition concurrente ; tests d'évasion de chemin/lien symbolique ; propriété et expiration de session ; vérification au clavier et en format mobile. | G03, G04, G08 |
| G14 — Cohérence produit de la Console | Appliquer un modèle d'interaction Prism unique à la navigation, aux tableaux, aux filtres, aux menus, aux boîtes de dialogue, aux journaux, à la topologie, aux métriques, aux fichiers et à SSH. L'accusé de réception immédiat, la progression des opérations, les actions réessayer/annuler et les erreurs exploitables partagent l'état du backend. Cadrer les commandes clavier sans piéger le focus ; exposer des raccourcis découvrables. Réduire les bundles initiaux selon les frontières de capacités. | Parcours navigateur pour les portées administrateur/opérateur/lecteur/personnalisée, utilisation uniquement au clavier, restauration du focus, libellés pour lecteurs d'écran, fenêtres d'affichage étroites/larges, reconnexion et opérations lentes ou en échec ; budgets mesurés de bundle et de rendu. | G02, G04, G08–G13 |
| G15 — Acceptation coordonnée | Construire des candidats scellés, vérifier l'expansion de migration et le retour arrière, activer le backend sans changer les propriétaires d'applications lorsque c'est possible, puis valider les applications et les interfaces publiques. Publier la documentation complète des paquets/API/opérations ainsi que les notes de version en indiquant exactement les limites restantes. | Suite complète sur installation propre, compilation du site web, vérifications des rôles/SSH/fichiers/déploiement via la CLI et la Console réelles, identités d'applications stables, réconciliation de la réplication et des reçus, artefacts d'expérimentation protégés inchangés. | G00–G14 |

G05 peut être préparé tant qu'aucune modification active du runtime n'est en attente. G07 s'étoffe avec chaque jalon implémenté ; il n'est pas reporté à la fin. L'avancement procède par petits commits vérifiables. Les versions de paquets ne deviennent des candidats à la publication qu'après que leur runtime, leurs types publics et leurs artefacts empaquetés ont passé les mêmes contrats. La compatibilité du SDK exige également une mise à niveau et un retour arrière d'application via le même propriétaire résident, y compris sur une installation de développement dont le chemin d'amorçage reste inchangé. Consignez la capacité du propriétaire `applicationRuntimeResolution: 1` séparément de la version du backend. Le démarrage d'un nouveau propriétaire et les importations dans un nouveau shell ne qualifient pas cette transition.

## Contrat d'activation et de retour arrière {#activation-and-rollback-contract}

Chaque enregistrement d'activation nomme les condensats actuel et candidat, les processus affectés, les modifications de configuration/schéma, les commandes exactes, le délai de disponibilité, les sondes d'acceptation, le déclencheur de retour arrière et les commandes de retour arrière. Effectuez des sauvegardes avant le basculement et vérifiez l'artefact de retour arrière avant de demander une pause. Ne considérez pas un passage de relais limité au backend comme une autorisation de remplacer un propriétaire d'exécution ou de redémarrer les applications.

Les modifications de schéma additives compatibles restent en place lors d'un retour arrière binaire ; un retour arrière destructif du schéma exige une décision distincte de récupération des données. Vérifiez les anciens et nouveaux binaires pris en charge vis-à-vis du schéma étendu. Pour les changements de cycle de vie à distance, maintenez l'observation et la récupération disponibles même si un nœud ne peut pas confirmer un effet.

L'enregistrement de publication doit distinguer les échecs, l'attente de disponibilité du domaine et les preuves indisponibles. Il ne doit pas déclarer un succès à partir d'un indicateur de processus vert, masquer un avertissement en assouplissant son seuil, ni déduire qu'un processus injoignable s'est arrêté. Les identités d'expérimentation existantes et les lacunes historiques restent intactes.

### Déployer un groupe de modifications {#roll-out-a-group-of-changes}

Sélectionnez un commit source propre pour le lot et attendez son exécution CI. Compilez pour chaque OS, architecture et runtime Node cible. Consignez séparément la révision actuelle du backend, du propriétaire de processus et de la Console, ainsi que l'identité et l'état de santé de l'application. Un passage de relais du backend peut faire avancer le contrôleur pendant que le propriétaire existant continue d'exécuter les applications.

Mettez d'abord à jour un nœud de test. Avant de passer au nœud suivant, vérifiez le RPC authentifié, la progression des accusés de réception de réplication, la livraison d'un nouvel enregistrement de journal et l'état de santé de l'application par rapport à la base de référence. Sur un contrôleur qui sert la Console, vérifiez également la version des ressources publiées et testez l'interface utilisateur affectée. Si une nouvelle fonctionnalité nécessite un autre propriétaire ou un redémarrage de la Console, documentez ses processus affectés, critères d'arrêt, artefact de retour arrière et budget de récupération avant d'ouvrir cette fenêtre. Consignez la dernière révision acceptée pour chaque composant et chaque nœud.

## Contrat de documentation {#documentation-contract}

Mettez à jour la documentation de la couche propriétaire en même temps que le code :
Xec pour l'exécution, Kysera pour les primitives de base de données, Titan pour
l'intégration réutilisable, Omnitron pour les opérations et la Console, et les
dépôts applicatifs pour le comportement propre au domaine. Commencez par un
court chemin fonctionnel, puis détaillez la configuration, la sémantique de panne
et de reprise, les permissions et des exemples. La documentation publique du
framework utilise des projets d'exemple génériques ; les détails de déploiement
privés relèvent des preuves opérateur en dehors du paquet.

L'architecture détaillée reste décrite dans [Plan de contrôle résilient](./resilient-control-plane.md).
Ce plan fournit l'ordre de livraison et les critères d'acceptation, et non une
architecture concurrente.


## Preuves d'implémentation actuelles {#current-implementation-evidence}

L'intégration continue compare les artefacts de publication issus de deux
extractions indépendantes. Omnitron 0.4.51 utilise les contrats publiés de Xec
`^0.13.11` pour l'inspection et la terminaison durables des ressources d'exécution,
la production des versions conservées et l'API distincte `@xec-sh/ssh` (avec
`scripts/ci/workspace-build.mjs` qui vérifie les graphes de tâches Turbo et les
empreintes d'entrée, `Workspace tests (application-1..3)` qui répartit la suite
de tests d'Omnitron sur trois fragments CI avec une vérification à 100 % de la
couverture de la liste de fichiers Vitest et une répétition de
`application-closure.mjs` sur `application-2`, Xec qui valide les source maps
autonomes à l'intérieur des archives de version empaquetées, la couverture CI en
installation scellée de `@omnitron-dev/omnitron/storage-bootstrap` et la reprise
exclusive sur journal durable sous Node 24 via
`node test/runtime/storage-bootstrap.js dist "$GITHUB_SHA" --require-journal`,
ainsi que les vérifications de pagination S3 `titan-storage` rejetant les
listages partiels hors code 200 ou bornés inférieurement par `StartAfter`/`Delimiter`
avant le calcul des quotas). Le fichier de verrouillage commité enregistre les
versions résolues et leur intégrité. La préparation de version vérifie à la fois
les déclarations et les versions installées avant toute modification de version
ou compilation. La qualification contrôle les archives réelles et le graphe de
dépendances installé ; le reçu d'une version antérieure ne qualifie pas un
candidat modifié. Le chemin de livraison npm est le suivant :

1. Publier et vérifier les paquets Xec qui fournissent ces contrats.
2. Générer le fichier de verrouillage réel du registre et vérifier une
   installation figée d'Omnitron. Les alias sources utilisés dans les tests
   isolés ne satisfont pas ce critère.
3. Préparer le lot d'archives scellées d'Omnitron et vérifier ses consommateurs
   npm exacts. Ne publier qu'une fois l'acceptation, le nettoyage et les reçus
   canoniques confirmés.
4. Qualifier les consommateurs de documentation par rapport aux versions
   publiées de Lumen et de Prism.

Avant de mettre à jour un environnement d'exécution géré, effectuez séparément
la comparaison de compilation indépendante, l'intégration continue et la
transition/restauration native sur les versions de Node sélectionnées. Ne
réutilisez les preuves qu'à travers le contrat vérifié d'identité d'entrée de la
recette, puis appliquez le plan de transition et de restauration validé de
l'installation. La qualification peut s'exécuter en parallèle de la livraison
npm ; la publication ne certifie pas qu'elle a réussi.

Il s'agit d'exigences de dépendance et d'acceptation, et non d'une affirmation en
temps réel qu'un candidat sélectionné est publié, qualifié pour des changements
d'exécution ou actif.

Exécutez `pnpm audit --audit-level low` pour vérifier les dépendances d'exécution
et de développement, ainsi que `pnpm check:packages` pour contrôler chaque export
public dans les archives empaquetées. L'intégration continue et la préparation de
version installent en outre les archives réelles dans un consommateur npm
indépendant et auditent ses dépendances de production : les surcharges de
l'espace de travail ne protègent pas un consommateur publié. KB publie son arbre
de dépendances d'extraction testé à l'aide de dépendances groupées npm standard.
L'admission du framework vérifie l'identité, les fichiers et les arêtes de
dépendances déclarées de chaque paquet inclus, à la fois lors de l'installation
npm et après la matérialisation du graphe applicatif portable. Les paquets
groupés non déclarés, les fichiers altérés, les dépendances manquantes et les
liens d'archive restent des motifs de refus. Chaque cible requiert toujours sa
propre identité d'exécution, sa preuve de lancement et son journal de déploiement.

G09 et G14 incluent une vérification sous Chromium du composant de topologie en
production et de son worker de routage. Exécutez
`pnpm --filter @omnitron/console test:browser` après avoir installé Playwright
Chromium. Le jeu de test exerce les services partagés à 320, 768 et 1440 pixels
CSS. Tous les liens déclarés doivent s'afficher, les dimensions du panneau et de
l'inspecteur doivent s'ajuster sans débordement, et les positions modifiées au
pointeur ou au clavier doivent persister après rechargement. Sur une installation
en cours d'exécution, comparez également le nombre de liens affichés avec
l'inventaire et ouvrez une connexion pour en inspecter la preuve. Consultez les
[contrôles de topologie](./console.md#topology).

Pour la [vue Système](./console.md#system), lisez un instantané récent sur chaque
nœud déclarant, puis comparez son nom d'hôte et le PID du démon avec la même
cible sélectionnée via le contrôleur dans la CLI et la Console. L'intégration
continue vérifie qu'une identité machine peut déclarer son propre hôte et ne peut
pas utiliser la méthode destinée aux utilisateurs pour relayer une requête vers
un troisième nœud.

Les tests d'acceptation HTTP du démon exercent les sondes publiques de vivacité et de disponibilité, les erreurs d'authentification pour les cinq RPC Health détaillés, ainsi que les accès en lecture humains et machines. Les tests de réplication utilisent un véritable pair TCP exposant une boîte d'envoi non protégée et vérifient que le contrôleur le rejette. L'acquittement réservé aux machines et la réconciliation administrative disposent de tests distincts. Les tests de reprise WAL couvrent les acquittements perdus, les réponses partielles, les erreurs disque et l'éviction par capacité.

G05 utilise les opérations de publication de Xec pour la découverte de l'espace de
travail, la préparation d'archives immuables, la vérification des étiquettes et la
réconciliation du registre. L'intégration continue répète une publication
interrompue, une reprise, une empreinte conflictuelle, un canal RC et une
étiquette sans rapport sur des points de terminaison Git et npm isolés. Consultez
la [procédure de publication pour les mainteneurs](../community/contributing.md#release-process).

G01 et G02 implémentent l'admission signée par le destinataire pour les arrêts de
pile gérée et la reprise des versions d'application conservées. PostgreSQL
identifie le leader actuel et SQLite conserve l'époque la plus élevée de chaque
destinataire. Le test de prise de contrôle transfère le leadership après l'étape
applicative et vérifie que l'ancien contrôleur ne peut pas retirer
l'infrastructure, même après avoir recréé le destinataire. Les méthodes
protocolaires de nœud exigent une identité machine. Le transfert de leadership
requiert un administrateur. La CLI et la Console affichent le nœud, l'époque et le
résultat du reçu. L'acceptation de la reprise transfère un véritable bail
PostgreSQL entre des lancements d'application consécutifs et vérifie que
l'ancien contrôleur ne peut pas distribuer le suivant. Les tests du propriétaire
exercent de vrais processus et les preuves de version. L'activation de la flotte
et l'acceptation bout en bout en direct constituent des jalons distincts. Les
allocations antérieures exigent une preuve explicite de propriété. Le
provisionnement, le routage et la reprise avec état nécessitent encore un
cloisonnement propre à chaque opération.

Le candidat Xec 0.13 de G03 déplace l'implémentation du protocole dans
`@xec-sh/ssh`. Il s'agit d'un fork maintenu dérivé de `ssh2`, avec la mention MIT
d'origine ; ce n'est pas un protocole SSH nouvellement inventé. Le paquet gère
l'authentification, la vérification d'hôte, les canaux, SFTP, la redirection de
ports et les baux de connexion. Core gère l'adaptation d'exécution et mappe les
échecs distants dans son contrat de résultat commun. Les applications SSH
directes importent le paquet partagé ; l'automatisation Omnitron utilise
l'adaptateur de Core et son pilote de terminal utilise `SSHClient`.

La politique de confiance et d'authentification fait partie intégrante de
l'identité de connexion. Une connexion en pool revalide la confiance avant un
nouvel emprunt ; un refus de confiance empêche tout nouveau travail sans mettre
fin silencieusement à un autre bail actif. La vérification stricte de l'hôte
s'applique par défaut. Les commandes, les écouteurs redirigés et les transferts
conservent leurs propres limites de requête et leur annulation. Une fois une
commande envoyée, une perte de transport peut laisser son issue inconnue ;
l'annulation ne prouve pas que le processus distant s'est arrêté et n'autorise
jamais de rejeu automatique. Les tunnels actifs conservent leurs baux malgré les
délais d'inactivité et de durée de vie maximale. Le nettoyage normal reprend
après la libération, et les erreurs de nettoyage restent observables par le
propriétaire.

Les tests du paquet sur pair indépendant et artefact installé couvrent les
paquets malformés, le dépassement de fenêtre de réception, les écritures mises en
tampon lors de la fermeture d'un canal, les écritures ChaCha imbriquées, la
gestion des réponses et fermetures SFTP, l'authentification, la confiance des
clés d'hôte et le nettoyage borné. Le succès des tests sur les sources constitue
une preuve pour ces entrées sources ; il n'établit pas l'acceptation des
futures archives npm. G03 et G06 exigent les mêmes tests et les mêmes imports de
consommateurs publics sur la fermeture de paquets Core/SSH sélectionnée, sans
qu'aucun alias source voisin ne supplée un contrat manquant. Après l'activation,
enregistrez la version en cours d'exécution et répétez les vérifications de rôle,
de clé d'hôte et de session via la CLI et la Console sur les nœuds cibles.
