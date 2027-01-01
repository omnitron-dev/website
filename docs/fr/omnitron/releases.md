---
id: "fr/omnitron/releases"
slug: "/fr/docs/omnitron/releases"
title: "Publications et vérification"
description: "Compilez à partir de commits projet et runtime épinglés, vérifiez les artefacts, attestez sur une pile et conservez un chemin de récupération."
locale: "fr"
canonicalId: "omnitron/releases"
canonicalSha256: "e028a816d5103a3f"
---

# Publications et vérification {#releases-and-verification}

`omnitron release` sépare la compilation d'un artefact de son déploiement. Une publication enregistre le **commit du projet** et le **commit d'Omnitron** utilisés pour compiler ses applications. La compilation s'exécute dans des clones propres et stocke ses portes de validation, ses artefacts et son manifeste.

## Développement SDK local et déploiements depuis le registre {#local-sdk-development-and-registry-deployments}

[Configurez le registre](../getting-started/package-registry.md#project) pour votre espace de travail. Attribuez au runner de compilation un lecteur distinct. Vérifiez que les versions épinglées sont disponibles avant de créer une publication.

Validez les versions exactes de la plateforme dans votre catalogue pnpm et le fichier de verrouillage du registre qui en résulte. Avec un checkout local du framework, `omnitron sdk init` prépare un petit hook pnpm pour le dépôt consommateur. Validez ce hook et son fichier de verrouillage mis à jour. Arrêtez les applications de l'arbre de travail avant de basculer leurs dépendances installées. Depuis l'espace de travail consommateur :

```sh
omnitron sdk dev /work/framework --stack dev
```

La commande compile les paquets sélectionnés et vérifie leur résolution physique à travers les importateurs de l'espace de travail. Un profil privé sous `.omnitron/dev-sdk` fournit les surcharges locales et le verrou pnpm aux installations normales, aux commandes de test et aux IDE. Laissez la commande s'exécuter pendant que vous modifiez la plateforme. Elle surveille les modifications des sources, attend que les compilations réussissent, puis actualise les applications en ligne concernées dont la politique de surveillance est activée dans la pile locale nommée. Un frontend Vite peut servir les modules compilés des paquets sélectionnés via son chemin HMR habituel. Omettez `--stack` pour gérer vous-même le rechargement des applications. Utilisez `--no-watch` pour installer le profil séparément. Reprenez avec `omnitron sdk dev --stack dev`. La sélection enregistrée persiste, mais le watcher est un processus de premier plan : il s'arrête lorsque cette commande se termine.

La modification de la sélection conserve d'abord l'installation actuelle des dépendances et les sorties de compilation dans `OMNITRON_DEV_CACHE`. Cette copie de récupération est distincte des sauvegardes de base de données d'application : elle permet à `sdk recover` de restaurer exactement les octets précédents du SDK sans recompilation ni nouvelle résolution de dépendances. Placez le cache sur un volume de développement disposant d'un espace suffisant pour le volume d'octets conservés indiqué. Une recompilation ponctuelle explicite ou un démarrage vérifié conserve également une copie de récupération lorsque la sélection est déjà active. Un hit du cache Turbo peut toujours remplacer des fichiers dans le répertoire de sortie.

À partir d'Omnitron 0.4.13, chaque ligne de progression du SDK nomme la phase suivante et indique la durée de la phase terminée ainsi que le temps total écoulé. L'inventaire mesure les fichiers sélectionnés. La rétention les copie et vérifie les copies. La vérification recontrôle les fichiers d'origine et enregistre la preuve de récupération. Le total en Mio signalé couvre les dépendances et les sorties générées.

Les lectures de fichiers, les vérifications d'entrées, le hachage des reçus, la vérification des archives et les copies indépendantes s'exécutent avec une concurrence bornée (copies parallèles d'arborescences sœurs sur des voies partagées, hachage sur thread de travail annulable pour les arborescences non triviales, et budget partagé de descripteurs de fichiers lors de la vérification des archives du framework installées). Les lignes de progression signalent les fichiers réguliers terminés, les liens symboliques et les Mio logiques au plus une fois toutes les 2 secondes pendant `retain` et une fois lors de `verify` (couvrant les octets logiques, y compris les candidats de cache écartés et les fichiers clonés, et non l'utilisation physique du disque). La preuve enregistre le contenu, les modes et les liens symboliques dans un ordre déterministe. Si la copie échoue, tous les rédacteurs actifs se terminent avant que le répertoire de staging privé ne soit supprimé. La récupération refuse les modifications externes ou une écriture interrompue dont la propriété ne peut pas être établie. Arrêtez les consommateurs de source avant la récupération ; un délai d'attente expiré ne prouve pas qu'un ancien rédacteur s'est arrêté.

Pour une pile d'arbre de travail arrêtée intentionnellement, confirmez d'abord que son dernier arrêt a conservé l'infrastructure. Obtenez une nouvelle vérification de démarrage sur cet état arrêté, puis transmettez son condensat au watcher du SDK :

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Le watcher compile le SDK et demande un démarrage pour cet arrêt. Les premières générations d'applications confirmées établissent les reçus du SDK. Si la réponse est perdue, inspectez l'état signalé avant de réessayer. Les applications qui gèrent leur propre HMR (`watch: false`) sont signalées séparément. Ajoutez `--no-watch` pour un seul démarrage vérifié.

`omnitron --json sdk status` signale l'origine active et le nombre d'importations vérifiées. Ajoutez `--explain` pour obtenir un diagnostic hors ligne comparant les métadonnées du registre local, la révision/l'arborescence du checkout, le fichier de verrouillage/les entrées, les versions résolues du SDK et `previous.identity` (identifiant les anciens reçus macOS comme `device-changed-without-uuid` — les nouveaux reçus macOS lient l'UUID du volume APFS et l'inode afin que les remontages restent vérifiables, et `verifyPreparedRegistryInputs` prend en charge la migration depuis les anciens reçus basés sur le numéro de périphérique) sans contacter le propriétaire d'exécution (`admission: "not-checked"`).
Ajoutez `--stack dev` pour vérifier les reçus existants par rapport aux générations actuelles du propriétaire, y compris les chaînes de mises à jour runtime `local-sync` acceptées et vérifiées via la ligne de base `registrySdk` en lecture seule enregistrée lors de la préparation locale vérifiée du runtime (qui résout une limite `registeredPath` liée vers son `root` physique et ne modifie jamais les reçus d'installation ni n'autorise la sélection ou la récupération du SDK).
Pour confirmer un nouveau lancement `preserve` (ou une modification limitée aux fichiers `staticCheckoutFiles` déclarés) sur un SDK de registre accepté inchangé sans toucher aux autres piles, exécutez `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]` (ou `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Lors de l'inspection de projets locaux pairs qui épinglent un pnpm différent pendant `sdk registry --prepare/--check/--review`, définissez `OMNITRON_SDK_INSPECTION_PNPM` sur un chemin exécutable pnpm absolu. Voir [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/SDK-REATTEST.md).
Après avoir arrêté les applications qui utilisent le SDK de développement, choisissez la commande qui correspond à la distribution dans le fichier de verrouillage du projet.

| Distribution du projet | Retour depuis le développement | Vérification |
| --- | --- | --- |
| Paquets npm | `omnitron sdk registry` | Les versions installées et les sommes SHA-512 correspondent au fichier de verrouillage gelé du registre. |
| Archives SDK validées dans Git | `omnitron sdk vendored` | Les blobs Git des archives, les empreintes du fichier de verrouillage, les fichiers de paquets installés et les dépendances transitives du framework correspondent. |

Définissez `omnitron.release.frameworkInput` dans le manifeste du paquet racine sur `"registry"` ou `"vendored"` pour exiger cette entrée lors des compilations de publication. Pour une publication vendored, fournissez la révision complète du framework avec `--omni-commit` et le dépôt source pour la reproduction. Le compilateur vérifie les archives avant d'installer le projet. Utilisez `omnitron sdk recover` si un changement de distribution a été interrompu.

## Recompiler un artefact {#rebuilding-an-artifact}

Une compilation ciblée résout les mêmes noms de piles que le démon. Elle lit `omnitron.stacks.json` depuis le répertoire enregistré dans le checkout propre, puis applique les déclarations du fichier d'écosystème avec priorité en cas de collision de noms. La sélection d'artefacts, les programmes de migration de base de données et les fichiers statiques de passerelle utilisent cette table résolue. Un fichier de piles invalide arrête la compilation.

Enregistrez le répertoire contenant la configuration de l'écosystème. Le compilateur clone l'ensemble du dépôt au commit sélectionné et lit cette configuration depuis son chemin enregistré. À partir de là, il recherche le `pnpm-lock.yaml` validé le plus proche en remontant jusqu'à la racine du dépôt. Le répertoire de ce fichier de verrouillage régit l'installation des dépendances, les compilations de l'espace de travail et les portes de validation. Une configuration imbriquée peut partager le fichier de verrouillage du monorepo. Le manifeste enregistre son chemin relatif dans `project.directory`.

Déclarez `@omnitron-dev/titan` comme dépendance d'exécution de chaque application bootstrap. Lors de l'empaquetage, le compilateur résout son point d'entrée public dans le graphe d'applications installé. Une dépendance Titan fournie uniquement par un espace de travail parent échoue à cette vérification avant qu'une archive ne soit écrite.

Compilez à partir de commits propres du projet et du framework avec les fichiers de verrouillage enregistrés et leur gestionnaire de paquets épinglé. L'horodatage de compilation dans un paquet de framework propre correspond à l'heure du commit ; l'enregistrement de publication consigne le moment où la compilation s'est réellement exécutée. Une exportation source sans métadonnées Git peut fournir `SOURCE_DATE_EPOCH` en secondes Unix entières pour l'horodatage de compilation. La CI compare le SHA-256 de deux archives compilées et empaquetées indépendamment et vérifie que la modification du contenu d'un fichier ou de la permission d'exécution modifie l'empreinte.

Des empreintes d'archive égales identifient les octets livrés. Elles n'identifient pas à elles seules un processus en cours d'exécution et ne prouvent pas que des dépendances natives compilées pour macOS fonctionneront sous Linux. Utilisez le reçu de lancement et le runtime de destination pour vérifier une pile.

### Choisir le stockage de compilation {#choose-build-storage}

Le compilateur natif, le catalogue des publications, l'inspection d'artefacts et l'élagage utilisent le même répertoire `OMNITRON_RELEASES_DIR`. Sans cette variable, les publications résident dans `$OMNITRON_HOME/releases` (par défaut : `~/.omnitron/releases`). Définissez cette variable dans l'environnement du contrôleur et de la CLI pour placer les checkouts sources, les dépendances de compilation installées, les journaux et les artefacts sur un disque dédié.

Créez d'abord les répertoires sur un disque de compilation monté. Par exemple :

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Le répertoire des publications doit être absolu et déjà exister. Un disque indisponible fait échouer l'opération ; Omnitron ne crée pas de chemin de montage de remplacement et ne se rabat pas sur le disque système. Les sorties de compilation temporaires utilisent un répertoire privé unique sous la racine temporaire du système d'exploitation (`TMPDIR` sur macOS/Linux, `TEMP`/`TMP` sur Windows). Chaque enfant reçoit ce répertoire privé ; une fin normale, un échec et une annulation le suppriment. Une interruption brutale du processus de compilation peut laisser des données temporaires derrière elle. Gardez la racine temporaire courte lorsque les tests créent des sockets Unix. `--keep-source` conserve les checkouts sources, mais pas les fichiers temporaires.

Le choix du stockage appartient à l'hôte. Les surcharges d'environnement par compilation ne peuvent pas modifier ces chemins. Changer de répertoire ne migre pas un catalogue existant : conservez ses artefacts et ses enregistrements, et coordonnez tout déplacement avec les compilations et déploiements actifs. Un contrôleur en cours d'exécution doit recevoir le même paramètre via son activation normale et vérifiée.

### Qualifier une copie de travail distincte {#qualify-a-separate-working-copy}

Installez les dépendances dans chaque copie extraite avec la cible Node et la version de pnpm épinglées par le projet. Conservez `verifyDepsBeforeRun: error`. Un lien symbolique vers l'intégralité du `node_modules` d'une autre copie extraite réutilise également l'état de l'espace de travail et les liens de cette copie ; des fichiers de verrouillage identiques ne suffisent pas à en faire l'installation de la copie courante. Partagez plutôt le [magasin adressable par contenu](https://pnpm.io/symlinked-node-modules-structure) du gestionnaire de paquets. Sur une copie fraîchement extraite, exécutez normalement les vérifications déclarées du projet :

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Utilisez `--offline` pour l'installation lorsque le magasin contient déjà tous les paquets requis. Un paquet manquant constitue un prérequis non satisfait. Conservez intacts le fichier de verrouillage, les vérifications d'intégrité des archives et les scripts de build autorisés. Exécuter directement un binaire de test sous-jacent peut aider à diagnostiquer un échec, mais ne prouve pas que le point d'entrée normal du gestionnaire de paquets a réussi. Les dépendances natives doivent correspondre à la version de Node, au système d'exploitation et à l'architecture sélectionnés.

Les vérifications sur la copie de travail couvrent les fichiers présents lors de cette exécution. Pour une release, commitez les sources voulues et utilisez le builder existant. Celui-ci crée des clones neufs, installe les dépendances à partir du fichier de verrouillage figé et enregistre les portes et artefacts déclarés. Pour les archives de framework vendored, fournissez leur révision source complète ainsi qu'un dépôt local qui la contient ; le builder reproduit et vérifie leurs octets. La reproduction exécute le `pnpm run build` déclaré du framework, y compris toutes les étapes auxiliaires de génération et de déclaration, avec les lectures du cache Turbo désactivées. Elle ne lui substitue pas une liste partielle de tâches. Le résultat doit correspondre au SHA-512 de chaque archive commitée avant l'installation de l'application ou l'exécution des portes. Un dépôt Git local est une source prise en charge et ne nécessite pas de push.

Les builds actuels des paquets SDK résolvent le compilateur depuis le fichier de verrouillage de l'espace de travail. Pour un SDK historique, conservez les outils de build requis par cette révision dans le `PATH` du builder isolé. Si ses scripts de build appellent `npx`, incluez le CLI npm fourni avec la distribution Node.js épinglée. Exécutez le build déclaré du paquet dans la même image, avec le même `PATH` et la même politique réseau, avant de qualifier la release complète. Le reçu du build complet identifie les artefacts produits.

Un répertoire de contrôleur isolé maintient les enregistrements et sorties de qualification hors du registre d'un contrôleur en cours d'exécution. Créez un répertoire neuf pour la tentative, laissez son démon arrêté et utilisez le même répertoire pour les deux commandes :

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Enregistrez le répertoire contenant `omnitron.config.ts`, qui peut être imbriqué dans un monorepo. Déclarez les portes via `omnitron.release.gates` dans le `package.json` de l'espace de travail ou via son fichier `scripts/gates.mjs` existant (qui doit être un blob Git régulier dans le commit épinglé), jamais les deux. Le champ optionnel `omnitron.release.gateTimeoutMinutes` associe les noms déclarés dans `omnitron.release.gates` à des délais en minutes entières (`1..1440`, `120` minutes par défaut, enregistrés dans chaque `GateOutcome.timeoutMs`). Le builder vérifie les noms des portes dans `package.json`, les délais d'expiration, les entrées Git `omnitronEsbuildRecovery` et le corps des scripts — ainsi que la présence et le type de `scripts/gates.mjs` — par rapport au commit Git épinglé après l'installation et avant **chaque** script de porte, afin que les hooks de cycle de vie ne puissent pas modifier la politique des portes après le checkout. Sans aucune des deux déclarations, le manifeste enregistre `not-run` ; un artefact ne constitue pas une preuve de réussite des tests. `OMNITRON_HOME` isole l'état du contrôleur, pas les bases de données de test, les ports applicatifs ni les services externes. Configurez-les séparément pour les vérifications du projet.

### Conserver la sémantique de résolution du gestionnaire de paquets {#keep-package-manager-resolution-semantics}

Une release vérifiée préserve le graphe de dépendances de production installé depuis son fichier de verrouillage figé. La réutilisation de build hache les règles d'override pnpm effectives, leur ordre ainsi que le contenu des archives d'override locales. Les fichiers qualifiés par version, les alias, les sélecteurs propres au parent et les suppressions de dépendances participent donc à la même identité de build sans être convertis vers les règles d'un autre gestionnaire de paquets. Modifier les octets d'une archive au même chemin invalide la réutilisation ; une copie extraite identique à un autre chemin temporaire ne l'invalide pas. Les archives d'override locales doivent rester à l'intérieur de l'espace de travail sélectionné et conserver leurs octets vérifiés.

Un bundle source installable par npm constitue une sortie différente. Les formes d'override qu'il prend en charge sont plus restreintes. En particulier, `parent>child` dans pnpm cible un enfant direct, alors qu'un override imbriqué npm affecte également les descendants plus profonds. Omnitron refuse toute conversion non prise en charge plutôt que d'en élargir la portée. Les archives locales qualifiées par version nécessitent également le chemin de release vérifié :

```bash
omnitron release build <project>
```

Cela empaquette le graphe installé vérifié pour la cible sélectionnée. Cela n'assouplit ni les vérifications des sources, du fichier de verrouillage et des archives, ni les contrôles d'admission à l'exécution. Consultez la [sémantique native des overrides pnpm](https://pnpm.io/settings/dependency-resolution#overrides) et la [sémantique des overrides de bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Séparer l'identité du dépôt des identifiants d'authentification {#keep-repository-identity-separate-from-credentials}

Les adresses de dépôt deviennent une provenance publique du build dans le CLI, Console et les manifestes exportés. Utilisez un gestionnaire d'identifiants Git ou un agent SSH pour l'authentification. Les builds de release rejettent les URL distantes contenant des informations utilisateur HTTP, des mots de passe, des paramètres de requête ou des fragments avant même de cloner ou d'enregistrer ces adresses. Les noms d'utilisateur SSH ordinaires et les chemins de dépôt locaux restent pris en charge.

Un manifeste existant non sûr ou mal formé est signalé comme **manifeste invalide**, avec un motif de refus sûr ; il n'est pas présenté comme un build inachevé. Le catalogue retient ses métadonnées brutes, y compris les manifestes producteurs embarqués. L'admission vérifie ces mêmes identités sans modifier leurs octets épinglés. Restaurez un manifeste d'origine vérifié ou créez une nouvelle release avec un dépôt distant sans identifiants ; modifier un manifeste sélectionné invalide son condensat.

### Opérations indépendantes par projet {#independent-project-operations}

Une équipe projet peut soumettre un build de contrôleur depuis le CLI ou via **Releases → Build** dans Console. Les deux soumettent au même service Netron. L'identifiant de tâche renvoyé identifie le travail d'un client à l'autre. Fermer le client laisse la tâche sous la supervision du contrôleur.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Exécutez `omnitron --json release preflight` pour inspecter les outils installés, les créneaux de build et la prise en charge de la publication. La boîte de dialogue de build dans Console lit les mêmes capacités et respecte les contrôleurs plus anciens dotés d'un seul builder exclusif. Des projets différents peuvent être compilés simultanément. Une soumission en double est refusée avec l'identifiant de tâche existant. Utilisez cet identifiant pour suivre ou annuler la tâche. Le contrôleur lance jusqu'à deux builds par défaut, ou un seul sur un builder monocœur. Définissez `releaseBuildConcurrency` dans la configuration de l'instance en fonction de la capacité CPU, mémoire, disque et des services de test. Les projets supplémentaires attendent dans l'ordre de soumission. L'annulation d'une tâche en file d'attente la retire avant l'installation ou l'exécution. Chaque tâche en cours dispose de son propre répertoire source, de ses journaux, de ses groupes de processus et de son signal d'annulation.

Les tâches en file d'attente et en cours d'exécution apparaissent dans la vue **Releases** du projet. L'espace de travail global affiche les tâches actives sur l'ensemble des projets. Les opérateurs peuvent annuler une tâche. Les lecteurs peuvent inspecter sa progression. Les surcharges d'environnement exigent un accès administrateur. L'historique des tâches conserve les noms des variables d'environnement et omet leurs valeurs. Après un redémarrage du contrôleur, un manifeste final permet de récupérer le résultat. Une tâche incomplète est identifiée comme interrompue et reste disponible pour inspection. Effectuez une nouvelle soumission pour la relancer.

#### Déployer une release qualifiée {#deploy-a-qualified-release}

Effectuez le build sur une machine correspondant à la cible d'exécution, y compris l'exécutable Node, l'ABI et la libc. Le point d'entrée au premier plan `release build` prend en charge les builders CI isolés sans contrôleur opérationnel. Un magasin de releases partagé compatible S3 et configuré transporte les releases qualifiées entre un builder et un contrôleur. L'index est publié une fois que tous les octets sont arrivés. Les écrivains actuels adressent chaque charge utile par SHA-256 et valident un index au format 2 à l'aide d'un PUT S3 conditionnel. Des éditeurs concurrents produisant des builds différents sous le même identifiant ne peuvent pas écraser la charge utile retenue. Les mesures concurrentes d'un même build fusionnent avec l'index courant. Les lecteurs vérifient chaque charge utile ainsi que le manifeste avant d'installer la release.

Mettez à niveau les contrôleurs qui publient vers un magasin partagé ou en récupèrent des releases avant d'activer les écritures au format 2. Les lecteurs actuels acceptent également le format 1. Un ancien index inchangé reste au format 1. Mettre à jour son contenu ou lancer une réparation publie un instantané vérifié au format 2. Les applications déjà installées utilisent leur sélection locale. Le point de terminaison S3 doit prendre en charge les PUT conditionnels et les ETag forts.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

**Releases → Build a release** propose **Publish verified build to shared store** lorsque le contrôleur annonce une destination configurée. Les deux clients soumettent la même tâche. La publication démarre une fois que toutes les portes ont réussi et que les artefacts demandés sont construits. Le reçu final inclut le SHA-256 de l'index. Si un contrôleur perd la réponse, inspectez la tâche et utilisez `release push <id>` pour réconcilier le build terminé. Un builder isolé peut toujours exécuter un build au premier plan et publier son répertoire vérifié avec `release push` depuis une machine configurée.

**Releases → Deploy** et la boîte de dialogue de release de la pile acceptent une sélection du catalogue ou un identifiant de release exact. La vérification initiale est en lecture seule. **Fetch and verify** transfère une release manquante dans le catalogue du contrôleur et répète l'admission sur la cible. La préparation met également en scène les archives installées pour une pile locale. Les opérateurs sur différentes piles qui demandent la même release manquante partagent le téléchargement. Un répertoire local incomplet reste intact pour investigation. Un `stack start --release` explicite peut récupérer la release directement depuis le magasin configuré. La reprise automatique utilise la sélection installée.

Lors d'un démarrage, le CLI interactif et Console affichent l'évolution des observations des nœuds et des applications pour le projet, la pile et la release sélectionnés. La boîte de dialogue permet d'ouvrir la pile pendant que l'exécution se poursuit. Un transfert terminé ou un flux de progression indisponible ne clôt pas le démarrage. Après le déploiement, inspectez les reçus de lancement et l'état de disponibilité de l'application. Le retour en arrière utilise la release vérifiée précédente via les mêmes opérations d'admission et de démarrage. Vérifiez la compatibilité de la base de données et conservez un point de restauration propre à la pile lorsqu'une migration modifie des données persistées.

Les créneaux de build et les baux de déploiement protègent des ressources distinctes. Sur des nœuds disjoints, les projets se déploient indépendamment. Les déploiements immuables attendent jusqu'à cinq minutes la fin d'un écrivain identifié sur un nœud partagé. Définissez `settings.deploymentLeaseWaitSeconds` entre 0 et 1800 dans la déclaration de la pile. La valeur zéro signale immédiatement la contention. `stack progress` et la vue de déploiement de Console affichent le nœud occupé ainsi que la pile qui le détient. Les autres nœuds acquis sont libérés pendant l'attente. Un nouveau contrôle d'admission précède la première mutation après une contention. Une commande distante non résolue nécessite une inspection. Tous les nœuds cibles doivent être joignables pour acquérir leurs baux lors d'un déploiement immuable.

La conception du plan de contrôle décrit les limites de propriété et les scénarios de défaillance pour les hôtes partagés. [Audit et conception du déploiement multi-projets](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecter la provenance des migrations {#inspect-migration-provenance}

Un artefact d’application enregistre son paquet Git propriétaire dans
`artifacts[].packageSource`. La table `migrations` identifie les fichiers de
migration suivis ; `migrationPrograms` identifie les modules d’entrée
explicitement déclarés, y compris les registres dont les noms de fichiers ne
contiennent pas `migrations`.

Chaque entrée déclarée enregistre le chemin source, le blob Git et le SHA-256,
ainsi que le chemin compilé et le SHA-256 issus de la clôture réellement
empaquetée. Le constructeur utilise la même propriété de base de données et les
mêmes surcharges de pile que le déploiement. Avec `--for <stack>`, il
enregistre les déclarations de cette pile. Sans pile sélectionnée, il combine
les piles configurées et refuse les liaisons conflictuelles. Il vérifie les
fichiers physiques et les octets sources commités sans évaluer le code de
l’application ni celui des migrations.

La provenance du programme ne prouve pas quelles migrations ont été exécutées
dans une base de données, ni n’inventorie chaque fichier source importé. Un
registre peut changer lors de l’ajout d’une migration ; son empreinte est
distincte de la table immuable des fichiers de migration. L’exécuteur Kysera
partagé reste chargé de comparer les corps des migrations appliquées avec
l’historique de la base de données. Les applications importées conservent les
enregistrements du producteur. Des enregistrements manquants dans un artefact
plus ancien signifient **inconnu**, et une table de fichiers de migration vide
ne prouve pas l’absence de programmes de migration.

### Inspecter une archive sans l’exécuter {#inspect-an-archive-without-running-it}

Utilisez le point d’entrée public `@omnitron-dev/omnitron/release-archive`
lorsque l’outillage doit inspecter des modules compilés, des binaires natifs ou
des ressources statiques hors ligne :

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Obtenez `trustedManifestSha256` à partir de la sélection de release examinée,
indépendamment du magasin inspecté. Le résultat inclut l’artefact consommateur,
son producteur et sa cible d’origine, la clôture vérifiée, ainsi que la taille
et le SHA-256 de chaque fichier demandé. Le magasin par défaut peut être
remplacé avec `releasesRoot`.

L’inspection réutilise le chargement de la release, l’extraction bornée et la
vérification complète de la clôture. Elle accepte une cible différente de la
machine d’inspection et n’importe jamais le code de l’application, ne démarre
jamais de propriétaire et n’enregistre jamais d’installation. Les fichiers
demandés doivent être des membres réguliers physiques. Le hachage est effectué en
flux continu ; `includeContents` active l’inclusion d’au plus 4 Mio par fichier
et 16 Mio par requête. Il peut y avoir jusqu’à 64 fichiers demandés, en plus de
l’entrée de lancement. Les copies temporaires privées sont supprimées en cas de
succès comme d’échec. Les limites de ressources du vérificateur d’arborescence
complète existant continuent de s’appliquer.

Cela prouve l’intégrité par rapport au manifeste de confiance, mais pas
l’autorisation de déploiement, la réussite des contrôles de release, le
comportement de l’application ni la sûreté des migrations. Une archive héritée
sans point de lancement compilé, clôture ou cible enregistrés est refusée. Le
chargeur partagé vérifie toutes les archives de la release sélectionnée ; ainsi,
un artefact voisin absent ou corrompu entraîne également le refus de
l’inspection.

### Faire correspondre la cible d’exécution {#match-the-execution-target}

Une archive d’application vérifiée contient son code compilé, ses dépendances de
production, ses paquets optionnels installés et ses dépendances peer résolues.
Construisez-la avec le système d’exploitation, l’architecture, le binaire Node et
la libc cibles. `omnitron release show <release>` et **Releases → Built with**
affichent la cible. Les manifestes plus anciens affichent *Target not recorded*.
La sortie JSON inclut également l’empreinte de l’exécutable Node.

L’application possède son SDK complet et son adaptateur d’amorçage.
L’installation locale et l’installation distante préservent le même graphe de
dépendances archivé : les octets des paquets, les dépendances peer, les
dépendances optionnelles et les identités de modules restent ceux admis par la
compilation. Un propriétaire mis à jour indépendamment fournit la supervision
des processus et l’exécutable Node exact ; il ne remplace pas les paquets Titan
ou Omnitron de l’application. Le commit du SDK de l’application et le commit du
propriétaire sont des identités distinctes et peuvent différer.

Les deux chemins utilisent la même extraction d’archive bornée et la même
vérification de clôture. Avant l’exécution, ils vérifient l’empreinte et la
taille de l’archive, le point de lancement compilé, le graphe de paquets privé,
la charge utile complète, la cible et les options Node autorisées. La livraison
vérifiée s’exécute hors ligne, sans installer de dépendances ni relier le
graphe. Une non-concordance refuse l’opération avec sa cause ; recompilez pour
la cible requise ou corrigez l’entrée déclarée au lieu de modifier une archive
installée.

L’admission distante et la livraison vérifiée utilisent la même sonde native
authentifiée du propriétaire. Elle vérifie le superviseur enregistré, le
processus actif, l’environnement d’exécution scellé et le protocole privé
d’exécution résidente Netron 1. La sonde mesure la cible avec l’exécutable Node
réel du propriétaire, indépendamment du contrôleur et du shell de connexion SSH.
L’admission compare la plateforme, l’architecture, la version de Node, l’ABI
native, le SHA-256 de l’exécutable et la libc avec le producteur de chaque
artefact. Un commit de framework correspondant ne peut pas se substituer à cette
preuve ; des commits de framework différents sont valides.

Le backend récepteur fournit l’extracteur depuis son environnement d’exécution
attesté ; le propriétaire fournit la liaison d’exécution. L’identifiant du
propriétaire, le PID et l’époque du contrôleur sont vérifiés avant la
livraison, l’enregistrement et le démarrage. Un protocole inconnu, un démon
couplé ou une autorisation modifiée refuse l’opération. Ces vérifications
préservent les exigences existantes de rôle et de cloisonnement des
destinataires ; elles ne constituent pas une transaction entre nœuds. Un
propriétaire plus ancien peut exécuter le propre SDK compatible de son
application sans revendiquer les fonctionnalités de reçu de lancement plus
récentes.

Le paramètre facultatif `NODE_OPTIONS=--max-old-space-size=<MiB>` doit
correspondre à la valeur enregistrée dans l’archive. Les chemins de modules,
chargeurs et préchargements supplémentaires ne peuvent pas être attestés. Après
le démarrage, le propriétaire vérifie le point d’entrée de l’application,
l’environnement d’exécution et l’arborescence de fichiers installée. Le reçu de
lancement permet à la CLI et à la Console de distinguer l’historique de livraison
de la release réellement exécutée par un processus.

### Interpréter un démarrage distant après une réponse perdue {#remote-start-evidence}

Une connexion interrompue laisse deux questions distinctes. Le nœud récepteur
a-t-il démarré l’application ? Le contrôleur peut-il confirmer quelle release est
en cours d’exécution ? Vérifiez le reçu de lancement du récepteur, le nombre
d’applications en ligne et la santé des applications avant de répéter un
démarrage.

Le contrôleur peut lire le diagnostic délimité du récepteur après la perte
d’une réponse SSH. Il distingue un résultat en attente, un délai d’expiration,
une connexion perdue avec le démon et une configuration modifiée. Un démarrage
partiel peut inclure le nombre d’applications en ligne. La sortie brute de la CLI
reste sur le nœud récepteur.

Le provisionnement peut attendre jusqu’à deux minutes lorsque les seules
vérifications non terminées sont les premières sondes de santé Docker. Il
vérifie les mêmes identités de conteneurs et le résultat complet du
provisionnement avant l’installation de l’application.

### Épingler une pile locale {#pin-a-local-stack}

Une pile locale peut garder son code applicatif séparé de la copie de travail du
développeur. Sa release sélectionnée identifie l’archive et le manifeste
utilisés pour les démarrages futurs. La configuration du projet enregistré
continue de fournir ses répertoires de travail, son environnement, ses
emplacements de données et son infrastructure. Une pile qui n’a jamais
sélectionné de release continue de démarrer depuis son arborescence de travail.

L’admission compare les entrées sources de la configuration avec le commit de la
release. Les importations relatives peuvent atteindre des configurations voisines
ou des fichiers partagés n’importe où dans le même dépôt ; ces fichiers et les
répertoires de configuration livrés participent à la vérification. Un lien
symbolique utilisé et sa cible résolue participent tous deux : modifier
uniquement le lien ne peut pas sélectionner silencieusement une autre
configuration ayant des octets actuels identiques. Chaque lien utilisé doit être
suivi, y compris les liens dans les chemins de répertoires ; sa cible résolue
doit rester à l’intérieur du même dépôt et ne peut pas être une entrée source
ignorée. Les mêmes règles s’appliquent aux liens utilisés par les fichiers de
configuration livrés. Les liens non suivis ou sortant du dépôt, les cibles
ignorées, le code importé en dehors du dépôt et les sources situées dans un
sous-module Git sans sa propre liaison vérifiée refusent l’admission.

Une erreur d’inventaire des entrées arrête la préparation ; elle ne réduit pas
silencieusement l’ensemble des fichiers vérifiés. Les fichiers d’exécution
ordinaires ignorés, tels que les secrets locaux à la machine lus explicitement
par la configuration, restent des entrées d’exécution dont les octets ne sont pas
vérifiés par rapport au commit de la release. Cette exception ne rend pas
admissibles du code importé ignoré ni la cible ignorée d’un lien symbolique
utilisé. Un reçu de source n’atteste pas chaque fichier externe ou service que
du code de configuration de confiance peut lire.

1. Construisez la release du projet pour la cible d’exécution locale. Chaque
   application a besoin d’une entrée empaquetée et d’un graphe complet de
   dépendances de production. Les applications d’amorçage doivent résoudre leur
   propre adaptateur Titan et Omnitron compatible. Par défaut, l’amorçage
   empaqueté est `dist/bootstrap.js`. Définissez `releaseEntry` sur
   l’application pour sélectionner un autre fichier JavaScript compilé à
   l’intérieur de son paquet.
2. Exécutez `omnitron --json stack prepare-release <project> <stack> <release>`.
   La préparation vérifie les archives et les prépare dans un répertoire privé.
   Elle peut s’exécuter pendant que la pile sert du trafic. Une préparation
   réussie peut signaler `prepared: true`, `ok: false`, `state: "requires-stop"`.
   Les fichiers sont prêts, mais les applications actives utilisent encore le
   code précédent. Pour une pile locale à propriété indépendante,
   `declarations: "refresh-required"` signifie que le contrôleur a besoin des
   déclarations de ce candidat spécifique avant de pouvoir examiner la
   préservation. Un administrateur exécute
   `omnitron topology refresh <project> <stack> --release <release>` pendant que
   le déploiement actuel sert le trafic. Inspectez tout échec de capture par
   application. Vérifiez de nouveau l’admission et exécutez
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   pour passer en revue les ressources réelles avant de planifier l’arrêt. Un
   placement qui nécessite un arrêt signale toujours cet état.
3. Consignez la sélection actuelle depuis
   `omnitron --json stack status <project> <stack>` et convenez d’une fenêtre de
   maintenance applicative. Pour maintenir les bases de données et les autres
   conteneurs de la pile en cours d’exécution, examinez
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, puis
   exécutez le même mode avec `--review <digest>`. Cela arrête les
   applications, désactive la reprise automatique et préserve la propriété de
   l’infrastructure ainsi que la release sélectionnée. Confirmez chaque reçu
   d’arrêt avant de poursuivre. Omettez `--keep-infrastructure` uniquement
   lorsque le plan examiné inclut la suppression des conteneurs. Gardez la
   release précédente ou l’arborescence de travail disponible pour la reprise.
4. Exécutez `omnitron stack start <project> <stack> --release <release>`.
   Vérifiez la disponibilité des applications et les contrôles de santé
   spécifiques à la source. Un démarrage ultérieur simple, y compris lors d’une
   reprise du contrôleur, sélectionne le même manifeste. Les rechargements de
   projet préservent l’entrée de release physique.

Le contrôleur stocke l’identifiant sélectionné et le SHA-256 du manifeste dans
SQLite. Le propriétaire maintient les applications isolées pendant que leurs
définitions changent. Si le propriétaire perd un accusé de réception lors du
basculement, inspectez la pile avant d’émettre un démarrage explicite pour
terminer l’opération. Un contenu de release modifié ou manquant bloque le
lancement.

Avant de tester la reprise sur incident du contrôleur, vérifiez que
`execution.recovery.status` vaut `ready` pour la nouvelle génération. L’arrêt ou
le démarrage d’une application invalide le certificat précédent. Un incident
avant le certificat suivant laisse le propriétaire résident servir ses
applications et le superviseur en attente de réconciliation. Voir
[Reprise après un incident du backend](./backend-handoff.md#recovery-after-a-backend-crash).

Pour revenir en arrière, confirmez que les applications affectées se sont
arrêtées et exécutez la même commande de démarrage avec l’identifiant de release
précédent. Si la source d’origine était l’arborescence de travail, utilisez
`omnitron stack start <project> <stack> --working-tree`. Ce choix affecte les
redémarrages ultérieurs. Les migrations de bases de données, les écritures
externes et les événements arrivés pendant l’indisponibilité nécessitent leur
propre plan de compatibilité et de reprise. Une restauration du code ne restaure
pas ces données.

Un épinglage local nécessite un propriétaire d’exécution indépendant connecté sur
macOS ou Linux ainsi que l’empreinte de l’exécutable Node enregistrée au moment
de la compilation. Une allocation détenue par un autre contrôleur reçoit sa
release de ce contrôleur. Une passerelle locale servant un répertoire statique
mutable issu d’une arborescence de travail ne peut pas utiliser cette sélection
de release. Une application reposant sur un script ou un lien symbolique en
dehors de l’archive doit empaqueter cette dépendance avant de pouvoir être
épinglée.

### Modifier les applications d'une pile locale {#changing-a-local-stacks-applications}

Utilisez la même préparation de release, le même arrêt examiné et le même démarrage explicite lorsqu'une pile locale ajoute ou supprime des applications. Une pile de développement non épinglée utilise le même contrat de propriétaire avec sa configuration enregistrée. Le propriétaire doit annoncer `stoppedStackReconciliation@1`. La commande CLI `stack prepare-release` et l'admission de release de Console indiquent quels enregistrements conservés seront retirés. Un propriétaire plus ancien signale la mise à niveau du propriétaire requise avant que la release sélectionnée ne change.

1. Conservez la configuration précédente, la release et le plan de récupération des données. Préparez la nouvelle configuration et la nouvelle release, y compris les archives producteur complètes pour toutes les applications importées. Le hachage de script d'un worker partagé ne suffit pas à lui seul à épingler le SDK qu'il importe.
2. Examinez et effectuez un arrêt complet de **toute l'ancienne pile**. Son inventaire conservé inclut les applications déjà supprimées de la configuration cible. Utilisez `--keep-infrastructure` lorsque ses bases de données et autres conteneurs doivent rester en place.
3. Démarrez explicitement la nouvelle release. Le propriétaire vérifie les générations arrêtées exactes, libère les surveillances de sources obsolètes, met à jour les définitions conservées et retire les enregistrements en dehors du graphe cible. Il admet ensuite le démarrage normal ordonné par dépendances. Les journaux, les artefacts et l'infrastructure sont préservés.
4. Vérifiez la release observée et l'état de santé de chaque application. Après une interruption du contrôleur, inspectez l'état réel du propriétaire et relancez explicitement le démarrage sélectionné. La récupération à froid lit la même sélection SQLite. Le démarrage et la reprise automatique ne suppriment jamais d'eux-mêmes les applications conservées.

Pour revenir en arrière, arrêtez la pile actuelle, restaurez la configuration précédente et sélectionnez explicitement sa release précédente. Les enregistrements précédemment retirés sont recréés à partir de ces artefacts scellés d'origine. Un plan obsolète, une sortie de processus non confirmée, une opération inachevée ou une écriture durable en échec bloque la transition ; cela n'est pas traité comme une suppression réussie.

Pour les extensions réversibles à une seule application sur un destinataire annonçant `stoppedStackReconciliation`, `omnitron stack check-release` et `omnitron stack start` acceptent `--infrastructure preserve --add-application <name>` (pour une application indépendante sans dépendances de démarrage ni migrations) et `--return-expansion <digest>` (avec `--deployment-review`) pour revenir proprement à l'état précédent.

Une pile de développement distincte peut alors fournir le HMR tandis qu'une pile de services partagés conserve son graphe producteur scellé. La séparation d'une pile mixte existante nécessite toujours un arrêt examiné de toutes les applications appartenant à cette ancienne pile. Cela ne fournit pas d'arrêt public persistant ni de sélection de source par application, et ne rend pas sûr un basculement de toute la pile sans examiner les services partagés qu'il affecte.

### Mode développement et release sélectionnée {#development-mode-and-a-selected-release}

Une pile locale peut exécuter soit son arbre de travail enregistré, soit une release sélectionnée. Un hôte local, un dépôt local du projet utilisé comme `cwd` et `watch: true` n'impliquent pas que le code en cours d'exécution provienne de ce dépôt local. Inspectez l'identité de release observée et le point d'entrée de chaque application. Un serveur web statique empaqueté n'exécute pas Vite et ne fournit pas de HMR ; modifier le dépôt local ne peut pas mettre à jour ce serveur.

La sélection persistante actuelle s'applique à **toute la pile**. `stack start --working-tree` modifie les lancements ultérieurs pour toutes ses applications et nécessite un arrêt examiné de cette pile. `project reread` préserve une release sélectionnée. Il n'existe actuellement aucun basculement durable par application entre le code de l'arbre de travail et celui d'une release. Ne remplacez pas une charge utile installée et ne redéfinissez pas une entrée de propriétaire en privé pour en simuler un : cela contourne la sélection et peut être perdu lors d'une récupération.

Une transition fiable par application exige la même sélection de source persistante au démarrage, lors de la relecture et dans les diagnostics, ainsi qu'une transition de propriétaire limitée aux applications sélectionnées. Elle doit préserver les autres identités de processus, survivre à une interruption du contrôleur et conserver la source précédente pour le retour en arrière. Tant que ce contrat n'est pas implémenté et qualifié, une pile contenant des services scientifiques ou de production partagés ne doit pas être basculée en mode développement comme correctif frontend.

### Utiliser une application d'un autre projet {#use-an-application-from-another-project}

Un consommateur peut épingler une application provenant d'une release producteur construite indépendamment. La release producteur doit déjà exister dans le magasin de releases du contrôleur. Obtenez son ID et son `manifestSha256` exact avec `omnitron --json release show <release-id>` ; Console affiche le même condensat sous **Releases → Built with → Manifest SHA-256**. Enregistrez ces deux valeurs dans la configuration du consommateur :

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Construisez le consommateur via la commande habituelle `omnitron release build`. Elle vérifie les portes de validation du producteur, la taille et le condensat de l'archive, l'entrée figée, la source du paquet et la cible d'exécution. Une ancienne archive sans ces enregistrements ne peut pas être importée. Un alias consommateur modifie le nom de l'application dans sa pile ; il ne reconstruit pas l'archive et ne remplace pas le SDK du producteur. Le consommateur transporte les octets exacts du manifeste du producteur ainsi que son archive, de sorte qu'il reste autonome si la release producteur autonome est ultérieurement supprimée du magasin. Les importations imbriquées conservent chaque référence de producteur et ses résultats de portes indépendants.

Dans **Releases → Artifacts**, développez la source d'une application pour voir son dépôt et son commit producteur, son commit SDK, sa cible et sa chaîne de manifestes. Les sorties texte et JSON de la CLI affichent la même origine par application. Les champs source de premier niveau du consommateur décrivent toujours son propre build. Il s'agit d'entrées de build enregistrées ; les observations de lancement actuelles restent dans **Deployment state**.

Les applications importées utilisent actuellement l'installation de release **locale** vérifiée. Préparez et sélectionnez la release consommateur comme décrit ci-dessus. L'exécutable Node, l'ABI et la plateforme du producteur doivent correspondre au propriétaire d'exécution local, et son propre adaptateur ainsi que ses dépendances doivent rester à l'intérieur de l'archive. Son répertoire de travail par défaut est le paquet installé. Un `cwd` explicite peut désigner des données mutables externes, mais ne doit pas réintroduire de code d'exécution ni de dépendances provenant d'un dépôt local de développement. Une entrée `releaseFrom` ne peut pas non plus surcharger `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ni activer un observateur.

La préparation vérifie le code sans exécuter l'amorçage du producteur. Les détails des prérequis et de la topologie restent inconnus tant que sa déclaration n'est pas disponible via le cycle de vie normal de l'application ; une importation non résolue est signalée explicitement. Lors du remplacement d'une release sélectionnée, les vérifications de migration comparent le paquet producteur réel et ses fichiers de migration existants. Une provenance précédente manquante ou des migrations appliquées modifiées bloquent la mise à jour.

Le déploiement à distance d'une application importée est refusé avant toute modification du provisionnement ou de l'enregistrement. Il nécessite des déclarations de déploiement capturées par le producteur et un propriétaire distant compatible ; une importation locale n'accorde pas ces capacités. Les propriétaires locaux plus anciens peuvent exécuter le paquet vérifié sans signaler de reçu de lancement. La release sélectionnée et les fichiers inspectés restent des preuves utiles, mais ni l'un ni l'autre n'est présenté comme une identité de processus actuelle confirmée.

### Monter un artefact de release dans un service Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Utilisez `infrastructure.artifactVolumes` lorsqu'un service tel qu'une passerelle a besoin de fichiers livrés dans un artefact d'application. Par exemple, une passerelle peut servir le répertoire `dist/public` d'une application épinglée nommée `web` :

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Déclarez `web` dans `apps`. Définissez `enabled: false` lorsque la passerelle sert ses fichiers et que la pile ne doit démarrer aucun processus web. Le générateur de release inclut l'artefact référencé, vérifie la déclaration de montage et enregistre tous les programmes de migration déclarés. La construction de la première release consommateur ne nécessite aucune pile en cours d'exécution ni installation consommateur existante.

Avant de démarrer la pile, préparez et sélectionnez la release consommateur. Omnitron vérifie la charge utile installée et monte son répertoire en lecture seule dans `target`. Le diagnostic de pile dans la CLI et dans Console indique le nom de l'application, du service et de la cible toujours en attente de sélection. La topologie peut afficher le service déclaré avant l'installation de son artefact.

### Lire l'origine de l'application en cours d'exécution {#read-the-executing-applications-origin}

Une application empaquetée peut utiliser le point d'entrée public `@omnitron-dev/omnitron/runtime` pour associer sa sortie durable aux octets admis pour son lancement. L'amorçage normal d'Omnitron fournit `RUNTIME_CONTEXT` via l'injection de dépendances de Titan avant l'initialisation des fournisseurs hâtifs. Cela n'ajoute aucune dépendance envers Omnitron dans Titan lui-même.

`InstalledRuntimeContext` possède deux états explicites :

| État | Signification | Comportement de l'application |
| --- | --- | --- |
| `verified` | L'entrée compilée, la charge utile installée, la liaison SDK, l'exécutable Node et les options autorisées correspondent au reçu d'installation privé. | Enregistrer l'identité du producteur et du consommateur avec la nouvelle sortie. |
| `unavailable` | Le mode développement ou une installation héritée ne dispose pas de contrat d'origine compatible. | Signaler une provenance inconnue ou refuser une opération qui l'exige. |

Des métadonnées mal formées, une charge utile modifiée ou un environnement d'exécution incompatible lèvent `RuntimeOriginVerificationError`. Ces échecs ne deviennent jamais un contexte indisponible. Les processus enfants d'amorçage vérifiés doivent charger les modules compilés depuis la même installation vérifiée. Le développement sur l'arbre de travail conserve son chemin de chargement habituel.

Le contexte vérifié contient `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` et `observedAt`. Les artefacts importés conservent la release, le manifeste, l'archive, le commit du projet et le commit SDK du producteur d'origine. Le consommateur enregistre séparément la release sélectionnée et l'alias de l'application. La préparation locale et la génération de reçu distant utilisent la même correspondance d'origine. Lorsqu'un propriétaire compatible vérifie une liaison consommateur, la CLI et Console regroupent ses applications sous cette release sélectionnée et conservent chaque producteur d'origine dans les preuves détaillées. Des producteurs différents au sein d'une même release consommateur ne sont donc pas confondus avec des déploiements conflictuels. Des preuves consommateur manquantes ou mal formées ne deviennent jamais une sélection confirmée ; les reçus de lancement hérités conservent leur signification d'origine.
Les importations distantes restent soumises aux restrictions de déploiement décrites ci-dessus.

`ownerAttestation` est explicitement `null` : la vérification de la charge utile au démarrage n'est ni un reçu de lancement du propriétaire de processus ni une vérification continue de la mémoire en cours d'exécution. Un propriétaire plus ancien peut exécuter l'application tandis que son identité de lancement reste non signalée. Le SDK de l'application ne peut pas ajouter de capacités de propriétaire non prises en charge.

Pour un script compilé autonome, appelez `verifyInstalledRuntime(new URL(import.meta.url))` avant de commencer le travail. Cela vérifie l'entrée réelle du script ; les variables d'environnement, le HEAD Git d'un dépôt local source et une version de paquet ne peuvent pas s'y substituer. Les DTO navigateur peuvent utiliser `ArtifactIdentity`, `assertArtifactIdentity` et `parseArtifactIdentity` depuis `@omnitron-dev/omnitron/runtime/identity` sans importer d'API de système de fichiers ni de processus. L'analyse valide les six champs d'identité ; elle n'admet pas un artefact et ne prouve pas qu'un appelant a fourni des métadonnées véridiques.

Pour un collecteur de données, validez une session d'ingestion avec ce contexte avant d'ouvrir un flux externe, et préservez cette identité de session tout au long du traitement en aval. Ne réétiquetez pas des lignes historiques ou les messages d'un autre producteur avec l'environnement d'exécution de l'agrégateur actuel. Gardez explicite l'absence de preuves historiques.

### Empaqueter une release spécifique à un projet {#package-a-project-specific-release}

Utilisez le point d'entrée sans interface `@omnitron-dev/omnitron/release-archive` lorsqu'un projet ajoute son propre manifeste signé ou des artefacts natifs. Peuplez un répertoire de préparation neuf avec les fichiers approuvés, puis générez les hachages avant d'ajouter votre manifeste.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejette les liens symboliques. Le rédacteur d'archive prend également en charge les liens relatifs internes pour les graphes de dépendances, trie les entrées, préserve les bits exécutables et supprime les horodatages du système de fichiers. La création exclusive protège une release existante lorsque deux générateurs terminent en même temps.

## Construire et inspecter {#build-and-inspect}

Enregistrez le projet et commitez son fichier `pnpm-lock.yaml`. Le commit de projet
sélectionné détermine la façon dont le contrôleur obtient le framework.

- **Registre de paquets.** Déclarez `@omnitron-dev/omnitron` dans un importateur
  d'espace de travail. Le contrôleur résout la configuration de registre du projet,
  vérifie les archives d'origine par rapport aux empreintes SHA-512 du fichier de
  verrouillage, contrôle leur commit source commun et vérifie les fichiers des paquets
  installés. Un checkout Omnitron voisin n'est pas nécessaire. Les archives doivent
  contenir un `gitHead` complet ; les paquets plus anciens dépourvus de cette preuve
  ne peuvent pas établir leur commit de framework. Les identifiants de registre
  relèvent de la configuration du gestionnaire de paquets, et non du manifeste de
  version.
- **Archives de framework commitées.** Un espace de travail peut épingler des archives
  tar locales du framework dans Git. Fournissez le commit source exact avec
  `--omni-commit <sha>`. Le générateur de versions construit indépendamment ce commit
  à partir de la source sélectionnée, compare le contenu des paquets avec les
  archives, contrôle leurs empreintes SHA-512 dans le fichier de verrouillage et vérifie
  les fichiers des paquets installés. Aucun fournisseur d'hébergement ni nom de branche
  n'est obligatoire. Un manifeste écrit par le projet consommateur ne peut pas à lui
  seul établir l'origine d'un paquet.
- **Checkout lié.** Pour le développement du framework, faites pointer les liens de
  l'espace de travail vers un seul checkout Omnitron. Le contrôleur construit les
  paquets liés à partir de son clone propre. Le mélange de paquets de framework liés
  et issus d'un registre fait échouer le build.

### Lire le résultat du build {#read-the-build-result}

Un manifeste conservé signifie que l'empaquetage est terminé ; cela ne signifie pas
que la version a réussi ses contrôles. La CLI et la Console interprètent les mêmes
résultats enregistrés pour les portes de validation et les artefacts. `release build`
quitte avec le code **0** uniquement lorsque chaque contrôle enregistré a réussi et
qu'aucun artefact n'a échoué, **1** en cas d'échec d'un contrôle ou d'un artefact, et
**2** lorsque des contrôles sont absents ou inachevés (y compris avec `--skip-gates`,
les expirations de délai et les contrôles interrompus). Un échec prime sur les
contrôles inachevés. Les signaux et les exceptions de build antérieures conservent
leurs codes de sortie non nuls habituels.

La Console marque un build infructueux comme ayant échoué, affiche le motif précis
lié à la porte de validation ou à l'artefact, et conserve son identifiant de version,
son manifeste, ses journaux et ses résultats individuels à des fins de diagnostic. La
réussite des contrôles de build n'autorise pas le déploiement : l'admission de la
destination, de la source, du runtime, du rôle et du cycle de vie s'exécute toujours
lors de la sélection de la version.

### Choisir une source de SDK {#choose-an-sdk-source}

L'emplacement du dépôt et la confiance sont deux préoccupations distinctes. Omnitron
utilise Git plutôt que l'API d'un fournisseur d'hébergement pour inspecter
l'historique des sources. GitHub, GitLab, les serveurs privés, les miroirs et les
dépôts locaux utilisent le même contrat. Le dépôt du paquet officiel est une valeur
par défaut fournie par ses métadonnées, et non une exigence de la plateforme.

Conservez les valeurs par défaut du projet à côté de ses portes de validation
existantes dans le `package.json` de l'espace de travail :

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` sélectionne la source réelle du SDK. `ref` est facultatif : un
`refs/heads/...` complet exige que le commit exact appartienne à cette branche ; un
`refs/tags/...` complet exige qu'il corresponde à cette étiquette. L'omettre
n'implique pas `main`. La configuration est lue à partir du commit de projet
sélectionné. La sélection suit un ordre unique : une surcharge de build, le champ
`omnitron.framework` commité, puis les métadonnées de dépôt du paquet de framework
verrouillé. Les paquets hérités sans métadonnées de dépôt utilisent le dépôt déclaré
du paquet constructeur. Le développement lié utilise son checkout lié, sauf si une
source explicite est sélectionnée. Une configuration explicite invalide échoue au lieu
de sélectionner silencieusement une autre source.

Une surcharge délibérée par build remplace cette sélection :

Via la Console ou RPC, sélectionner un autre dépôt de SDK ou fournir toute surcharge
d'environnement non vide nécessite une session administrateur active et une intention
d'audit durable avant le démarrage du build. Les scripts sources et les paramètres
d'environnement pour Git, les gestionnaires de paquets ou les interpréteurs peuvent
exécuter du code en tant qu'utilisateur système du contrôleur. L'audit enregistre les
noms des variables d'environnement, jamais leurs valeurs. Un objet d'environnement vide
ne constitue pas une surcharge. Les opérateurs peuvent toujours construire les projets
enregistrés à l'aide des paramètres sources commités et de l'environnement existant du
contrôleur. La CLI locale fonctionne avec les accès existants de l'utilisateur système
appelant ; la validation de l'environnement s'applique toujours.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Les intégrations et les formulaires de navigateur peuvent valider la même requête avec
la fonction pure `parseFrameworkSource` issue de `@omnitron-dev/omnitron/release-source`.
Elle renvoie le contrat `FrameworkSource` et rejette les champs inconnus, les
références ambiguës et les identifiants ; elle ne récupère pas le code et n'accorde
pas l'autorisation de construire.

La boîte de dialogue de build de la Console expose les mêmes options sous **Source du
SDK**. Les builds ordinaires ne nécessitent aucun champ supplémentaire. La CLI et la
Console indiquent le dépôt sélectionné, la référence et le commit exact dans la
progression du build. Les surcharges sont enregistrées avec la requête de build, et le
manifeste résultant conserve le dépôt résolu, le commit exact et toute référence
requise. La Console désactive les surcharges sans accès administrateur actif ou
lorsqu'un contrôleur plus ancien ne signale pas cette prise en charge ; ces contrôleurs
conservent leur comportement antérieur de sélection de source.
Les identifiants doivent rester dans l'agent SSH ou l'assistant d'identification de
Git ; les URL contenant des mots de passe ou des jetons HTTP sont rejetées avant la
journalisation de la requête.

Les téléchargements depuis le registre utilisent la configuration, l'authentification
et le client HTTP propres à pnpm. L'espace de travail propre sélectionné fournit
`pnpm-workspace.yaml` et `.npmrc` ; la configuration utilisateur fournit les
identifiants, y compris les commandes `tokenHelper` réservées à l'utilisateur. Les
registres de portée, les options TLS et proxy suivent la même priorité que
l'installation figée. La vérification du téléchargement n'exécute jamais les hooks de
cycle de vie des paquets ni `.pnpmfile`. Les octets compressés d'origine doivent
correspondre au SHA-512 commité avant que leur contenu puisse établir l'identité du
paquet.

Exécutez le contrôleur dans un environnement ordinaire sans redirections de dépôt ou
d'objets Git telles que `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. La vérification des
sources refuse ces surcharges car elles peuvent modifier le dépôt inspecté.
L'exécuteur de version hérite des clés d'environnement ambiantes. Une requête interne
de registre nécessitant la suppression d'une clé est refusée avant le démarrage d'un
worker ; un environnement partiel n'est pas traité comme un environnement de processus
isolé. Les assistants d'identification Git et la configuration SSH restent disponibles.

### Construire à partir de sources locales {#build-from-local-sources}

Le checkout Git local du projet enregistré fournit son commit sélectionné ; un service
d'hébergement de projet joignable n'est pas nécessaire pour cloner ces entrées locales.
Utilisez explicitement un dépôt SDK local lorsque son commit n'est disponible que sur
la machine de build :

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Le constructeur crée tout de même des clones propres, exécute l'installation figée et
les portes de validation déclarées, et vérifie le contenu des archives. Des dépendances
préparées ou un registre accessible sont nécessaires ; choisir Git local ne rend pas
disponibles des paquets manquants. Pour un build entièrement hors ligne, préparez
d'abord ces dépendances ainsi que toutes les données de test des portes de validation.

La publication des sources est une observation distincte effectuée au moment du build.
Un dépôt local peut constituer une entrée de build valide sans être publié à distance.
Une panne réseau ou une ascendance indisponible est **non vérifiée**, et non la preuve
qu'un commit n'est pas publié. Les branches de suivi distant en cache ne suffisent pas
à elles seules à établir la publication. La politique `release.requireOnRemote` de la
pile détermine si une publication distante confirmée est requise pour le déploiement.
Lorsqu'elle est omise ou définie sur `false`, la publication n'est pas un prérequis ;
une version doit toutefois satisfaire toutes les autres exigences. Une valeur `true`
explicite reste appliquée, y compris pour les producteurs importés. Les surcharges de
source ne contournent pas les portes de validation, les contrôles de somme de contrôle
ni cette politique. Ces états n'indiquent jamais où une application est exécutée.
L'utilisation hors ligne exige également que les sources sélectionnées, les dépendances
et les portes de validation déclarées soient disponibles dans cet environnement.

Dans la Console, **Versions → Construit avec** et la commande CLI `omnitron release show`
identifient la source du framework et le nombre de paquets. Utilisez `--json` avec la
CLI pour inspecter les versions npm et les empreintes d'intégrité enregistrées. Sur une
pile distante, une version issue d'un registre exige un propriétaire d'exécution vérifié
et une cible Node compatible. Son SDK applicatif reste exactement le graphe empaqueté
identifié par le producteur ; il n'a pas besoin de partager le commit SDK du
propriétaire. Une mise à niveau du backend seule peut laisser un propriétaire plus
ancien en charge des applications.

L'admission de version obtient les preuves natives via les mêmes identifiants SSH
enregistrés, la même vérification d'hôte et le même point de terminaison Netron privé
que l'installation. Elle ne déduit pas la compatibilité de la version publique du démon
et n'exige pas qu'une application utilise le SDK du contrôleur. La sonde actuelle de
propriétaire géré distant prend en charge les installations Linux systemd ;
l'installation locale vérifie son propriétaire résident et son exécutable natif sur
l'hôte local. Un changement de propriétaire ou d'autorisation du contrôleur invalide
la preuve. Un propriétaire indisponible, une cible incomplète ou un démon couplé
entraîne un refus avant toute migration ou tout redémarrage d'application. Corrigez la
condition indiquée et répétez le contrôle de version ; modifier un horodatage de build
n'établit pas la compatibilité.

Épinglez `--project-commit` pour reproduire un build. Pour les sources liées,
`--omni-commit` sélectionne une révision. Pour les paquets issus d'un registre, il
vérifie le commit exact déjà épinglé par leurs archives.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` inclut le bundle statique pour l'environnement de passerelle de cette
pile. Le déploiement conserve les répertoires de build montés par les passerelles en
cours d'exécution et arrêtées, y compris les passerelles plus anciennes qui montent un
build directement. Un lien `current-<project>-<stack>` manquant n'identifie pas un
autre build : le montage d'origine reste protégé contre le nettoyage de rétention. Les
onglets de navigateur existants conservent l'accès à leurs ressources hachées par
contenu lorsqu'un build plus récent est publié.

`--keep-source` conserve les clones de build après réussite. `--skip-gates` enregistre
les portes de validation comme non exécutées ; cela ne produit pas une version
vérifiée adaptée à une pile qui exige ces portes de validation.

Pour exécuter les contrôles existants de l'espace de travail en tant que portes de
validation, déclarez leurs noms de script dans le `package.json` de l'espace de
travail. Par exemple, définissez
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
lorsque les deux scripts existent. Chacun s'exécute via `pnpm run` dans l'ordre avec
un délai limite par porte de validation (`1..1440` minutes entières ; les portes non
listées ont une valeur par défaut de `120` minutes et chaque `GateOutcome` enregistre
`timeoutMs`). Des noms de portes inconnus ou des délais hors plage font échouer à la
fois l'aperçu et le build, et le constructeur revérifie la politique de portes épinglée
dans Git ainsi que le corps des scripts avant chaque porte de validation. Un script
échoué ou interrompu laisse chaque porte suivante marquée `not-run`. Utilisez une
seule définition de portes par espace de travail. Un projet qui fournit à la fois cette
liste (ou `gateTimeoutMinutes`) et `scripts/gates.mjs` échoue à la validation.

Consultez les résultats des portes de validation et la liste des artefacts avant le
déploiement. Le manifeste décrit ce qui a été construit ; la piste d'audit du démon
décrit quelle version une pile a adoptée.

## Comprendre ce qui est compilé et ce qui est en cours d'exécution {#understand-what-is-built-and-what-is-running}

Un projet possède plusieurs stacks. Une release est un build stocké qui peut être
déployé sur plusieurs stacks ; le compiler ou le télécharger ne démarre aucune
application. Distinguez bien ces observations :

| Élément de preuve | Ce qu'il établit |
| --- | --- |
| Manifeste de release | Commits sources, contrôles de build et artefacts empaquetés |
| Inventaire actuel de la stack | État observé des processus, nombre d'applications et joignabilité des nœuds |
| Dernier déploiement enregistré | Le dernier enregistrement d'audit `stack.start` pour cette stack |
| Attestation | Ce que les sondes ont mesuré, sur quelle stack et à quel moment |
| Instantané de publication Git | Le résultat de publication des sources enregistré au moment du build ; les nouveaux builds interrogent l'origine déclarée |

Dans Console, sélectionnez le projet et ouvrez **Releases**. **État du déploiement**
répertorie ses stacks, leur placement, le nombre d'applications en cours
d'exécution/configurées et le dernier déploiement enregistré. La même vue apparaît
dans les détails de la release et de la stack. Des liens de stack et de release
relient ces vues. La liste des artefacts comptabilise le stockage sur le contrôleur,
selon le filtre de projet sélectionné. Il ne s'agit pas d'un décompte des déploiements
actifs. **Charge hôte élevée** signale que la charge moyenne sur cinq minutes d'un
hôte de build dépassait son nombre de cœurs CPU lorsque les vérifications se sont
terminées ; les résultats des contrôles restent distincts.

Par exemple, `dev: stopped, Apps 0/6` et `test: running, Apps 6/6` décrivent deux
stacks configurées dont seule la stack distante est en cours d'exécution. Une
release historique affichée à côté de `test` ne prouve pas que ces processus
utilisent toujours ce build après des mises à jour ultérieures. Les propriétaires de
processus mis à jour remontent des reçus de lancement vérifiés : l'identifiant de
release, le SHA-256 du manifeste d'origine, le SHA-256 de l'artefact, l'identifiant
de lancement et l'heure de vérification accompagnent chaque observation de processus.
Console affiche **Release de lancement vérifiée** uniquement lorsque chaque
application observée en cours d'exécution dispose de preuves de lancement complètes
et cohérentes. Les pairs manquants, les anciens propriétaires, les manifestes
conflictuels et les releases mixtes restent explicites. Un reçu identifie
l'artefact admis au lancement ; il n'inspecte pas en continu le code déjà chargé
en mémoire. Ne déduisez jamais l'identité de lancement à partir du dernier
enregistrement d'audit, d'un nom de répertoire ou d'un marqueur de cache de build. Un
nœud injoignable ou une requête d'inventaire échouée reste à l'état inconnu, et non
arrêté ou vide. Les reçus de lancement font confiance au nœud, à son propriétaire de
processus et au système de fichiers local ; ce ne sont pas des attestations distantes
signées contre un hôte compromis ou un autre processus disposant des mêmes
privilèges d'utilisateur OS.

Le propriétaire remonte également la `generation` actuelle de l'application,
indépendamment du `launchId` de son reçu. Le lecteur partagé exige qu'ils
correspondent lorsque le propriétaire fournit une génération. Cela couvre les
workers en threads, les pools de processus et les applications composées uniquement
de workers qui n'ont pas de PID principal unique ; `pid: null` ne signifie pas
qu'une telle application s'est arrêtée. Le remplacement d'un processus enfant
invalide le reçu actuel. Pour les applications installées, le remplacement
automatique répète la vérification initiale de l'exécutable et de l'environnement de
chargement avant le démarrage du processus. Une fois la composition stabilisée, le
propriétaire vérifie à nouveau la release installée et ne confirme que les enfants
exacts et actifs du superviseur et les workers du pool observés tout au long de
cette vérification. Un fichier modifié, une admission échouée, un worker manquant ou
un arrêt concurrent conserve explicitement la raison **non signalé**. Un recyclage
normal des workers peut donc retrouver un reçu vérifié sans redémarrer toute
l'application. Un redimensionnement partiellement achevé peut confirmer les membres
réels ; la disponibilité et le nombre de workers demandé restent des observations
distinctes.

Une génération obsolète ou mal formée ne peut pas être rattrapée par un PID positif.
Les anciens propriétaires sans génération conservent leur lecture basée sur le PID ;
les applications sans PID principal restent à l'état **non signalé** jusqu'à ce qu'un
propriétaire mis à jour puisse observer leur lancement. Une mise à jour du backend
seule ne peut pas inventer cette preuve manquante. Pour les stacks distribuées,
chaque réplica physique porte sa propre génération et son propre reçu ; une ligne
agrégée ne remplace jamais un réplica indisponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Cette commande en lecture seule utilise le même modèle que Console. Le code de
sortie `0` signifie que les observations disponibles permettent d'établir le rapport ;
`2` signifie des preuves incomplètes, notamment une release actuelle non signalée ou
un historique/inventaire indisponible ; `1` signifie un échec de la commande. Le
format JSON sépare `inventory`, `history` et `runningRelease` par stack. Les anciens
formats JSON de `list` et `show` conservent `deployedOn` pour compatibilité et
précisent sa signification avec `deploymentEvidence: "audit-history"`.

Lorsque les preuves de lancement sont manquantes ou qu'une installation a pu être
modifiée, utilisez **Inspecter les fichiers installés** sur la ligne État du
déploiement de la stack, ou `--inspect-installed` dans la CLI. Il s'agit d'une
opération explicite en lecture seule accessible aux observateurs ; elle ne s'exécute
jamais lors de l'interrogation de statut et ne redémarre jamais les applications. Le
nœud lie sa lecture à des observations récentes du propriétaire concernant le
processus, l'heure de démarrage et le point d'entrée, puis calcule le hachage des
archives conservées et du bootstrap actuel. Le contrôleur fait correspondre le
SHA-256 de l'archive **et sa taille en octets** avec chaque manifeste de projet
correspondant.

Le résultat distingue une release de base conservée des modifications installées.
Un bootstrap modifié ou un build de framework signalé différent est marqué
**modifié**. Des artefacts réutilisés peuvent correspondre à plusieurs releases :
tous les candidats restent visibles comme ambigus. Un bootstrap correspondant ne
constitue qu'une vérification partielle de l'installation ; les autres fichiers et
la mémoire chargée ne sont pas prouvés. Les observations sur disque ne créent
jamais de reçus de lancement. Les archives manquantes, les backends de nœuds non
pris en charge, les horodatages de build indisponibles, les erreurs de catalogue et
les changements survenus pendant l'inspection restent explicites, plutôt que de
produire une fausse correspondance. Le format JSON ajoute une collection distincte
`installed` sans modifier `runningRelease` ; les modifications, les ambiguïtés ou
une inspection incomplète renvoient également le code de sortie `2`.

L'inspection est bornée : une analyse par nœud, au maximum 32 descripteurs
d'applications, huit archives par installation, 512 Mio par archive et 2 Gio
d'archives en entrée par nœud. Les sous-processus d'archivage disposent d'un délai
limite de dix secondes et d'une sortie bornée ; les opérations disque du nœud ont un
délai limite de 45 secondes. Une stack inspecte au maximum 16 nœuds avec quatre
requêtes simultanées et signale tout nœud exclu par le budget temps. Les
installations plus volumineuses ou les sources manquantes nécessitent une enquête
d'intégrité distincte. Aucun chemin de fichier, aucune variable d'environnement ni
aucun contenu d'archive n'est accepté de la part de l'observateur.

Le libellé neutre **Historique : test** désigne un déploiement enregistré. **Git :
publication enregistrée** signifie que le manifeste a enregistré un résultat positif
de publication des sources. **Git : source non publiée** signifie qu'il a enregistré
un résultat négatif, y compris pour une source explicitement locale. **Git : non
vérifié** signifie que le constructeur n'a pas pu établir la publication. Ces libellés
décrivent les preuves liées aux sources, et non l'exécution sur localhost, le
statut de téléversement vers le dépôt d'artefacts ou la disponibilité actuelle d'un
serveur Git.

Les nouveaux builds interrogent les branches et les tags actuels de l'origine
déclarée. Les références distantes en cache ne suffisent pas à établir la
publication. Les manifestes plus anciens conservent l'observation de suivi distant
plus faible effectuée par leur constructeur ; la mise à niveau de Console ne renforce
ni ne réécrit ces reçus. Recompilez pour obtenir la nouvelle observation. La
politique de stack existante `requireOnRemote` continue d'évaluer le résultat
enregistré afin qu'une mise à niveau n'invalide pas silencieusement les releases
épinglées ni les retours arrière.

Les configurations importées conservent leur espace de noms d'exécution. Le statut
de déploiement relie cet espace de noms au couple projet/stack canonique et
sélectionne l'enregistrement le plus récent. Les enregistrements conflictuels ou les
horodatages invalides restent une incertitude explicite ; aucun enregistrement
supplémentaire du projet n'est nécessaire.

Le point d'entrée compatible navigateur `@omnitron-dev/omnitron/release-reading`
exporte `readReleaseDeploymentState`, `stackDeploymentHistory` et
`readSourcePublication` pour d'autres clients. Il compose les API de stack et
d'audit existantes sans rien provisionner, démarrer, arrêter ni déployer.

## Identité des dépendances {#dependency-identity}

Pour le développement local du SDK, exécutez `omnitron sdk init` afin d'installer ou de mettre à niveau le hook pnpm géré. Les surcharges relatives `file:` et `link:` sont résolues depuis l'espace de travail consommateur dans le profil de développement, y compris les dépendances transitives. Utilisez `omnitron sdk registry` pour les paquets publiés ou `omnitron sdk vendored` pour les archives validées dans le dépôt.

Le bundle local transporte les paquets de l'espace de travail et les surcharges
locales d'archives `file:`. Il demande à pnpm les surcharges effectives, valide le
nom de paquet de chaque archive et enregistre sa version ainsi que son SHA-256 dans
`BUNDLE.json`. La destination installe ces mêmes octets. Une archive manquante ou
située en dehors de son espace de travail source fait échouer le build au lieu de
sélectionner silencieusement le paquet publié. La copie est vérifiée à nouveau
avant que le bundle ne soit finalisé ; la modification d'une archive pendant
l'empaquetage fait échouer le build. Le contenu des archives, la configuration de
résolution et les fichiers lockfile participent également au cache de build de
l'application, y compris les remplacements à version identique.

Les dépendances directes et les dépendances optionnelles utilisent la même surcharge
que les consommateurs transitifs. Les surcharges de version du registre sont
également conservées. Les binaires spécifiques à la plateforme sont installés sur la
destination ; une arborescence `node_modules` macOS n'est jamais copiée vers Linux.
Après avoir publié une dépendance sur npm, mettez à jour sa version et son lockfile,
supprimez sa surcharge d'archive locale et vérifiez une installation propre avant le
déploiement.

### Vérifier une dépendance depuis le registre {#promoting-a-dependency-from-npm}

Pour une publication coordonnée de Xec ou Kysera, comparez chaque version exacte
avec le SHA-512 enregistré par l'éditeur. Un téléversement accepté, un tag de
distribution et une archive tarball téléchargeable peuvent devenir visibles à des
moments différents. Téléchargez par nom de paquet et version exacte depuis un cache
vierge afin de solliciter le même index qu'une installation. Si cette lecture renvoie
`ETARGET` après que npm a accepté le téléversement, conservez le reçu d'origine et
réessayez la lecture à mesure que l'index du registre se met à jour.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Comparez le SHA-512 des octets téléchargés avec l'intégrité du registre ainsi qu'avec
le reçu de préparation (Omnitron 0.4.45 épingle Xec `0.13.11` et Kysera `0.10.8`).
Une fois que tout le lot correspond, mettez à jour les manifestes et le lockfile
ensemble. Limitez toute exception d'âge minimal de publication à une version exacte
et vérifiée du paquet. Exécutez deux builds à partir de copies propres distinctes
avec le même exécutable Node, la même version de pnpm et la même cible. Comparez le
runtime, les archives d'application et les ressources statiques, puis testez
l'admission des archives obtenues sur le runtime cible. Les enregistrements de
releases actives continuent de se référer à leurs empreintes d'origine.

### Suivre un transfert distant {#following-a-remote-transfer}

Ouvrez **Déploiements** dans l'espace de travail du projet ou exécutez
`omnitron --json stack progress <project> [stack]`. Chaque démarrage de stack
distante attribue un identifiant d'opération au provisionnement et à la livraison sur
l'ensemble de ses nœuds. Développez **Détails du transfert** pour copier cet
identifiant, l'horodatage ou la release sélectionnée. Deux stacks partageant un hôte
et un nom d'application disposent d'observations distinctes. Le dernier rapport pour
chaque stack, nœud et application est conservé dans la mémoire du contrôleur. Un
contrôleur plus ancien peut fournir des rapports sans identité d'espace de travail.
Console conserve ces derniers derrière un contrôle explicite. Utilisez **Audit**
pour les démarrages enregistrés et **Releases** pour vérifier quel artefact un
processus a chargé.

## Valider les copies de travail sources liées {#validate-linked-source-checkouts}

Les applications en développement peuvent partager une copie de travail Omnitron
voisine. Le constructeur de release reproduit cette disposition relative avec des
clones propres de commits épinglés. L'outillage applicatif peut utiliser la même
validation via le point d'entrée réservé à Node
`@omnitron-dev/omnitron/source-layout` :

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Le planificateur rejette les racines sources externes multiples, les cibles hors
espace de travail et les dispositions qui sortent du répertoire de build isolé.
L'outillage doit également vérifier que les liens installés et les manifestes de
paquets existent. Les dépendances publiées ne nécessitent aucune disposition avec
copie de travail voisine. Ne remplacez pas cette validation par un nombre autorisé de
liens : l'ajout d'un module de framework ne modifie pas le caractère reproductible
d'une disposition.

## Vérifier le système déployé {#verify-the-deployed-system}

Une attestation enregistre ce que les sondes ont mesuré à propos d'une release sur une stack nommée.
Le succès d'une compilation ne suffit pas à établir que l'application déployée fonctionne.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` déploie les propres sondes de la release sur le nœud de la stack et les exécute
sous son bail de déploiement. Le projet fournit son implémentation des sondes.
Le démon enregistre les résultats ainsi que la provenance des sources des sondes.

Pour soumettre à la place un résultat déjà collecté :

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Utilisez un seul mode d'entrée : `--on-node` ou `--from`. Le démon vérifie la fraîcheur
de l'attestation par rapport à l'historique des déploiements. Un échec de sonde enregistré
reste un échec ; stocker le résultat ne le transforme pas en une validation réussie.

## Déplacer une release entre machines {#move-a-release-between-machines}

Configurez `releaseStore` dans la configuration du démon et conservez ses identifiants
dans le coffre-fort. Les commandes de transfert utilisent le dépôt d'artefacts :

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un `pull` vérifie la release reçue avant de la rendre disponible localement.
`--root <dir>` modifie le répertoire racine local des releases. `push --repair` réécrit les objets
lorsqu'un dépôt a été jugé endommagé ; il s'agit d'une opération de réparation explicite.

### S3 privé sur un nœud de build {#private-s3-on-a-build-node}

Un même bucket S3 peut desservir des nœuds de build sur différentes machines. Utilisez son point de terminaison HTTPS lorsque les nœuds de build peuvent l'atteindre directement. Pour un service MinIO lié à l'interface de bouclage (loopback), configurez le nœud de build sur l'hôte de stockage avec son point de terminaison local. Sur les autres nœuds de build, ajoutez une route SSH vers le même bucket dans la configuration du démon. Omnitron utilise Xec pour ouvrir un socket de redirection privé pour chaque transfert. La CLI, les tâches de build et la Console utilisent la même configuration.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

Le compte de service SSH n'a besoin que de la redirection locale vers l'adresse de bouclage numérique et le port déclarés. Restreignez sa clé à cette destination. Laissez les sessions shell, la redirection d'agent, les PTY et la redirection distante désactivés. Une clé privée chiffrée peut désigner une entrée du coffre-fort dans `ssh.passphrase`. Avant d'activer la route, vérifiez l'empreinte du serveur SSH via l'enregistrement du nœud ou un autre canal de confiance. La clé S3 contrôle l'accès indépendamment. Limitez un rédacteur aux objets de son projet et n'accordez aux lecteurs que l'accès nécessaire pour récupérer des releases vérifiées.

Exécutez `omnitron release preflight` ou ouvrez **Releases → Construire une release** pour voir la destination configurée. Cette inspection lit la configuration. Confirmez la livraison effective en publiant une release vérifiée, en la récupérant (`pull`) sur un autre hôte et en comparant le SHA-256 de l'index. Une route SSH fermée interrompt le transfert. Répéter l'opération vérifie l'index S3. Des points de terminaison loopback sur différentes machines s'adressent à des services distincts, sauf si la route est configurée. Mettez à niveau tous les clients participants avant d'introduire la configuration SSH optionnelle ou d'écrire des index au format 2 dans un bucket partagé.

Pour un dépôt partagé, délivrez des identifiants d'écriture indépendants pour le préfixe de chaque projet et des identifiants en lecture seule à ses consommateurs. Accordez aux rédacteurs les opérations PUT conditionnelles et GET sur les objets de leur projet. Conservez l'identité d'administration sur l'hôte de stockage. Validez l'accès avec une release synthétique avant d'attribuer un profil opérationnel. Un lecteur doit échouer à écrire, un nœud de build doit échouer à écrire dans le préfixe d'un autre projet, et un GET anonyme d'un index connu doit échouer. Comparez le condensat réel de l'index et les octets de l'archive après un pull sur chaque hôte participant ainsi qu'après un transfert interrompu.

Un compte OpenSSH dédié uniquement à la redirection peut utiliser `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` et `MaxSessions 0`. Désactivez la redirection de sockets Unix et la redirection inverse, la redirection d'agent, X11 et l'allocation de PTY pour ce compte. Délivrez une clé distincte par nœud et rendez les clés publiques autorisées lisibles par le compte. Confirmez la politique effective via `sshd -T -C` et testez une destination autorisée ainsi qu'une destination refusée. Conservez les identifiants SSH et les identifiants S3 dans les coffres-forts de leurs nœuds respectifs.

Vérifiez le support de sécurité du serveur S3 ainsi que sa compatibilité avec les écritures conditionnelles. L'image archivée MinIO Community de septembre 2025 accepte des écritures avec en-tête de fin (trailer) non signé falsifié dans les conditions documentées dans l'avis du fournisseur. Un bucket isolé et un réseau privé ne vérifient pas la signature d'une requête. [Avis de sécurité MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conserver les artefacts récupérables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sans `--yes`, `prune` indique ce qu'il supprimerait. Via RPC (`OmnitronRelease.prune`)
et dans la Console **Releases → Purger**, la suppression exige le condensat hexadécimal
de 64 caractères `review` renvoyé par l'aperçu (l'ancien paramètre `apply: true` est rejeté)
et prend en charge le filtrage par projet. Le nettoyage appliqué protège les releases désignées
par les derniers enregistrements de déploiement et les sélections de stack actives (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, ainsi que les preuves de workers
ou de consommateurs). Si cet historique est indisponible
ou qu'une release enregistrée n'a pas d'identité, le nettoyage appliqué normal refuse de s'exécuter. Cette
protection n'atteste pas l'identité du processus actuel ; conservez explicitement les artefacts
de récupération et examinez les déploiements hors bande avant toute suppression.

La conservation d'un artefact n'est qu'une partie de la récupération. Une application antérieure
doit toujours être compatible avec le schéma actuel. Voir
[Préparation à la production](../deployment/production-readiness.md).

## Intégration des outils du projet {#project-tool-integration}

Les sondes spécifiques à l'application et les outils de gestion de comptes appartiennent au dépôt
de l'application. Omnitron fournit le transport vers les nœuds, la coordination des déploiements et
les adresses des conteneurs.

L'environnement du conteneur utilise `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` et `<PROJECT>_GATEWAY_CONTAINER`. L'espace de noms
provient du nom du projet enregistré, mis en majuscules avec la ponctuation remplacée
par des tirets bas. Les valeurs utilisent le préfixe réel des conteneurs de la stack. Un projet
nommé `sample` reçoit donc `SAMPLE_PG_CONTAINER`, même si ses
conteneurs utilisent un préfixe personnalisé.

Ce contrat permet à une application privée de rester un banc de test d'intégration
sans intégrer son identité au framework.

Les outils TypeScript côté opérateur peuvent importer `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` et
`StackInfrastructureManager` depuis `@omnitron-dev/omnitron/operations`.
Il s'agit d'un point d'entrée serveur/CLI : gardez-le hors des bundles navigateur et laissez le
démon conserver les identifiants de transport dans son coffre-fort. Les pipelines habituels de la CLI et de la Console
restent l'interface pour exécuter et suivre les déploiements.

### Vérifier un reçu de déploiement {#deployment-target}

Une Pipeline peut se terminer avec succès après avoir préparé un build. Pour savoir si elle
a également activé l'application prévue, vérifiez séparément la cible enregistrée et le
reçu d'exécution. Les assistants de
`@omnitron-dev/omnitron/deployment-target` répondent à trois questions.

| Question | Contrôle |
| --- | --- |
| S'agit-il de la route prévue ? | `registeredDeploymentTarget` lit `OMNITRON_DEPLOYMENT_TARGET` depuis une unique étape Xec inconditionnelle sans tentatives de relance ni dépendances. La cible lie le projet, la stack, l'identifiant du nœud, le commit de l'opérateur, la révision et le condensat d'artefact. Le nœud doit correspondre à l'étape. |
| S'agissait-il de la requête examinée ? | `matchesDeploymentRequest` compare les identifiants d'exécution et de Pipeline, la révision de définition attendue, la cible et le condensat de révision optionnel. Une exécution paramétrée ne peut pas être éligible. |
| A-t-elle signalé l'activation ? | `deploymentConfirmed` exige le succès de l'exécution et de l'unique étape Xec, un code de sortie zéro et une dernière ligne JSON contenant uniquement `status: "confirmed"` et le `deployment` correspondant. |

Utilisez `checkedDeploymentCatalog` sur les deux premiers résultats de la découverte délimitée.
Elle rejette les lignes sans rapport provenant de contrôleurs plus anciens qui ignorent la portée.
Une route enregistrée n'accorde aucune autorité. Pour connaître l'état actuel du processus, consultez
[la release en cours d'exécution](#understand-what-is-built-and-what-is-running).

## Référence des commandes {#command-reference}

| Commande | Objectif |
| --- | --- |
| `omnitron release build <project>` | Construire les commits épinglés du projet et du runtime |
| `omnitron release list` | Lister les artefacts du contrôleur et l'historique des déploiements enregistré |
| `omnitron release status <project>` | Observer le placement sur les stacks, l'état des processus et l'historique des déploiements distinct |
| `omnitron release show <id>` | Inspecter les commits, les contrôles et les artefacts |
| `omnitron release attest <id>` | Enregistrer les résultats des sondes pour une stack |
| `omnitron release push <id>` | Téléverser vers le dépôt d'artefacts configuré |
| `omnitron release pull <id>` | Récupérer et vérifier une release stockée |
| `omnitron release prune` | Prévisualiser ou appliquer la rétention |

Utilisez `--help` sur une commande pour afficher l'ensemble complet de ses options.

## Préparer sans endommager la release en cours d'exécution {#prepare-without-damaging-the-running-release}

L'installation distante d'applications utilise un répertoire distinct identifié par la version du paquet et l'empreinte de l'artefact. Réinstaller une version de paquet n'efface pas le répertoire en cours d'exécution. Un échec de transfert, de validation d'archive ou de vérification de cible laisse les fichiers d'application existants en place. Les releases vérifiées n'installent jamais de paquets à l'arrivée. Le chemin explicite historique du bundle de développement dispose de ses propres vérifications d'installation et de moteur ; il ne constitue pas une solution de repli pour une release vérifiée rejetée.

Le reçu d'installation consigne le SDK et la charge utile inchangés de l'application, les identités du producteur et du consommateur, la cible d'exécution exacte et la liaison au propriétaire physique. La réutilisation du reçu d'un autre propriétaire est refusée même lorsque les octets de son SDK correspondent. La préparation n'évalue aucun module d'application. Une entrée installée doit réussir la vérification de son reçu avant toute introspection d'amorçage ou exécution de script ; un reçu manquant ou modifié ne peut pas la transformer silencieusement en application de développement.

Pour chaque nœud, tous les artefacts sélectionnés doivent s'installer et migrer avec succès avant de publier de nouvelles définitions de démarrage. Si une préparation échoue, aucun candidat sur ce nœud n'est activé. Les migrations réussies précédemment peuvent déjà avoir été validées : il ne s'agit pas d'une transaction distribuée sur les bases de données applicatives. Utilisez des modifications de schéma rétrocompatibles et des sauvegardes de base de données vérifiées.

La publication préserve les définitions des applications situées en dehors du déploiement sélectionné, met à jour les chemins de release du contrat explicite de mise à niveau de l'hôte tout en conservant ses hooks, et écrit les fichiers de démarrage privés par remplacement atomique de fichiers. Un instantané privé d'enregistrement sur le nœud permet de restaurer la configuration précédente après un échec de publication ou d'enregistrement. Une publication multi-fichiers peut être interrompue ; le contrôle préalable à la mise à niveau de l'hôte refuse toute configuration incohérente. La restauration de la configuration ne prouve pas à elle seule que les processus en cours d'exécution ont été restaurés à l'état antérieur ; inspectez la santé des applications et le résultat du déploiement.

### Construire en avance sur le checkout en cours d'exécution {#published-source}

Supposons qu'un checkout enregistré propre doive rester à la révision A tandis que sa branche publiée est prête pour la révision B. Pour une opération `xec update stack-auto`, placez un objet `publishedSource` sous `builder` dans une politique privée distincte. Il accepte exactement trois champs.

| Champ | Preuve requise |
| --- | --- |
| `localCommit` | SHA complet de A. La branche extraite, sa référence de branche locale et HEAD doivent concorder. |
| `commit` | SHA complet de B, un commit différent descendant de A. La référence locale de suivi distant et la branche annoncée par le dépôt distant doivent toutes deux pointer vers B. |
| `remoteSha256` | SHA-256 en minuscules de l'URL de récupération (`fetch`) approuvée, sans saut de ligne final. Le dépôt distant doit posséder une seule URL `fetch` et une URL `push` identique. |

L'émetteur construit un instantané propre à partir de la référence de suivi vérifiée, en laissant le checkout enregistré et ses dépendances en place. Une modification de l'une ou l'autre révision ou du dépôt distant avant la distribution bloque la mise à jour. Conservez la même politique pour l'examen, la préparation, l'activation et la réconciliation après une réponse perdue. Un changement ultérieur de branche ne peut pas vous indiquer si une opération distribuée s'est exécutée. Inspectez son reçu avant de prendre une autre décision.

Ce mode exclut `--watch`. Omettez `publishedSource` pour suivre la branche locale. Pour un passage de relais backend, vérifiez séparément les éventuels [reçus de montage historiques](./backend-handoff.md#historical-mounts).

### Tests sélectifs, builds sur émetteur et bundles hors ligne {#selective-tests-and-issuer-builds}

- **Prévisualisation et exécution sélective des tests :** prévisualisez les portes de test qu'un build exécuterait à une révision figée avant de le lancer :
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (transmettre l'option `--test-scope <digest>` retournée lie le build à cette sélection exacte ; notez que les clones superficiels sans historique pour `--test-base` ne peuvent pas prouver un ensemble de fichiers affectés). Les projets implémentant des portes sélectives exposent `scripts/gates.mjs --only=...`. Les stacks important des artefacts producteurs peuvent également imposer `release.requiredProducerGates` dans `StackReleaseRequirements`.
- **Builds sur émetteur et bundles de registre hors ligne :** déléguez la construction de la release à un nœud émetteur enrôlé avec `omnitron release build ... --issuer <node-id> --run-id <uuid>` (ou inspectez le plan de build avec `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Pour les builds sur émetteur Linux x64 sans accès direct au registre, fournissez un miroir hors ligne vérifié via `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Vérification hors ligne du sous-arbre web et de `sourceStamp` natif :**
  `inspectReleaseArtifact` vérifie à la fois `subtree: { directory, manifestSha256, artifactSha256 }` pour les builds web statiques et `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) pour les artefacts natifs.
- **Adoption d'un SDK vendored et préparation du retour arrière :** intégrez localement (`vendor`) une révision Omnitron propre avec `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` et adoptez-la via `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Avant de basculer une stack consommatrice vers une nouvelle release du SDK du registre, préparez son instantané de retour arrière avec `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Pools de ressources statiques immuables {#immutable-static-asset-pools}

Pour éviter les erreurs `ChunkLoadError` lorsque des utilisateurs gardent des onglets ouverts entre deux déploiements frontend, conservez les ressources hachées antérieures dans le pool de ressources immuables de l'hôte sous `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` :

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Chaque requête déclare le propriétaire `(project, stack, app)` et un manifeste SHA-256 complet du répertoire. La publication refuse les collisions d'URL comportant des octets différents, enregistre un manifeste en attente durable pour la reprise après incident et sert de véritables réponses `404` avec `Cache-Control: no-store` pour les ressources absentes (jamais une page HTML de repli d'une SPA). Les scripts de déploiement côté serveur peuvent utiliser `RemoteDeployer.carryPreviousBuildForward` (dans la portée du propriétaire), `immutableAssetsRoot(owner)`, `publishLocalAssets` et `verifyLocalAssets` (`LocalAssetProof`) depuis `@omnitron-dev/omnitron/operations`.

### Préparer une passerelle pendant que l'ancien site sert le trafic {#prepare-gateway}

Pour une passerelle directe, demandez la mise en attente (`staging`) lors de la **première** livraison de fichiers (`Files`). À partir d'un checkout contrôleur compilé doté d'une politique applicative examinée, arrêtez-vous à l'étape de préparation pour inspecter le résultat avant de basculer.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La préparation vérifie l'arborescence candidate pendant que le site d'origine reste en production. Une préparation existante conserve ses entrées d'origine. Lors de l'activation, la transition `preserve` vérifie l'infrastructure en cours d'exécution ainsi que les arborescences source et cible examinées. Un retour arrière vérifie également la génération sélectionnée.

Si la release modifie un module OpenResty existant, les deux pairs doivent prendre en charge `--stage-gateway-lua`. Incluez cette option avec `--stage-direct-gateway` lors de la première préparation. Un seul fichier régulier `lua/<name>.lua` avec le mode `0644` peut être modifié dans l'arborescence montée. Le répertoire doit rester monté en lecture seule dans le même conteneur de passerelle.

Pendant l'arrêt conservé, le destinataire vérifie les octets montés, teste la configuration et autorise un seul rechargement après validation. Il doit observer des workers de remplacement stables sous le même processus maître. Le verrouillage de maintenance de la passerelle utilise une opération Redis Lua de comparaison et échange (`compare-and-set`) sur les clés de déploiement et de notification, et tant les mises à niveau d'hôte que les déploiements applicatifs vérifient `/` et `/api/main/health` (en exigeant du JSON `status: "online"` et en rejetant toute page HTML de repli d'une SPA) sous une même génération de passerelle et un même jeton de sonde. La distribution des déploiements applicatifs utilise `OmnitronProject.dispatchReviewedRelease` (qui lie des compteurs de tentatives à usage unique côté contrôleur afin qu'une distribution interrompue puisse reprendre une fois en toute sécurité, en exigeant 3 observations saines récentes espacées d'au moins 5 secondes et en vérifiant `builder.sdk` ainsi que les descripteurs du pool de workers) ; les déploiements Linux sans surveillance peuvent également être pilotés via `pnpm exec xec update deploy <policy>`. Si une réponse manque ou si des workers dérivent, conservez les deux builds, l'enregistrement d'arrêt et le journal du destinataire. Réconciliez l'opération avant toute autre action. Ne répétez pas le rechargement.

Si un téléversement vers une passerelle directe est refusé avant publication, la CLI réceptrice se termine avec `GATEWAY_UPLOAD_REFUSED` et préserve le journal du destinataire sans modifier le sélecteur actif ni les applications en cours d'exécution. Le contrôleur et la CLI réceptrice peuvent tous deux examiner une unique nouvelle tentative limitée au statique :

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omettez `--stage-direct-gateway` et `--stage-gateway-lua` lors de l'examen et de la nouvelle tentative ; Xec récupère les entrées de mise en attente d'origine depuis le journal de préparation. L'examen vérifie la requête d'origine, les deux arborescences d'applications installées sur le destinataire, le sélecteur actif et la preuve du refus (le protocole 1 vérifie l'unique téléversement rejeté intact correspondant à la taille de l'archive et au SHA-256 ; le protocole 2 vérifie le sceau de refus typé). La nouvelle tentative ne met en attente que l'arborescence statique sans réinstaller les applications, ni basculer le sélecteur, ni recharger la passerelle.

Pour une stack locale en arborescence de travail avec des conteneurs préservés, consultez [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) afin d'examiner et d'attester une modification locale `lua/*.lua` par rapport aux commits Git et aux fichiers montés en direct. Après un démarrage à froid sur une stack locale désactivée sans moniteur d'infrastructure actif, examinez d'abord les conteneurs conservés avec `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (ce qui positionne `coldGateway: true` et exige un `--review <digest>` explicite pour enregistrer `retainedGatewaySha256`), puis exécutez `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. La confirmation de la passerelle à froid maintient les applications arrêtées (`savedStart: null`, `launch: "separate-review-required"`) et n'autorise ni un lancement, ni une mise à jour de SDK, ni une sauvegarde, ni une migration de base de données.

`omnitron fleet publish-assets` conserve séparément les ressources publiques immuables. Choisissez un identifiant de nœud ou `--local` et fournissez `--request` avec le propriétaire et les inventaires sources figés. Le reçu indique les fichiers ajoutés et réutilisés. Cela permet de maintenir les anciens segments hachés accessibles aux navigateurs lors d'un basculement.

Le protocole de déploiement utilise des commandes destinataires cachées exécutées sous le compte de service enrôlé avec des descripteurs d'archive privés en `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 MiB) et des vérifications d'identité de descripteur avant publication : `omnitron fleet verify-published` vérifie les deux arborescences d'applications installées et la preuve du propriétaire, `omnitron fleet probe-static` contrôle le compte de service et le répertoire de verrouillage privé, `omnitron fleet receive-static` reçoit en flux et valide l'archive sur l'entrée standard (`stdin`), `omnitron fleet review-static` inspecte en lecture seule les preuves de refus, `omnitron fleet select-static` vérifie ou bascule le sélecteur direct, et `omnitron fleet gateway-operation` traite une publication approuvée. Exécutez le workflow de déploiement examiné plutôt que d'appeler ces commandes manuellement. Consultez le [guide de mise à niveau de l'hôte](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md).

Pour les migrations PostgreSQL additives qui nécessitent de préparer une release de retour compatible utilisant le même SDK (`xec recovery-handlers`), de vérifier les programmes historiques de migration du registre (`reviewRegistryCliRelease`) et de coordonner un propriétaire de données PostgreSQL enrôlé (`xec migrate-release`), consultez [Migrations PostgreSQL additives examinées](./migrations.md#reviewed-additive-postgres-migrations).

### Vérifier le prochain démarrage du démon {#verify-daemon-startup}

Avant une mise à niveau contrôlée du démon, Omnitron compare l'inventaire en service avec la configuration qu'un nouveau démon chargerait depuis le disque. Des applications manquantes ou des chemins de release obsolètes font échouer le contrôle préalable avant l'arrêt du démon. L'exécutable Node réel d'un démon forké est capturé et réutilisé pour le redémarrage contrôlé, sans modifier le lien Node global de l'hôte. Les mises à niveau systemd préservent la liaison d'exécution capturée de l'unité. Les contrôles de santé propres à chaque application doivent réussir après la restauration.

Les nouveaux nœuds sans environnement d'exécution utilisent Node 22.23.4 par défaut. Les environnements d'exécution existants ne sont pas remplacés globalement par un déploiement. Vérifiez la compatibilité de moteur de vos applications et utilisez un environnement d'exécution ou une configuration de superviseur explicitement délimités lors de la mise à niveau d'un hôte exécutant d'autres logiciels.
