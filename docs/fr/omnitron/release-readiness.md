---
id: "fr/omnitron/release-readiness"
slug: "/fr/docs/omnitron/release-readiness"
title: "Préparation à la publication"
description: "Plan ordonné d'implémentation et d'acceptation pour le plan de contrôle, l'exécution, la sécurité, la Console et les intégrations de paquets."
locale: "fr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "f773a777ed84bbf8"
---

# Préparation à la publication {#release-readiness}

Cette page définit les jalons d'implémentation et d'acceptation. Il ne s'agit pas d'un rapport d'état de version en direct. Chaque jalon exige du code, des tests adversariaux, de la documentation et une vérification sous forme de paquets. L'activation d'une installation nécessite son propre enregistrement validé. Suivez séparément les états **implémenté**, **vérifié** et **activé** : un test source réussi ne prouve pas que le parc en cours d'exécution a reçu un correctif. Appuyez-vous sur le reçu de qualification du candidat et sur l'état de chaque installation pour prendre ces décisions.

Le périmètre inclut les facteurs bloquants connus pour la publication ainsi que les limitations produit précédemment identifiées. Ne reportez pas silencieusement un élément en le renommant fonctionnalité de feuille de route. Si une dépendance externe empêche l'achèvement, consignez la dépendance exacte et maintenez la capacité indisponible ou explicitement limitée tant que ses critères d'acceptation ne sont pas satisfaits.

## Qualification npm finale {#final-npm-qualification}

Figez un commit source et préparez son lot d'archives exact. Vérifiez les reçus avec `--status`. Réservez `--finish` au [responsable de publication autorisé](../community/contributing.md#release-process) sur le registre Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Les artefacts volumineux des versions GitHub Actions (`8–160 MiB` sur `github.com`) sont téléchargés par plages d'octets de `1 MiB` via un maximum de `6` workers concurrents (délai d'expiration de `300 s` par requête), en conservant les plages vérifiées en mémoire et en réduisant la concurrence de moitié jusqu'à `2` sur un maximum de `2` nouvelles tentatives en cas d'erreurs transitoires `GET failed` ; le récepteur vérifie le SHA-256 complet du ZIP ainsi que la liste exacte des fichiers autorisés prévus avant d'écrire les fichiers en `0600` dans une zone de transit en `0700`.

La préparation compile et empaquette une seule fois, puis conserve les archives avant de vérifier trois consommateurs npm indépendants : le runtime minimal, l'ensemble des paquets publics réunis et Lumen seul. Chacun vérifie l'identité des archives installées et exécute un audit ; le consommateur Lumen vérifie également le comportement SSR, MCP et navigateur. `release.json` n'est écrit qu'après la réussite de l'acceptation et du nettoyage. Un consommateur rejeté peut retenter l'acceptation avec le même producteur et les mêmes octets d'archive ; toute modification des entrées ou détérioration des archives interdit la réutilisation.

`--status` et la publication vérifient l'inventaire des archives acceptées, les reçus canoniques du producteur et d'acceptation, le commit source, la recette, la politique et le fichier de verrouillage des dépendances. La publication ne répète ni les compilations, ni les vérifications de consommateurs, ni le hachage de l'arborescence d'exécution. Le processus de publication peut utiliser une version de Node ou un environnement différent de celui du producteur enregistré. Une acceptation manquante, un nettoyage incomplet ou une preuve modifiée bloque la publication.

La qualification du runtime est une opération distincte :

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Elle vérifie la préparation acceptée comme première compilation propre, effectue une seconde compilation indépendante et exige la CI ainsi que la transition/restauration native sur les versions de Node configurées. La comparaison, la CI et la qualification native s'exécutent de manière concurrente et conservent les preuves propres à leur étape. Une étape en échec ou indisponible reste en échec ou indisponible ; l'acceptation npm ne la remplace pas. Les mises à jour gérées du runtime exigent cette qualification. Une qualification complète du runtime n'est pas un prérequis pour la publication npm.

L'acceptation du runtime couvre également le contrat d'admission de l'installation cible :

1. L'admission de version à distance utilise le protocole du propriétaire résident vérifié ainsi que la cible Node exacte que cette installation utilisera. Une application figée possède son propre SDK ; l'égalité avec le commit Git du propriétaire ne constitue pas un contrat de compatibilité. Une identité manquante, un protocole de propriétaire non pris en charge, une clôture incomplète ou une cible différente doit entraîner le refus de la livraison. Voir [l'admission des versions](./releases.md).
2. Les vérifications du compilateur et du linter couvrent le code de production et toutes les fixtures de test. Les tests serveur d'Omnitron héritent de ses options backend strictes ; les tests de la Console utilisent sa configuration navigateur. Les deux font partie de la vérification de types normale de l'espace de travail.
3. La qualification native délivre une application compilée avec le SDK candidat via le propriétaire d'exécution précédent, vérifie son graphe de dépendances privé, réutilise l'installation vérifiée et restaure l'application conservée. Une version de contrôleur correspondante ne suffit pas à prouver la compatibilité de l'application. Consignez l'acceptation de la CLI et de la Console séparément des fixtures isolées.

Ne réutilisez pas un résultat réussi d'un commit antérieur comme preuve pour le commit sélectionné. La préparation et la publication n'activent pas le parc. Toute pause en production nécessaire exige d'abord un plan explicite de transition, de vérification et de restauration.

Pour un export SDK par un mainteneur, exécutez le jalon de reproductibilité depuis le dépôt source :

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Cette commande autonome exécute l'installation figée standard et la compilation complète dans deux extractions indépendantes, puis compare à la fois le runtime scellé et chaque archive de paquet normalisée. Une sortie réussie contient `runtime/`, `sdk/framework-manifest.json`, les archives du SDK et `QUALIFICATION.json`. Considérez le reçu de qualification comme marqueur d'achèvement ; un répertoire partiel ne constitue pas un export accepté. Sans `--revision`, le commit sélectionné est `HEAD`.

Le [workflow de publication des mainteneurs](../community/contributing.md#release-process) réutilise la préparation acceptée comme première compilation de reproductibilité, tandis que la commande autonome produit les deux à partir de zéro. Exportez depuis les archives vérifiées. Un état Git propre ne rend pas canonique un répertoire de compilation existant : la publication de la Console conserve d'anciens actifs hachés afin que les onglets ouverts puissent continuer à charger leurs fragments. Ces générations servies n'ont pas leur place dans une nouvelle archive SDK. Ne remplacez pas des archives de préparation scellées par un empaquetage ultérieur d'une copie de travail.

## Invariants {#invariants}

- Un projet possède plusieurs environnements/stacks ; une allocation identifie son projet, sa stack, sa charge de travail, sa révision et l'incarnation de son nœud. Les noms d'affichage et les adresses réseau n'établissent pas la propriété.
- Kysera gère les primitives de base de données et la mécanique de migration ; Titan fournit le cycle de vie, les politiques, les contrats et l'intégration réutilisables ; Omnitron gère l'intention d'infrastructure et les opérations. Xec gère l'exécution et SSH ; Prism gère l'interaction réutilisable.
- La CLI, la Console et les agents utilisent les mêmes contrats serveur, permissions, journaux d'opérations et motifs de diagnostic. Les clients ne décident jamais si une opération est sûre.
- Chaque mutation est admise au regard de l'autorité courante et des ressources exactes. Un délai d'expiration signifie un résultat inconnu jusqu'à réconciliation, ni un succès ni une autorisation de rejouer l'opération.
- Les applications en cours d'exécution, les expériences épinglées, les données et les preuves historiques survivent aux mises à niveau de développement et de backend. Le remplacement du propriétaire de processus exige un plan de pause et de restauration validé. Les compilations depuis les sources utilisent des sorties isolées.
- Les fonctionnalités optionnelles restent importables indépendamment. Un démon de base ne nécessite ni SDK d'agent, ni éditeur navigateur, ni compte cloud, ni service de consensus.

## Jalons de livraison ordonnés {#ordered-delivery-gates}

| Jalon | Périmètre d'implémentation et d'architecture | Preuves d'acceptation | Dépend de |
| --- | --- | --- | --- |
| G00 — État de référence | Inventorier les révisions sources, les artefacts actifs, les propriétaires, les PID et heures de démarrage des applications, le schéma de base de données, les accusés de réplication et l'environnement d'expérimentation figé. Établir un environnement de test isolé reproductible et des fixtures de défaillance. | Inventaire avant/après, artefacts de restauration immuables, aucun remplacement de dépendance en direct pendant le développement. | — |
| G01 — Autorité du cluster | Supprimer l'autorité d'élection anonyme ; lier l'identité machine aux opérations autorisées. Remplacer les hypothèses de leadership volatiles par une coordination durable, une sémantique d'échec explicite et un cloisonnement (fencing). Rejeter toute publication réseau non sécurisée avec des identifiants d'administrateur préremplis. Spécifier exactement la disponibilité de base de données et de coordination requise par le cluster. | Tests d'identité falsifiée, de rejeu, d'époque obsolète, de redémarrage, de contrôleurs concurrents, de partitionnement, de perte de base de données et de réponse retardée. Aucun leadership ni effet n'est admis sur une autorité incertaine. | G00 |
| G02 — Cycle de vie des stacks | Arrêt confirmé par le nœud avec appartenance exacte projet/stack/allocation, sérialisation et identité d'opération durable. Préserver l'observation distante et l'infrastructure en cas d'échec partiel. Gérer les nouvelles tentatives, les réponses perdues, les nœuds injoignables et les identités de déploiement héritées sans arrêter une autre stack. | Tests multi-nœuds avec un nœud injoignable, échec d'arrêt, incarnation obsolète, redémarrage du contrôleur et requête répétée. La CLI et la Console concordent sur les états arrêté, partiel et inconnu. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` détient l'implémentation protocolaire vérifiée dérivée de `ssh2`, son attribution MIT, les contrats clients, SFTP et les baux de connexion. Xec Core adapte ce paquet à l'exécution de commandes ; les applications n'ajoutent ni autre client SSH ni politique protocolaire supplémentaire. Auditer les défauts en amont et le fork détenu ; vérifier la confiance, le streaming, le PTY et son redimensionnement, la redirection, l'annulation et les échéances. Les types publics et le protocole doivent s'installer et fonctionner depuis les mêmes archives. | Fixtures d'interopérabilité OpenSSH indépendantes ; authentification par mot de passe, clé ou agent ; discordance de clé d'hôte ; transfert Unicode/binaire ; canaux parallèles ; contre-pression ; transfert interrompu ; libération des tunnels ; aucune fuite de processus, de descripteurs ou de secrets. Les vérifications de frontières de dépendances distinguent les imports directs des entrées transitives du fichier de verrouillage. Reproduire les signalements amont pertinents et consigner les mesures d'atténuation. | G00 ; G02 avant l'activation sur le parc |
| G04 — Politique d'accès partagée | Compléter les autorisations à portée de ressource, les rôles personnalisés, le refus explicite, les plafonds de délégation, la révocation de session et la suspension de compte dans la couche de politique partagée. Séparer les identités humaines, de service et d'agent ; les identifiants machine privilégiés ne peuvent pas devenir une délégation utilisateur. Concevoir MFA/SSO comme des adaptateurs d'identité optionnels avec enrôlement et récupération testés. | Même matrice d'autorisation/refus via HTTP, Netron, CLI et Console ; isolation inter-projets ; révocation en direct ; tests d'élévation de privilèges et de session obsolète ; tests d'intégration applicative. | G01 |
| G05 — Transaction de publication | Découvrir tous les espaces de travail publiables ; valider les exports et l'ordre des dépendances. Rendre le dry-run strictement en lecture seule, les tags de préversion exacts, les modifications git ciblées, la poussée des tags exacte, et la publication partielle reprenable sans écraser les versions déjà publiées. Réparer les points d'entrée de publication manquants. | Registre sandbox et dépôts git distants couvrant la publication interrompue, la version existante, le tag divergent, l'arbre de travail modifié, la relance et la préversion ; l'inventaire des paquets ne comporte aucune omission. La publication reste une action opérateur distincte. | G00 |
| G06 — Intégration au registre | Publier des artefacts Xec/Kysera vérifiés, consommer les versions du registre dans les manifestes d'Omnitron et des applications, et supprimer les chemins frères et surcharges vendor au moment de la publication. Préserver les espaces de travail de développement intentionnels en tant que mode explicite. Garder les migrations accessibles via la façade d'Omnitron. | Installation propre, build et tests à partir des archives tarball sans accès aux dépôts frères ; concordance entre manifestes et fichiers de verrouillage ; vérifications de fermeture d'exécution et de migration pour chaque application. | G03, G04, G05 |
| G07 — Contrôles qualité obligatoires | Corriger les erreurs de lint et de typage, les fixtures obsolètes et les commandes de test qui masquent les échecs. Exiger dans la CI le lint, le compilateur, des tests unitaires, d'intégration et de sécurité pertinents, ainsi que les vérifications d'exports de paquets, de documentation et d'installation propre. Isoler les fixtures de service et préserver l'échec initial lors du nettoyage. | Les tests en échec font échouer la CI ; les fixtures requises indisponibles échouent clairement ; la matrice Node/plateformes prise en charge passe ; le site web se compile avec vérification des liens et du contenu. | G01–G06 ; à étendre pour chaque jalon ultérieur |
| G08 — Diagnostics durables | Compléter les acquittements de journaux, métriques et audits, les files bornées, la signalisation d'échec et les budgets de requête. Préserver les horodatages exacts et les limites multilignes, les identités de déduplication et les lacunes historiques explicites. Ajouter des curseurs reprenables et un adaptateur de notification Titan avec livraison durable, nouvelles tentatives et visibilité des messages en lettre morte. | Tests de plantage, délai expiré, rejeu et charge, réconciliation de la source à la base de données, comportement borné en mémoire et stockage, codes de diagnostic identiques dans la CLI et la Console. Les effets sensibles disposent d'une preuve d'audit durable ou sont refusés. | G01, G02, G04 |
| G09 — Topologie canonique | Compléter les modèles d'environnement, d'allocation, de liaison de ressources et de routage, y compris Docker, bare-metal, multi-nœuds et les contrats de service inter-projets isolés. Étendre l'éditeur de topologie et le modèle de lecture existants ; ne pas introduire de registre de projets parallèle. | Configuration portable en aller-retour ; appartenance sans ambiguïté ; arêtes de dépendance issues de preuves déclarées et observées ; distinction entre preuves obsolètes et manquantes ; éditeur accessible sur écrans étroits et larges. | G02, G04, G08 |
| G10 — Opérations durables et reprise | Réutiliser un cycle de vie persisté plan/admission/exécution/vérification unique pour le déploiement, la migration, le remplacement et la mise à l'échelle. Ajouter le cloisonnement par incarnation de nœud, les réservations de capacité, les domaines de défaillance, les pools de réserve, les budgets de disponibilité et la compensation. La reprise avec état exige un contrat de données et de cloisonnement propre au fournisseur. | Plantage du contrôleur à chaque transition ; livraison dupliquée ; perte de nœud ; capacité épuisée ; propriétaire obsolète ; remplacement sans état sûr ; exercices de reprise avec état et de restauration propres au fournisseur. Aucun rejeu aveugle ni bascule automatique des données. | G01, G02, G08, G09 |
| G11 — Automatisation Xec | Stocker des révisions exécutables et des entrées immuables, exposer la validation, la progression et la sortie, et ajouter une planification et une admission de webhooks durables. Séparer les tâches relançables des effets exigeant une réconciliation. L'exécution non fiable utilise une véritable frontière d'isolation avec des budgets de ressources et de secrets. | Parité CLI/Console ; rejet des artefacts altérés ; comportement d'annulation et de redémarrage ; déduplication des déclencheurs ; frontières d'évasion du bac à sable ; sortie et consommation de ressources bornées. | G03, G04, G08, G10 |
| G12 — Adaptateurs d'agents | Les adaptateurs SDK de fournisseurs optionnels utilisent les mêmes identités déléguées et les mêmes contrats d'opérations vérifiés. Prendre en charge l'analyse des journaux, métriques, topologie et alertes avant toute exécution privilégiée. Résoudre l'authentification d'abonnement/API à partir des contrats fournisseurs pris en charge, sans hériter des jetons administrateur. | Application côté serveur des limites par outil, ressource, temps et budget ; les autorisations révoquées stoppent les effets ultérieurs ; approbation de plan exact ; audit reproductible ; aucun contournement arbitraire vers un terminal. | G04, G08, G10, G11 |
| G13 — Fichiers et terminal | Préserver le modèle à deux/multiples panneaux tout en ajoutant des flux de transfert Netron efficaces, des copies nœud à nœud reprenables, des vérifications de conflit/version, des aperçus bornés et une édition sûre. Compléter le retour d'état du cycle de vie SSH ainsi que la reprise et le rattachement de session explicitement autorisés. | Copie et édition sur nœud réel avec changements de permissions, annulation, reconnexion, transfert partiel et édition concurrente ; tests d'évasion de chemin/lien symbolique ; appartenance et expiration de session ; vérification au clavier et sur format mobile. | G03, G04, G08 |
| G14 — Cohérence produit de la Console | Appliquer un modèle d'interaction Prism unique à la navigation, aux tableaux, filtres, menus, boîtes de dialogue, journaux, topologie, métriques, fichiers et SSH. L'acquittement immédiat, la progression des opérations, la relance/annulation et les erreurs exploitables partagent l'état du backend. Cadrer les commandes clavier sans piéger le focus ; exposer des raccourcis découvrables. Réduire les bundles initiaux selon les frontières de capacités. | Parcours navigateur pour les portées administrateur/opérateur/observateur/personnalisée, utilisation uniquement au clavier, restauration du focus, libellés pour lecteurs d'écran, fenêtres d'affichage étroites et larges, reconnexion et opérations lentes ou en échec ; budgets de bundle et de rendu mesurés. | G02, G04, G08–G13 |
| G15 — Acceptation coordonnée | Construire des candidats scellés, vérifier l'expansion de migration et la restauration, activer le backend sans changer les propriétaires d'applications lorsque c'est possible, puis valider les applications et les interfaces publiques. Publier la documentation complète des paquets, des API et des opérations ainsi que les notes de version en indiquant exactement les limites restantes. | Suite complète d'installation propre, build du site web, vérifications de rôles/SSH/fichiers/déploiement via la CLI et la Console réelles, identités d'applications stables, réconciliation de la réplication et des accusés, artefacts d'expérimentation protégés inchangés. | G00–G14 |

G05 peut être préparé tant qu'aucune modification active du runtime n'est en attente. G07 s'enrichit à chaque jalon implémenté ; il n'est pas repoussé à la fin. L'avancement s'effectue par petits commits vérifiables. Les versions de paquets ne deviennent des candidats à la publication qu'une fois que leur runtime, leurs types publics et leurs artefacts empaquetés respectent les mêmes contrats. La compatibilité du SDK exige également une mise à niveau et une restauration d'application via le même propriétaire résident, y compris pour une installation de développement dont le chemin d'amorçage reste inchangé. Enregistrez la capacité du propriétaire `applicationRuntimeResolution: 1` séparément de la version du backend. Le démarrage d'un nouveau propriétaire et les imports dans un nouveau shell ne qualifient pas cette transition.

## Contrat d'activation et de restauration {#activation-and-rollback-contract}

Chaque enregistrement d'activation indique les empreintes actuelle et candidate, les processus concernés, les changements de configuration et de schéma, les commandes exactes, le délai de disponibilité, les sondes d'acceptation, le déclencheur de restauration et les commandes de restauration. Effectuez des sauvegardes avant le basculement et vérifiez l'artefact de restauration avant de demander une pause. Ne considérez pas un passage de relais limité au backend comme une autorisation de remplacer un propriétaire d'exécution ou de redémarrer des applications.

Les modifications additives et compatibles du schéma restent en place lors d'une restauration binaire ; une restauration destructive du schéma exige une décision distincte de récupération de données. Vérifiez les anciens et nouveaux binaires pris en charge sur le schéma étendu. Pour les changements de cycle de vie à distance, maintenez l'observation et la récupération disponibles même si un nœud ne peut pas confirmer un effet.

L'enregistrement de version doit distinguer les échecs, l'attente de disponibilité du domaine et les preuves indisponibles. Il ne doit pas déclarer un succès sur la seule base d'un indicateur de processus vert, masquer un avertissement en abaissant son seuil, ni déduire qu'un processus injoignable s'est arrêté. Les identités d'expérimentation existantes et les lacunes historiques restent intactes.

### Déployer un groupe de modifications {#roll-out-a-group-of-changes}

Sélectionnez un commit source propre pour le lot et attendez la fin de son exécution CI. Compilez pour chaque système d'exploitation, architecture et runtime Node cible. Enregistrez séparément la révision actuelle du backend, du propriétaire de processus et de la Console, ainsi que l'identité et l'état de santé des applications. Un passage de relais du backend peut faire avancer le contrôleur tandis que le propriétaire existant continue d'exécuter les applications.

Mettez d'abord à jour un nœud de test. Avant de passer au nœud suivant, vérifiez le RPC authentifié, la progression des acquittements de réplication, la livraison d'un nouvel enregistrement de journal et l'état de santé des applications par rapport à la référence. Sur un contrôleur qui sert la Console, vérifiez également la version des ressources publiées et testez l'interface utilisateur concernée. Si une nouvelle fonctionnalité nécessite un autre propriétaire ou un redémarrage de la Console, documentez les processus concernés, les critères d'arrêt, l'artefact de restauration et le budget de récupération avant d'ouvrir cette fenêtre. Enregistrez la dernière révision acceptée pour chaque composant et chaque nœud.

## Contrat de documentation {#documentation-contract}

Mettez à jour la documentation de la couche propriétaire en même temps que le code :
Xec pour l'exécution, Kysera pour les primitives de base de données, Titan pour
l'intégration réutilisable, Omnitron pour les opérations et Console, et les dépôts
applicatifs pour le comportement propre au domaine. Fournissez d'abord un chemin
fonctionnel court, puis la configuration, la sémantique de panne et de reprise,
les permissions et des exemples. La documentation publique du framework utilise
des projets d'exemple génériques ; les détails de déploiement privés relèvent des
preuves opérateur en dehors du paquet.

L'architecture détaillée reste dans [Plan de contrôle résilient](./resilient-control-plane.md).
Ce plan fournit l'ordre de livraison et les jalons d'acceptation, pas une architecture concurrente.


## Preuves d'implémentation actuelles {#current-implementation-evidence}

La CI compare les artefacts de release issus de deux extractions indépendantes. Omnitron 0.4.48
utilise les contrats Xec `^0.13.11` publiés pour l'inspection et l'arrêt durables
des ressources d'exécution, la production de releases conservées et l'API distincte `@xec-sh/ssh`
(avec `scripts/ci/workspace-build.mjs` vérifiant les graphes de tâches Turbo et les hachages d'entrée,
Xec validant les sourcemaps autonomes dans les archives de release empaquetées,
une couverture CI en installation scellée de `@omnitron-dev/omnitron/storage-bootstrap`
et du rattachement sur perte de bail via `node test/runtime/storage-bootstrap.js dist`, ainsi que
des vérifications de pagination S3 de `titan-storage` rejetant les listages partiels non-200 ou bornés
inférieurement par `StartAfter`/`Delimiter` avant le règlement des quotas).
Le fichier de verrouillage commité enregistre les versions résolues et leur intégrité. La préparation
de release vérifie à la fois les déclarations et les versions installées avant de modifier
les versions ou de lancer la construction. La qualification contrôle les archives réelles et le graphe
de dépendances installé ; le reçu d'une release antérieure ne qualifie pas un candidat modifié.
Le parcours de livraison npm est le suivant :

1. Publier et vérifier les paquets Xec qui fournissent ces contrats.
2. Générer le fichier de verrouillage du registre réel et vérifier une installation Omnitron figée.
   Les alias source utilisés dans les tests isolés ne satisfont pas ce jalon.
3. Préparer le lot d'archives scellées d'Omnitron et vérifier ses consommateurs npm exacts.
   Ne publier qu'après confirmation de l'acceptation, du nettoyage et des reçus canoniques.
4. Qualifier les consommateurs de documentation par rapport aux versions publiées de Lumen et Prism.

Avant de mettre à jour un runtime géré, terminez séparément la comparaison de builds
indépendants, la CI et la transition/restauration native sur les versions de Node sélectionnées.
Ne réutilisez les preuves qu'à travers le contrat d'identité d'entrée vérifié de la recette, puis
appliquez le plan de transition et de restauration revu pour l'installation. La qualification
peut s'exécuter en parallèle de la livraison npm ; la publication ne certifie pas sa réussite.

Il s'agit d'exigences de dépendance et d'acceptation, et non d'une affirmation en direct qu'un candidat
sélectionné est publié, qualifié pour des changements de runtime ou actif.

Exécutez `pnpm audit --audit-level low` pour vérifier les dépendances d'exécution et de développement,
et `pnpm check:packages` pour contrôler chaque export public dans les archives empaquetées.
La CI et la préparation de release installent en outre les archives réelles dans un consommateur
npm indépendant et auditent ses dépendances de production : les surcharges d'espace de travail ne protègent
pas un consommateur publié. KB publie son arbre de dépendances d'extraction testé au moyen de
dépendances embarquées npm standard. L'admission du framework vérifie l'identité, les fichiers et
les arêtes de dépendances déclarées de chaque paquet inclus, tant dans l'installation npm qu'après
la matérialisation du graphe applicatif portable. Les bundles non déclarés, les fichiers altérés,
les dépendances manquantes et les liens d'archive restent des motifs de refus.
Chaque cible nécessite toujours sa propre identité de runtime, sa preuve de lancement et son journal de déploiement.

G09 et G14 incluent une vérification Chromium du composant de topologie de production et de son
worker de routage. Exécutez `pnpm --filter @omnitron/console test:browser` après avoir installé
Playwright Chromium. La fixture exerce des services partagés à 320, 768 et 1440 pixels
CSS. Tous les liens déclarés doivent s'afficher, les limites du panneau et de l'inspecteur doivent tenir
dans l'espace disponible, et les positions modifiées au pointeur ou au clavier doivent survivre au rechargement.
Sur une installation en cours d'exécution, comparez également le nombre de liens affichés avec l'inventaire
et ouvrez une connexion pour inspecter ses preuves. Consultez les [contrôles de topologie](./console.md#topology).

Pour la [vue Système](./console.md#system), lisez un instantané récent sur chaque nœud
rapporteur, puis comparez son nom d'hôte et le PID de son démon avec la même cible sélectionnée via
le contrôleur en CLI et dans Console. La CI vérifie qu'une identité machine peut signaler son
propre hôte et ne peut pas utiliser la méthode destinée aux utilisateurs pour relayer une requête vers un troisième nœud.

Les tests d'acceptation HTTP du démon exercent les sondes publiques de vivacité et de disponibilité, les erreurs d'authentification pour les cinq RPC Health détaillés, ainsi que l'accès en lecture humain et machine. Les tests de réplication utilisent un pair TCP réel exposant une boîte d'envoi non protégée et vérifient que le contrôleur le rejette. L'acquittement réservé aux machines et la réconciliation administrative font l'objet de tests distincts. Les tests de reprise du WAL couvrent les acquittements perdus, les réponses partielles, les erreurs disque et l'éviction par capacité.

G05 utilise les opérations de release de Xec pour la découverte de l'espace de travail, la préparation
d'archives immuables, la vérification des tags et la réconciliation avec le registre. La CI simule une
publication interrompue, une reprise, un condensat en conflit, un canal RC et un
tag sans rapport sur des points de terminaison Git et npm isolés. Consultez la
[procédure de release des mainteneurs](../community/contributing.md#release-process).

G01 et G02 implémentent l'admission signée des destinataires pour les arrêts de stacks gérées et la reprise des releases applicatives conservées. PostgreSQL
identifie le leader actuel et SQLite conserve l'époque la plus élevée de chaque destinataire.
Le test de prise de relais transfère le leadership après l'étape applicative et vérifie que
l'ancien contrôleur ne peut pas retirer l'infrastructure, même après recréation du
destinataire. Les méthodes du protocole de nœud exigent une identité machine. Le transfert de leadership
requiert un administrateur. La CLI et Console affichent le nœud, l'époque et le résultat du reçu.
L'acceptation de la reprise transfère un véritable bail PostgreSQL entre des lancements applicatifs consécutifs et vérifie que l'ancien contrôleur ne peut pas répartir le suivant. Les tests propriétaires exercent de vrais processus et des preuves de release. L'activation de la flotte et l'acceptation de bout en bout en direct constituent des jalons distincts. Les allocations antérieures
exigent une preuve explicite de propriété. Le provisionnement, le routage et la reprise avec état
nécessitent toujours un cloisonnement propre à chaque opération.

Le candidat Xec 0.13 de G03 déplace l'implémentation du protocole dans `@xec-sh/ssh`.
Il s'agit d'un fork maintenu dérivé de `ssh2`, conservant la mention MIT d'origine ;
ce n'est pas un protocole SSH réinventé. Le paquet gère l'authentification,
la vérification d'hôte, les canaux, SFTP, le transfert de ports et les baux de connexion. Core gère
l'adaptation d'exécution et mappe les échecs distants dans son contrat de résultat commun.
Les applications SSH directes importent le paquet partagé ; l'automatisation Omnitron utilise
l'adaptateur de Core et son pilote de terminal utilise `SSHClient`.

La politique de confiance et d'authentification fait partie de l'identité de connexion. Une connexion
en pool revalide la confiance avant tout nouvel emprunt ; un refus de confiance empêche tout nouveau
travail sans interrompre silencieusement un autre bail actif. La vérification stricte d'hôte
est activée par défaut. Les commandes, les écouteurs transférés et les transferts conservent leurs propres
limites de requête et leur annulation. Après l'envoi d'une commande, une perte de transport
peut laisser son issue inconnue ; l'annulation ne prouve pas que le processus distant
s'est arrêté et n'autorise jamais un rejeu automatique. Les tunnels actifs conservent leurs baux
malgré les délais d'inactivité et de durée de vie. Le nettoyage normal reprend après libération, et
les erreurs de nettoyage restent observables par le propriétaire.

Les tests avec pair indépendant et sur artefact installé du paquet couvrent les paquets
malformés, le dépassement de fenêtre de réception, les écritures mises en tampon lors de la fermeture d'un canal,
les écritures ChaCha imbriquées, la gestion des réponses et fermetures SFTP, l'authentification, la confiance
des clés d'hôte et le nettoyage borné. La réussite des tests sur les sources constitue une preuve pour ces entrées source ;
elle n'établit pas l'acceptation des futures archives npm. G03 et G06 exigent
les mêmes tests et imports publics de consommateur sur la clôture de paquets Core/SSH
sélectionnée, sans aucun alias source voisin pour suppléer un contrat manquant. Après
activation, enregistrez la version en cours d'exécution et répétez les vérifications de rôle, de clé d'hôte et de session
via la CLI et Console sur les nœuds cibles.
