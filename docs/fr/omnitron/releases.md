---
id: "fr/omnitron/releases"
slug: "/fr/docs/omnitron/releases"
title: "Releases et vérification"
description: "Compilez à partir de commits de projet et de runtime épinglés, vérifiez les artefacts, attestez sur une stack et conservez un chemin de récupération."
locale: "fr"
canonicalId: "omnitron/releases"
canonicalSha256: "5ddac7f63569c6ef"
---

# Releases et vérification {#releases-and-verification}

`omnitron release` sépare la compilation d'un artefact de son déploiement. Une release enregistre le **commit du projet** et le **commit d'Omnitron** utilisés pour compiler ses applications. La compilation s'exécute dans des clones propres et stocke ses portes de validation, ses artefacts et son manifeste.

## Développement SDK local et déploiements depuis le registre {#local-sdk-development-and-registry-deployments}

[Configurez le registre](../getting-started/package-registry.md#project) pour votre espace de travail. Donnez au runner de build un lecteur distinct. Vérifiez que les versions épinglées sont disponibles avant de créer une release.

Committez les versions exactes de la plateforme dans votre catalogue pnpm ainsi que le fichier de verrouillage du registre qui en résulte. Avec un checkout local du framework, `omnitron sdk init` prépare un petit hook pnpm pour le dépôt consommateur. Committez ce hook et son fichier de verrouillage mis à jour. Arrêtez les applications de l'arbre de travail avant de basculer leurs dépendances installées. Depuis l'espace de travail consommateur :

```sh
omnitron sdk dev /work/framework --stack dev
```

La commande compile les paquets sélectionnés et vérifie leur résolution physique à travers les importateurs de l'espace de travail. Un profil privé sous `.omnitron/dev-sdk` fournit les surcharges locales et le verrou pnpm aux installations normales, aux commandes de test et aux IDE. Laissez la commande en cours d'exécution pendant que vous modifiez la plateforme. Elle surveille les modifications des sources, attend la réussite des compilations, puis actualise les applications en ligne affectées dont la politique de surveillance est activée dans la stack locale nommée. Un frontend Vite peut servir les modules compilés des paquets sélectionnés via son chemin HMR normal. Omettez `--stack` pour gérer vous-même le rechargement des applications. Utilisez `--no-watch` pour installer le profil séparément. Reprenez avec `omnitron sdk dev --stack dev`. La sélection enregistrée persiste, mais le watcher est un processus de premier plan : il s'arrête lorsque cette commande se termine.

Le changement de sélection conserve d'abord l'installation de dépendances et les sorties de compilation actuelles dans `OMNITRON_DEV_CACHE`. Cette copie de récupération est distincte des sauvegardes de base de données d'application : elle permet à `sdk recover` de restaurer exactement les octets précédents du SDK sans recompilation ni nouvelle résolution des dépendances. Placez le cache sur un volume de développement disposant de suffisamment d'espace pour le nombre d'octets conservés indiqué. Une recompilation ponctuelle explicite ou un démarrage validé conserve également une copie de récupération lorsque la sélection est déjà active. Un hit de cache Turbo peut toujours remplacer des fichiers dans le répertoire de sortie.

Pour les arborescences `node_modules` de `8 MiB` ou plus, les instantanés de récupération dev et registre utilisent le **format d'image de récupération SDK 1** — deux fichiers privés (`data` sous forme de flux séquentiel et `index` enregistrant les empreintes SHA-256 par page, les empreintes de fichiers, les modes, les horodatages, les répertoires et les liens symboliques). La restauration d'instantanés au format 1 nécessite une CLI prenant en charge le format d'image 1 (les instantanés de répertoire antérieurs restent lisibles). `omnitron sdk dev --prepared` lit simultanément l'installation active et l'image de récupération, et `preflightRuntimeRegistrySdks` vérifie l'état Git en amont, vérifie jusqu'à deux racines SDK simultanément et partage les preuves d'archive analysées de manière déterministe (`archiveScope`) entre les lecteurs.

À partir d'Omnitron 0.4.13, chaque ligne de progression du SDK nomme la phase suivante et indique la durée de la phase terminée ainsi que le temps total écoulé. L'inventaire mesure les fichiers sélectionnés. La rétention les copie et vérifie les copies. La vérification revérifie les fichiers d'origine et enregistre la preuve de récupération. Le volume en MiB signalé couvre les dépendances et les sorties générées.

Les lectures de fichiers, les vérifications d'entrées, le hachage des reçus, la vérification des archives et les copies indépendantes s'exécutent avec une concurrence bornée (copies parallèles d'arborescences sœurs sur des voies partagées, hachage annulable dans des threads de travail pour les arborescences non triviales et budget partagé de descripteurs de fichiers lors de la vérification des archives du framework installé). Les lignes de progression signalent les fichiers réguliers terminés, les liens symboliques et les MiB logiques au plus une fois toutes les 2 secondes pendant `retain` et une fois lors de `verify` (couvrant les octets logiques, y compris les candidats de cache ignorés et les fichiers clonés, et non l'utilisation physique du disque). La preuve enregistre le contenu, les modes et les liens symboliques dans un ordre déterministe. Si la copie échoue, tous les écrivains actifs se terminent avant la suppression du répertoire de staging privé. La récupération refuse les modifications externes ou une écriture interrompue dont la propriété ne peut être établie. Arrêtez les consommateurs de sources avant la récupération ; un délai d'attente expiré ne prouve pas qu'un ancien écrivain s'est arrêté.

Pour une stack d'arbre de travail arrêtée intentionnellement, confirmez d'abord que son dernier arrêt a conservé l'infrastructure. Obtenez une nouvelle révision de démarrage sur cet état arrêté, puis transmettez son condensat au watcher SDK :

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Le watcher compile le SDK et demande un démarrage pour cet arrêt. Les premières générations d'applications confirmées établissent les reçus du SDK. Si la réponse est perdue, inspectez l'état signalé avant de réessayer. Les applications qui gèrent leur propre HMR (`watch: false`) sont signalées séparément. Ajoutez `--no-watch` pour un seul démarrage révisé.

`omnitron --json sdk status` signale l'origine active et le nombre d'imports vérifiés.
Ajoutez `--explain` pour un diagnostic hors ligne comparant les métadonnées locales du registre, la révision/l'arbre du checkout, le fichier de verrouillage/les entrées, les versions résolues du SDK et `previous.identity` (identifiant les anciens reçus macOS comme `device-changed-without-uuid` — les nouveaux reçus macOS lient l'UUID du volume APFS + l'inode afin que les remontages restent vérifiables, et `verifyPreparedRegistryInputs` prend en charge la migration depuis les anciens reçus basés sur le numéro de périphérique) sans contacter le propriétaire d'exécution (`admission: "not-checked"`).
Ajoutez `--stack dev` pour vérifier les reçus existants par rapport aux générations actuelles du propriétaire, y compris les chaînes de mises à jour de runtime `local-sync` acceptées vérifiées via la ligne de base en lecture seule `registrySdk` enregistrée lors de la préparation révisée du runtime local (qui résout une limite `registeredPath` liée vers son `root` physique et ne modifie jamais les reçus d'installation ni n'autorise la sélection/récupération de SDK).
Pour confirmer un nouveau lancement `preserve` (ou un changement limité aux `staticCheckoutFiles` déclarés) sur un SDK de registre accepté et inchangé sans toucher aux autres stacks, exécutez
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(ou `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Les révisions de dépôts consommateurs dans `sdk reattest` et les transitions de SDK acceptent des identifiants d'objet Git complets en minuscules au format **SHA-1 (40 caractères hexadécimaux)** ou **SHA-256 (64 caractères hexadécimaux)** correspondant à `--show-object-format=storage` — les condensats abrégés et les tags sont rejetés, les deux checkouts d'une transition ou d'une révision statique doivent utiliser le même format d'objet consommateur, et les révisions du framework/runtime (`--omni-commit`, `--reader-commit`, `framework`) restent au format SHA-1 à 40 caractères.
Lors de l'inspection de projets locaux pairs qui épinglent une version différente de pnpm pendant `sdk registry --prepare/--check/--review`, définissez `OMNITRON_SDK_INSPECTION_PNPM` sur le chemin absolu d'un exécutable pnpm. Lors d'une **première** transition de registre ciblée (`omnitron sdk registry --previous-registry-artifacts --stack <name>` avec `--prepare` ou `--prepared --start-stopped` et aucun reçu de lancement SDK préalable), le planificateur peut conserver un patch exact commité de `@omnitron-dev/prism@<semver>` sous `patches/<name>.patch` (blob Git régulier `<= 1 MiB`, référencé par `pnpm-workspace.yaml` et épinglé par SHA-256 dans le fichier de verrouillage) pour un rollback après une vérification stricte en mémoire des remplacements exacts de texte LF sur jusqu'à 16 fichiers `dist/**/*.js` / `dist/**/*.d.ts` (`<= 8 MiB` au total) ; le patch vérifié apparaît sous `plan.before.rollbackPatch` (couvert par le condensat de révision), tandis que la release candidate doit passer à une version différente de `@omnitron-dev/prism` et à un autre commit du framework sans **aucun** patch `@omnitron-dev/*`. Voir [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/SDK-REATTEST.md).
Après avoir arrêté les applications qui utilisent le SDK de dev, choisissez la commande qui correspond à la distribution dans le fichier de verrouillage du projet.

| Distribution du projet | Retour depuis le développement | Vérification |
| --- | --- | --- |
| Paquets npm | `omnitron sdk registry` | Les versions installées et les SHA-512 correspondent au fichier de verrouillage figé du registre. |
| Archives SDK commitées | `omnitron sdk vendored` | Les blobs Git d'archive, les empreintes du fichier de verrouillage, les fichiers de paquets installés et les dépendances transitives du framework correspondent. |

Définissez `omnitron.release.frameworkInput` dans le manifeste du paquet racine sur `"registry"` ou `"vendored"` pour exiger cette entrée lors des builds de release. Pour une release vendored, fournissez la révision complète du framework avec `--omni-commit` et le dépôt source pour la reproduction. Le compilateur vérifie les archives avant d'installer le projet. Utilisez `omnitron sdk recover` si un changement de distribution a été interrompu.

## Recompilation d'un artefact {#rebuilding-an-artifact}

Une compilation ciblée résout les mêmes noms de stack que le démon. Elle lit `omnitron.stacks.json` depuis le répertoire enregistré dans le checkout propre, puis applique les déclarations du fichier d'écosystème avec priorité en cas de collision de noms. La sélection d'artefacts, les programmes de migration de base de données et les fichiers statiques de passerelle utilisent cette table résolue. Un fichier de stack invalide arrête la compilation.

Enregistrez le répertoire contenant la configuration d'écosystème. Le compilateur clone l'ensemble du dépôt au commit sélectionné et lit cette configuration depuis son chemin enregistré. En partant de là, il recherche le fichier `pnpm-lock.yaml` commité le plus proche jusqu'à la racine du dépôt. Le répertoire de ce fichier de verrouillage régit l'installation des dépendances, les compilations de l'espace de travail et les portes de validation. Une configuration imbriquée peut partager le fichier de verrouillage du monorepo. Le manifeste enregistre son chemin relatif dans `project.directory`.

Déclarez `@omnitron-dev/titan` comme dépendance d'exécution de chaque application d'amorçage. Lors de l'empaquetage, le compilateur résout son point d'entrée public dans le graphe d'application installé. Une dépendance Titan fournie uniquement par un espace de travail parent échoue à cette vérification avant qu'une archive ne soit écrite.

Compilez à partir de commits propres du projet et du framework avec les fichiers de verrouillage enregistrés et leur gestionnaire de paquets épinglé. L'horodatage de compilation dans un paquet de framework propre est la date du commit ; l'enregistrement de release consigne le moment où la compilation a réellement eu lieu. Un export de sources sans métadonnées Git peut fournir `SOURCE_DATE_EPOCH` en secondes Unix entières pour l'horodatage de compilation. La CI compare le SHA-256 de deux archives compilées et empaquetées indépendamment et vérifie que la modification du contenu d'un fichier ou d'une permission d'exécution modifie l'empreinte.

Des empreintes d'archive identiques identifient les octets livrés. Elles n'identifient pas à elles seules un processus en cours d'exécution et ne prouvent pas que des dépendances natives compilées pour macOS s'exécuteront sous Linux. Utilisez le reçu de lancement et le runtime de la destination lors de la vérification d'une stack.

### Choisir le stockage des builds {#choose-build-storage}

Le compilateur natif, le catalogue des releases, l'inspection des artefacts et l'élagage utilisent la même variable `OMNITRON_RELEASES_DIR`. Sans elle, les releases résident dans `$OMNITRON_HOME/releases` (par défaut : `~/.omnitron/releases`). Définissez cette variable dans l'environnement du contrôleur et de la CLI pour placer les checkouts source, les dépendances de build installées, les journaux et les artefacts sur un disque dédié.

Créez d'abord les répertoires sur un disque de build monté. Par exemple :

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Le répertoire des releases doit être absolu et déjà exister. Un disque indisponible fait échouer l'opération ; Omnitron ne crée pas de chemin de montage de remplacement et ne se rabat pas sur le disque système. Les sorties de compilation temporaires utilisent un répertoire privé unique sous la racine temporaire du système d'exploitation (`TMPDIR` sur macOS/Linux, `TEMP`/`TMP` sur Windows). Chaque processus enfant reçoit ce répertoire privé ; une exécution normale, un échec ou une annulation le supprime. Une terminaison brutale du processus de compilation peut laisser des données temporaires derrière elle. Gardez une racine temporaire courte lorsque les tests créent des sockets Unix. `--keep-source` conserve les checkouts source, mais pas les fichiers temporaires.

Le choix du stockage appartient à l'hôte. Les surcharges d'environnement par compilation ne peuvent pas modifier ces chemins. Changer le répertoire ne migre pas un catalogue existant : préservez ses artefacts et ses enregistrements, et coordonnez tout déplacement avec les compilations et les déploiements actifs. Un contrôleur en cours d'exécution doit recevoir le même paramètre via son activation normale et révisée.

### Qualifier une copie de travail distincte {#qualify-a-separate-working-copy}

Installez les dépendances dans chaque copie extraite en utilisant la cible Node et la version de pnpm épinglées par le projet. Conservez `verifyDepsBeforeRun: error`. Un lien symbolique vers l'intégralité du répertoire `node_modules` d'une autre copie extraite réutilise également l'état et les liens de son espace de travail ; des fichiers de verrouillage identiques ne suffisent pas à en faire l'installation de cette copie. Partagez plutôt le [magasin adressable par contenu](https://pnpm.io/symlinked-node-modules-structure) du gestionnaire de paquets. Sur une copie nouvellement extraite, exécutez normalement les vérifications déclarées du projet :

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Utilisez `--offline` lors de l'installation lorsque le magasin contient déjà tous les paquets requis. Un paquet manquant constitue un prérequis en échec. Conservez intacts le fichier de verrouillage, les vérifications d'intégrité des archives et les scripts de build autorisés. Exécuter directement un binaire de test sous-jacent peut aider à diagnostiquer un échec, mais ne prouve pas que le point d'entrée normal du gestionnaire de paquets a réussi. Les dépendances natives doivent correspondre à la version de Node, au système d'exploitation et à l'architecture sélectionnés.

Les vérifications sur une copie de travail couvrent les fichiers présents lors de cette exécution. Pour une release, commitez le code source prévu et utilisez le builder existant. Il crée de nouveaux clones, installe les dépendances à partir du fichier de verrouillage figé et enregistre les portes de validation et les artefacts déclarés. Pour les archives de framework vendored, fournissez leur révision source complète et un dépôt local qui la contient ; le builder reproduit et vérifie leurs octets. La reproduction exécute le `pnpm run build` déclaré par le framework, y compris toutes les étapes auxiliaires de génération et de déclaration, avec les lectures du cache Turbo désactivées. Elle ne lui substitue pas une liste partielle de tâches. Le résultat doit correspondre au SHA-512 de chaque archive commitée avant l'installation de l'application ou l'exécution des portes de validation. Un dépôt Git local est une source prise en charge et ne nécessite pas de push.

Les builds actuels des paquets SDK résolvent le compilateur à partir du fichier de verrouillage de l'espace de travail. Pour un SDK historique, conservez les outils de build requis par cette révision dans le `PATH` du builder isolé. Si ses scripts de build appellent `npx`, incluez le CLI npm fourni avec la distribution Node.js épinglée. Exécutez le build déclaré du paquet dans la même image, avec le même `PATH` et la même politique réseau, avant de qualifier la release complète. Le reçu du build complet identifie les artefacts obtenus.

Un répertoire de contrôleur isolé maintient les enregistrements et les sorties de qualification en dehors du registre d'un contrôleur en cours d'exécution. Créez un nouveau répertoire pour la tentative, laissez son démon arrêté et utilisez le même répertoire pour les deux commandes :

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Enregistrez le répertoire contenant `omnitron.config.ts`, qui peut être imbriqué dans un monorepo. Déclarez les portes de validation via `omnitron.release.gates` dans le `package.json` de l'espace de travail ou son fichier `scripts/gates.mjs` existant (qui doit être un blob Git régulier dans le commit épinglé), jamais les deux. Le champ optionnel `omnitron.release.gateTimeoutMinutes` associe les noms déclarés dans `omnitron.release.gates` à des délais en minutes entières (`1..1440`, `120` minutes par défaut, enregistrés dans chaque `GateOutcome.timeoutMs`). Le builder vérifie les noms de portes dans `package.json`, les délais, les entrées Git `omnitronEsbuildRecovery` et les corps de scripts — ainsi que la présence et le type de `scripts/gates.mjs` — par rapport au commit Git épinglé après l'installation et avant **chaque** script de porte afin que les hooks de cycle de vie ne puissent pas modifier la politique des portes après le checkout. Sans l'un ni l'autre, le manifeste enregistre `not-run` ; un artefact ne constitue pas une preuve que les tests ont réussi. `OMNITRON_HOME` isole l'état du contrôleur, pas les bases de données de test, les ports d'application ou les services externes. Configurez-les séparément pour les vérifications du projet.

### Préserver la sémantique de résolution du gestionnaire de paquets {#keep-package-manager-resolution-semantics}

Une release vérifiée préserve le graphe de dépendances de production installé à partir de son fichier de verrouillage figé. La réutilisation de build hache les règles de surcharge pnpm effectives, leur ordre et le contenu des archives de surcharge locales. Les fichiers qualifiés par version, les alias, les sélecteurs propres à un parent et les suppressions de dépendances participent donc à la même identité de build sans être convertis vers les règles d'un autre gestionnaire de paquets. Modifier les octets d'une archive au même chemin invalide la réutilisation ; une copie extraite identique à un autre chemin temporaire ne l'invalide pas. Les archives de surcharge locales doivent rester à l'intérieur de l'espace de travail sélectionné et conserver leurs octets vérifiés.

Un bundle source installable avec npm est une sortie différente. Ses formes de surcharge prises en charge sont plus restreintes. En particulier, `parent>child` dans pnpm cible un enfant direct, tandis qu'une surcharge imbriquée npm affecte également les descendants plus profonds. Omnitron refuse toute conversion non prise en charge plutôt que d'élargir son effet. Les archives locales qualifiées par version nécessitent également le chemin de release vérifié :

```bash
omnitron release build <project>
```

Cela empaquette le graphe installé vérifié pour la cible sélectionnée. Cela n'assouplit pas les vérifications d'admission des sources, du fichier de verrouillage, des archives ou du runtime. Consultez la [sémantique native des surcharges pnpm](https://pnpm.io/settings/dependency-resolution#overrides) et la [sémantique des surcharges de bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Séparer l'identité du dépôt des identifiants {#keep-repository-identity-separate-from-credentials}

Les adresses de dépôt deviennent une provenance de build publique dans le CLI, la Console et les manifestes exportés. Utilisez un assistant d'identifiants Git ou un agent SSH pour l'authentification. Les builds de release rejettent les URL distantes contenant des informations utilisateur HTTP, des mots de passe, des paramètres de requête ou des fragments avant le clonage ou l'enregistrement de ces adresses. Les noms d'utilisateur SSH ordinaires et les chemins de dépôt locaux restent pris en charge.

Un manifeste existant non sûr ou mal formé est signalé comme **invalid manifest**, avec un motif de refus sûr ; il n'est pas présenté comme un build inachevé. Le catalogue retient ses métadonnées brutes, y compris les manifestes producteurs intégrés. L'admission vérifie ces mêmes identités sans modifier leurs octets épinglés. Restaurez un manifeste d'origine vérifié ou créez une nouvelle release avec un dépôt distant sans identifiants ; modifier un manifeste sélectionné invalide son empreinte.

### Opérations indépendantes par projet {#independent-project-operations}

Une équipe projet peut soumettre un build au contrôleur depuis le CLI ou **Releases → Build** dans la Console. Les deux soumettent au même service Netron. L'identifiant de tâche renvoyé identifie le travail d'un client à l'autre. Fermer le client laisse la tâche sous la supervision du contrôleur.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Exécutez `omnitron --json release preflight` pour inspecter les outils installés, les emplacements de build et la prise en charge de la publication. La boîte de dialogue de build de la Console lit les mêmes capacités et respecte les contrôleurs plus anciens dotés d'un seul builder exclusif. Différents projets peuvent être construits simultanément. Une soumission en double est refusée avec l'identifiant de la tâche existante. Utilisez cet identifiant pour suivre ou annuler la tâche. Le contrôleur démarre jusqu'à deux builds par défaut, ou un seul sur un builder mono-CPU. Définissez `releaseBuildConcurrency` dans la configuration de l'instance pour l'adapter à la capacité CPU, mémoire, disque et aux services de test. Les projets supplémentaires attendent dans l'ordre de soumission. L'annulation d'une tâche en file d'attente la retire avant l'installation ou l'exécution. Chaque tâche en cours dispose de son propre répertoire source, de ses journaux, de ses groupes de processus et de son signal d'annulation.

Les tâches en file d'attente et en cours d'exécution apparaissent dans la vue **Releases** du projet. L'espace de travail global affiche les tâches actives sur l'ensemble des projets. Les opérateurs peuvent annuler une tâche. Les observateurs peuvent inspecter sa progression. Les surcharges d'environnement nécessitent un accès administrateur. L'historique des tâches conserve les noms des variables d'environnement et omet leurs valeurs. Après un redémarrage du contrôleur, un manifeste final permet de récupérer le résultat. Une tâche incomplète est identifiée comme interrompue et reste disponible pour inspection. Effectuez une nouvelle soumission pour la relancer.

#### Déployer une release qualifiée {#deploy-a-qualified-release}

Effectuez le build sur une machine correspondant à la cible d'exécution, y compris l'exécutable Node, l'ABI et la libc. Le point d'entrée au premier plan `release build` prend en charge les builders CI isolés sans contrôleur actif. Un magasin de releases compatible S3 configuré et partagé transporte les releases qualifiées entre un builder et un contrôleur. L'index est publié une fois que tous les octets sont arrivés. Les rédacteurs actuels adressent chaque charge utile par SHA-256 et valident un index au format 2 à l'aide d'un PUT S3 conditionnel. Des éditeurs concurrents soumettant des builds différents sous le même identifiant ne peuvent pas écraser la charge utile retenue. Des mesures concurrentes d'un même build fusionnent avec l'index actuel. Les lecteurs vérifient chaque charge utile et le manifeste avant d'installer la release.

Mettez à niveau les contrôleurs qui publient vers un magasin partagé ou en récupèrent des éléments avant d'activer les écritures au format 2. Les lecteurs actuels acceptent également le format 1. Un index hérité inchangé reste au format 1. La mise à jour de son contenu ou l'exécution d'une réparation publie un instantané vérifié au format 2. Les applications déjà installées utilisent leur sélection locale. Le point de terminaison S3 doit prendre en charge les PUT conditionnels et les ETag forts.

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

**Releases → Build a release** propose **Publish verified build to shared store** lorsque le contrôleur annonce une destination configurée. Les deux clients soumettent la même tâche. La publication démarre une fois que toutes les portes de validation ont réussi et que les artefacts demandés sont construits. Le reçu final inclut le SHA-256 de l'index. Si un contrôleur perd la réponse, inspectez la tâche et utilisez `release push <id>` pour réconcilier le build terminé. Un builder isolé peut toujours exécuter un build au premier plan et publier son répertoire vérifié avec `release push` depuis une machine configurée.

**Releases → Deploy** et la boîte de dialogue de release de la pile acceptent une sélection du catalogue ou un identifiant de release exact. La vérification initiale est en lecture seule. **Fetch and verify** transfère une release manquante dans le catalogue du contrôleur et répète l'admission de la cible. La préparation met également en scène les archives installées pour une pile locale. Les opérateurs sur différentes piles demandant la même release manquante partagent le téléchargement. Un répertoire local incomplet reste intact pour investigation. Un `stack start --release` explicite peut récupérer lui-même depuis le magasin configuré. La reprise automatique utilise la sélection installée.

Lors d'un démarrage, le CLI interactif et la Console affichent l'évolution des observations des nœuds et des applications pour le projet, la pile et la release sélectionnés. La boîte de dialogue peut ouvrir la pile pendant que l'exécution se poursuit. Un transfert terminé ou un flux de progression indisponible ne clôture pas le démarrage. Après le déploiement, inspectez les reçus de lancement et l'état de disponibilité des applications. La restauration utilise la release vérifiée précédente via les mêmes opérations d'admission et de démarrage. Vérifiez la compatibilité de la base de données et conservez un point de récupération propre à la pile lorsqu'une migration modifie des données persistées.

Les emplacements de build et les baux de déploiement protègent des ressources différentes. Sur des nœuds disjoints, les projets se déploient indépendamment. Les déploiements immuables attendent jusqu'à cinq minutes un rédacteur identifié sur un nœud partagé. Définissez `settings.deploymentLeaseWaitSeconds` de 0 à 1800 dans la déclaration de la pile. Zéro signale immédiatement la contention. `stack progress` et la vue de déploiement de la Console affichent le nœud occupé et la pile qui le détient. Les autres nœuds acquis sont libérés pendant l'attente. Une nouvelle vérification d'admission précède la première mutation après une contention. Une commande distante non résolue nécessite une inspection. Tous les nœuds cibles doivent être joignables pour acquérir leurs baux en vue d'un déploiement immuable.

La conception du plan de contrôle décrit les limites de propriété et les scénarios de défaillance pour les hôtes partagés. [Audit et conception du déploiement multi-projets](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecter la provenance des migrations {#inspect-migration-provenance}

Un artefact d'application enregistre son paquet Git propriétaire dans
`artifacts[].packageSource`. La table `migrations` identifie les fichiers de
migration suivis ; `migrationPrograms` identifie les modules d'entrée
explicitement déclarés, y compris les registres dont le nom de fichier ne
contient pas `migrations`.

Chaque entrée déclarée enregistre le chemin source, le blob Git et le SHA-256,
ainsi que le chemin compilé et le SHA-256 issus de la fermeture empaquetée
réelle. Le constructeur utilise la même propriété de base de données et les mêmes
surcharges de pile que le déploiement. Avec `--for <stack>`, il enregistre les
déclarations de cette pile. Sans pile sélectionnée, il combine les piles
configurées et refuse les liaisons conflictuelles. Il vérifie les fichiers
physiques et les octets sources validés sans exécuter le code de l'application
ni celui des migrations.

La provenance des programmes ne prouve pas quelles migrations ont été exécutées
dans une base de données, et elle ne répertorie pas non plus chaque fichier
source importé. Un registre peut changer lors de l'ajout d'une migration ; son
empreinte est distincte de la table immuable des fichiers de migration.
L'exécuteur partagé Kysera reste chargé de comparer le contenu des migrations
appliquées avec l'historique de la base de données. Les applications importées
conservent les enregistrements du producteur. Des enregistrements manquants dans
un artefact plus ancien signifient **inconnu**, et une table de fichiers de
migration vide ne prouve pas l'absence de programmes de migration.

### Inspecter une archive sans l'exécuter {#inspect-an-archive-without-running-it}

Utilisez le point d'entrée public `@omnitron-dev/omnitron/release-archive`
lorsque vos outils doivent inspecter hors ligne des modules compilés, des
binaires natifs ou des ressources statiques :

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
indépendamment du dépôt inspecté. Le résultat inclut l'artefact consommateur,
son producteur et sa cible d'origine, la fermeture vérifiée, ainsi que la taille
et le SHA-256 de chaque fichier demandé. Le dépôt par défaut peut être remplacé
avec `releasesRoot`.

L'inspection réutilise le chargement de la release, l'extraction bornée et la
vérification complète de la fermeture. Elle accepte une cible différente de la
machine d'inspection et n'importe jamais de code applicatif, ne démarre aucun
propriétaire et n'enregistre aucune installation. Les fichiers demandés doivent
être des membres physiques réguliers. Le hachage est effectué en flux continu ;
`includeContents` autorise au maximum 4 Mio par fichier et 16 Mio par requête.
Vous pouvez demander jusqu'à 64 fichiers, en plus du point d'entrée de
lancement. Les copies temporaires privées sont supprimées en cas de succès comme
en cas d'échec. Les limites de ressources du vérificateur d'arborescence complète
existant continuent de s'appliquer.

Cela prouve l'intégrité par rapport au manifeste de confiance, mais pas
l'autorisation de déploiement, le passage des jalons de release, le comportement
de l'application ni la sûreté des migrations. Une archive héritée sans point de
lancement compilé, fermeture ou cible enregistrés est refusée. Le chargeur
partagé vérifie toutes les archives de la release sélectionnée ; ainsi, un
artefact frère absent ou corrompu entraîne également le refus de l'inspection.

### Faire correspondre la cible d'exécution {#match-the-execution-target}

Une archive d'application contrôlée contient son code compilé, ses dépendances
de production, ses paquets optionnels installés et ses dépendances paires
résolues. Construisez-la avec le système d'exploitation, l'architecture, le
binaire Node et la libc cibles. `omnitron release show <release>` et
**Releases → Built with** affichent la cible. Les manifestes plus anciens
affichent *Target not recorded*. La sortie JSON inclut également l'empreinte de
l'exécutable Node.

L'application possède son propre SDK complet et son adaptateur d'amorçage.
L'installation locale et l'installation distante préservent le même graphe de
dépendances archivé : les octets des paquets, les dépendances paires, les
dépendances optionnelles et les identités des modules restent ceux admis lors de
la construction. Un propriétaire mis à jour indépendamment fournit la
supervision des processus et l'exécutable Node exact ; il ne remplace pas les
paquets Titan ou Omnitron de l'application. Le commit du SDK de l'application et
celui du propriétaire sont des identités distinctes et peuvent différer.

Les deux chemins utilisent la même extraction d'archive bornée et la même
vérification de fermeture. Avant l'exécution, ils vérifient l'empreinte et la
taille de l'archive, le point d'entrée de lancement compilé, le graphe de paquets
privé, la charge utile complète, la cible et les options Node autorisées. La
livraison contrôlée s'exécute hors ligne, sans installer de dépendances ni
relier le graphe. Toute discordance refuse l'opération en indiquant sa cause ;
reconstruisez pour la cible requise ou corrigez l'entrée déclarée au lieu de
modifier une archive installée.

L'admission distante et la livraison contrôlée utilisent la même sonde
authentifiée de propriétaire natif. Elle vérifie le superviseur enregistré, le
processus actif, le runtime scellé et le protocole privé d'exécution résidente
Netron 1. La sonde mesure la cible avec l'exécutable Node réel du propriétaire,
indépendamment du contrôleur et du shell de connexion SSH. L'admission compare la
plateforme, l'architecture, la version de Node, l'ABI native, le SHA-256 de
l'exécutable et la libc par rapport au producteur de chaque artefact. Un commit
de framework identique ne peut pas remplacer cette preuve ; des commits de
framework différents sont valides.

Le backend récepteur fournit l'extracteur à partir de son runtime attesté ; le
propriétaire fournit la liaison d'exécution. L'identifiant du propriétaire, le
PID et l'époque du contrôleur sont vérifiés avant la livraison, l'enregistrement
et le démarrage. Un protocole inconnu, un démon couplé ou une autorisation
modifiée refuse l'opération. Ces vérifications préservent les exigences
existantes en matière de rôle et de cloisonnement des destinataires ; elles ne
constituent pas une transaction inter-nœuds. Un propriétaire plus ancien peut
exécuter le SDK compatible propre à son application sans revendiquer les
capacités plus récentes de reçu de lancement.

Le paramètre optionnel `NODE_OPTIONS=--max-old-space-size=<MiB>` doit
correspondre à la valeur enregistrée dans l'archive. Les chemins de modules,
chargeurs et préchargements supplémentaires ne peuvent pas être attestés. La
vérification de l'amorçage de release inspecte les arbres Git par lots bornés,
la vérification des applications figées calcule `treeSha256` en une seule passe
(et les lancements classiques ignorent la vérification redondante préalable à
l'introspection), et après le démarrage le propriétaire vérifie le point
d'entrée de l'application, le runtime et l'arborescence de fichiers installée.
Le reçu de lancement permet à la CLI et à la Console de distinguer l'historique
de livraison de la release qu'un processus exécute réellement.

### Interpréter un démarrage distant après une réponse perdue {#remote-start-evidence}

Une connexion interrompue laisse deux questions distinctes. Le nœud récepteur
a-t-il démarré l'application ? Le contrôleur peut-il confirmer quelle release est
en cours d'exécution ? Vérifiez le reçu de lancement du récepteur, le nombre
d'applications en ligne et la santé des applications avant de répéter un
démarrage.

Le contrôleur peut lire le diagnostic ciblé du récepteur après la perte d'une
réponse SSH. Il distingue un résultat en attente, un dépassement de délai, une
perte de connexion au démon et une configuration modifiée. Un démarrage partiel
peut inclure le nombre d'applications en ligne. La sortie brute de la CLI reste
sur le nœud récepteur.

Le provisionnement peut attendre jusqu'à deux minutes lorsque les seules
vérifications inachevées sont les premières sondes de santé Docker. Il vérifie
les mêmes identités de conteneurs et le résultat complet du provisionnement
avant l'installation de l'application.

### Épingler une pile locale {#pin-a-local-stack}

Une pile locale peut garder son code applicatif séparé de la copie de travail du
développeur. Sa release sélectionnée identifie l'archive et le manifeste
utilisés pour les démarrages futurs. La configuration du projet enregistré
continue de fournir ses répertoires de travail, son environnement, ses
emplacements de données et son infrastructure. Une pile qui n'a jamais
sélectionné de release continue de démarrer à partir de son arborescence de
travail.

L'admission compare les entrées sources de la configuration avec le commit de la
release. Les importations relatives peuvent atteindre des configurations sœurs
ou des fichiers partagés n'importe où dans le même dépôt ; ces fichiers et les
répertoires de configuration livrés participent à la vérification. Un lien
symbolique utilisé et sa cible résolue participent tous deux : le seul fait de
modifier le lien ne peut pas sélectionner silencieusement une autre configuration
dont les octets actuels sont identiques. Chaque lien utilisé doit être suivi, y
compris les liens dans les chemins de répertoires ; sa cible résolue doit rester
dans le même dépôt et ne peut pas être une entrée source ignorée. Les mêmes
règles s'appliquent aux liens utilisés par les fichiers de configuration livrés.
Les liens non suivis ou sortant du dépôt, les cibles ignorées, le code importé
en dehors du dépôt et les sources situées dans un sous-module Git sans sa propre
liaison vérifiée entraînent le refus de l'admission.

Une erreur d'inventaire des entrées arrête la préparation ; elle ne réduit pas
silencieusement l'ensemble des fichiers vérifiés. Les fichiers d'exécution
ignorés ordinaires, tels que les secrets locaux à la machine lus explicitement
par la configuration, restent des entrées d'exécution dont les octets ne sont
pas vérifiés par rapport au commit de la release. Cette exception ne rend
admissibles ni le code importé ignoré ni la cible ignorée d'un lien symbolique
utilisé. Un reçu source n'atteste pas chaque fichier externe ou service que le
code de configuration de confiance peut lire.

1. Construisez la release du projet pour la cible d'exécution locale. Chaque
   application a besoin d'un point d'entrée empaqueté et d'un graphe complet de
   dépendances de production. Les applications d'amorçage doivent résoudre leur
   propre adaptateur Titan et Omnitron compatible. Par défaut, l'amorçage
   empaqueté est `dist/bootstrap.js`. Définissez `releaseEntry` sur
   l'application pour sélectionner un autre fichier JavaScript compilé à
   l'intérieur de son paquet.
2. Exécutez `omnitron --json stack prepare-release <project> <stack> <release>`.
   La préparation vérifie les archives et les dépose dans un répertoire privé.
   Elle peut s'exécuter pendant que la pile sert du trafic. Une préparation
   réussie peut signaler `prepared: true`, `ok: false`, `state: "requires-stop"`.
   Les fichiers sont prêts, mais les applications actives utilisent encore le
   code précédent. Pour une pile locale à propriétaire indépendant,
   `declarations: "refresh-required"` signifie que le contrôleur a besoin des
   déclarations de ce candidat spécifique avant de pouvoir examiner la
   préservation. Un administrateur exécute
   `omnitron topology refresh <project> <stack> --release <release>` pendant que
   le déploiement actuel est en service. Inspectez tout échec de capture par
   application. Vérifiez de nouveau l'admission et exécutez
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   pour examiner les ressources réelles avant de planifier l'arrêt. Un
   placement qui nécessite un arrêt continue de signaler cet état.
3. Enregistrez la sélection actuelle obtenue via
   `omnitron --json stack status <project> <stack>` et convenez d'une fenêtre de
   maintenance applicative. Pour maintenir les bases de données et les autres
   conteneurs de la pile en cours d'exécution, examinez
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, puis
   exécutez le même mode avec `--review <digest>`. Cela arrête les
   applications, désactive la reprise automatique et préserve la propriété de
   l'infrastructure ainsi que la release sélectionnée. Confirmez chaque reçu
   d'arrêt avant de continuer. N'omettez `--keep-infrastructure` que lorsque le
   plan examiné inclut la suppression de conteneurs. Gardez la release
   précédente ou l'arborescence de travail disponible pour une restauration.
4. Exécutez `omnitron stack start <project> <stack> --release <release>`.
   Vérifiez la disponibilité des applications et les contrôles de santé
   spécifiques à la source. Un démarrage ultérieur simple, y compris une
   récupération du contrôleur, sélectionne le même manifeste. Les rechargements
   de projet préservent l'entrée physique de la release.

Le contrôleur stocke l'identifiant sélectionné et le SHA-256 du manifeste dans
SQLite. Le propriétaire maintient les applications cloisonnées pendant que leurs
définitions changent. Si le propriétaire perd un accusé de réception pendant le
basculement, inspectez la pile avant d'émettre un démarrage explicite pour
terminer l'opération. Un contenu de release modifié ou manquant bloque le
lancement.

Avant de tester la récupération après un plantage du contrôleur, vérifiez que
`execution.recovery.status` vaut `ready` pour la nouvelle génération. L'arrêt ou
le démarrage d'une application invalide le certificat précédent. Un plantage
avant le certificat suivant laisse le propriétaire résident servir ses
applications et le superviseur en attente de réconciliation. Consultez
[Récupération après un plantage du backend](./backend-handoff.md#recovery-after-a-backend-crash).

Pour revenir en arrière, confirmez que les applications concernées sont
arrêtées et exécutez la même commande de démarrage avec l'identifiant de la
release précédente. Si la source d'origine était l'arborescence de travail,
utilisez `omnitron stack start <project> <stack> --working-tree`. Ce choix
affecte les redémarrages ultérieurs. Les migrations de base de données, les
écritures externes et les événements arrivés pendant l'indisponibilité
nécessitent leur propre plan de compatibilité et de récupération. Un retour en
arrière du code ne restaure pas ces données.

Un épinglage local nécessite un propriétaire d'exécution indépendant connecté
sous macOS ou Linux et l'empreinte de l'exécutable Node enregistrée au moment de
la construction. Une allocation détenue par un autre contrôleur obtient sa
release auprès de ce contrôleur. Une passerelle locale servant un répertoire
statique mutable de l'arborescence de travail ne peut pas utiliser cette
sélection de release. Une application reposant sur un script ou un lien
symbolique en dehors de l'archive doit empaqueter cette dépendance avant de
pouvoir être épinglée.

### Modifier les applications d'une pile locale {#changing-a-local-stacks-applications}

Suivez la même procédure de préparation de release, d'arrêt validé et de démarrage
explicite lorsqu'une pile locale ajoute ou supprime des applications. Une pile de
développement non épinglée utilise le même contrat de propriétaire avec sa
configuration enregistrée. Le propriétaire doit annoncer
`stoppedStackReconciliation@1`. La commande CLI `stack prepare-release` et
l'admission de release de Console indiquent quels enregistrements conservés seront
retirés. Un propriétaire plus ancien signale la mise à niveau du propriétaire
requise avant que la release sélectionnée ne change.

1. Conservez la configuration, la release et le plan de récupération des données
   précédents. Préparez la nouvelle configuration et la nouvelle release, y compris
   les archives producteur complètes pour toute application importée. Le hachage du
   script d'un worker partagé ne suffit pas à épingler le SDK qu'il importe.
2. Vérifiez et effectuez l'arrêt de **l'ensemble de l'ancienne pile**. Son
   inventaire conservé inclut les applications déjà retirées de la configuration
   cible. Utilisez `--keep-infrastructure` lorsque ses bases de données et autres
   conteneurs doivent rester actifs.
3. Démarrez explicitement la nouvelle release. Le propriétaire vérifie les
   générations exactes arrêtées, libère les surveillances de sources obsolètes,
   met à jour les définitions conservées et retire les enregistrements situés hors
   du graphe cible. Il autorise ensuite le démarrage normal ordonné par
   dépendances. Les journaux, les artefacts et l'infrastructure sont préservés.
4. Vérifiez la release observée et l'état de santé de chaque application. Après
   une interruption du contrôleur, inspectez l'état réel du propriétaire et
   relancez explicitement le démarrage sélectionné. La récupération à froid lit la
   même sélection SQLite. Le démarrage initial et la reprise automatique ne
   suppriment jamais d'eux-mêmes les applications conservées.

Pour effectuer un retour arrière, arrêtez la pile actuelle, restaurez la
configuration précédente et sélectionnez explicitement sa release précédente. Les
enregistrements précédemment retirés sont recréés à partir de ces artefacts scellés
d'origine. Un plan obsolète, une fin de processus non confirmée, une opération
inachevée ou un échec d'écriture durable bloque la transition ; cela n'est pas
traité comme un retrait réussi.

Pour les extensions réversibles à une seule application sur un destinataire
annonçant `stoppedStackReconciliation`, `omnitron stack check-release` et
`omnitron stack start` acceptent `--infrastructure preserve --add-application <name>`
(pour une application indépendante sans dépendances de démarrage ni migrations) et
`--return-expansion <digest>` (avec `--deployment-review`) pour revenir proprement
à l'état initial.

Une pile de développement distincte peut alors fournir le HMR tandis qu'une pile
de services partagés conserve son graphe producteur scellé. La scission d'une pile
mixte existante nécessite toujours un arrêt validé de toutes les applications
appartenant à cette ancienne pile. Cela ne fournit pas d'arrêt public persistant
ni de sélection de source par application, et ne rend pas un basculement global de
la pile sûr sans examiner les services partagés qu'il affecte.

### Mode développement et release sélectionnée {#development-mode-and-a-selected-release}

Une pile locale peut exécuter soit son arbre de travail enregistré, soit une
release sélectionnée. Un hôte local, un checkout de projet utilisé comme `cwd` et
`watch: true` n'impliquent pas que le code exécuté provienne de ce checkout.
Inspectez l'identité de release observée et le point d'entrée de chaque
application. Un serveur web statique empaqueté n'exécute pas Vite et ne fournit
pas de HMR ; modifier le checkout ne peut pas mettre à jour ce serveur.

La sélection persistante actuelle s'applique à **l'ensemble de la pile**.
`stack start --working-tree` modifie les lancements ultérieurs pour toutes ses
applications et exige un arrêt validé de cette pile. `project reread` préserve la
release sélectionnée. Il n'existe actuellement aucun basculement durable par
application entre le code de l'arbre de travail et celui d'une release. Ne
remplacez pas une charge utile installée et ne redéfinissez pas en privé une
entrée de propriétaire pour en simuler un : cela contourne la sélection et risque
d'être perdu lors d'une récupération.

Une transition fiable par application nécessite la même sélection de source
persistante au démarrage, lors de la relecture et dans les diagnostics, ainsi
qu'une transition de propriétaire limitée aux applications sélectionnées. Elle doit
préserver les identités des autres processus, survivre à une interruption du
contrôleur et conserver la source précédente pour le retour arrière. Tant que ce
contrat n'est pas implémenté et qualifié, une pile contenant des services
scientifiques partagés ou de production ne doit pas être basculée en mode
développement comme correctif frontend.

### Utiliser une application d'un autre projet {#use-an-application-from-another-project}

Un consommateur peut épingler une application provenant d'une release producteur
compilée indépendamment. La release producteur doit déjà exister dans le magasin de
releases du contrôleur. Obtenez son identifiant et son `manifestSha256` exact avec
`omnitron --json release show <release-id>` ; Console affiche la même empreinte
sous **Releases → Compilé avec → SHA-256 du manifeste**. Enregistrez les deux
valeurs dans la configuration du consommateur :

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

Compilez le consommateur via la commande habituelle `omnitron release build`. Elle
vérifie les portes de contrôle du producteur, la taille et l'empreinte de
l'archive, le point d'entrée figé, la source du paquet et la cible d'exécution.
Une ancienne archive dépourvue de ces enregistrements ne peut pas être importée.
Un alias côté consommateur modifie le nom de l'application dans sa pile ; il ne
reconstruit pas l'archive et ne remplace pas le SDK du producteur. Le consommateur
embarque les octets exacts du manifeste producteur et son archive, ce qui le rend
autonome si la release producteur autonome est ultérieurement supprimée du magasin.
Les importations imbriquées préservent chaque référence producteur ainsi que ses
résultats de portes de contrôle indépendants.

Dans **Releases → Artefacts**, dépliez la source d'une application pour voir son
dépôt et son commit producteur, son commit SDK, sa cible et sa chaîne de
manifestes. La sortie texte et JSON de la CLI affiche la même provenance par
application. Les champs source de premier niveau du consommateur décrivent
toujours sa propre compilation. Il s'agit d'entrées de compilation enregistrées ;
les observations de lancement actuelles restent dans **État du déploiement**.

Les applications importées utilisent actuellement une installation de release
**locale** vérifiée. Préparez et sélectionnez la release consommateur comme décrit
ci-dessus. L'exécutable Node, l'ABI et la plateforme du producteur doivent
correspondre au propriétaire d'exécution local, et son propre adaptateur ainsi que
ses dépendances doivent rester à l'intérieur de l'archive. Son répertoire de travail
par défaut est le paquet installé. Un `cwd` explicite peut désigner des données
mutables externes, mais ne doit pas réintroduire de code d'exécution ou de
dépendances provenant d'un checkout de développement. Une entrée `releaseFrom` ne
peut pas non plus surcharger `bootstrap`, `script`, `releaseEntry`, `releaseRoot`
ni activer un observateur de fichiers.

La préparation vérifie le code sans exécuter l'amorçage du producteur. Les détails
de prérequis et de topologie restent inconnus tant que sa déclaration n'est pas
disponible via le cycle de vie normal de l'application ; une importation non
résolue est signalée explicitement. Lors du remplacement d'une release
sélectionnée, les vérifications de migration comparent le paquet producteur réel et
ses fichiers de migration existants. Une provenance précédente manquante ou des
migrations déjà appliquées ayant changé bloquent la mise à jour.

Le déploiement distant d'une application importée est refusé avant toute
modification de provisionnement ou d'enregistrement. Il nécessite des déclarations
de déploiement capturées par le producteur et un propriétaire distant compatible ;
une importation locale ne confère pas ces capacités. Des propriétaires locaux plus
anciens peuvent exécuter le paquet vérifié tout en ne renvoyant aucun reçu de
lancement. La release sélectionnée et les fichiers inspectés restent des preuves
utiles, mais aucun des deux n'est présenté comme une identité confirmée du
processus en cours.

### Monter un artefact de release dans un service Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Utilisez `infrastructure.artifactVolumes` lorsqu'un service tel qu'une passerelle
a besoin de fichiers livrés dans un artefact d'application. Par exemple, une
passerelle peut servir le répertoire `dist/public` d'une application épinglée
nommée `web` :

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

Déclarez `web` dans `apps`. Définissez `enabled: false` lorsque la passerelle sert
ses fichiers et que la pile ne doit démarrer aucun processus web. Le constructeur
de release inclut l'artefact référencé, vérifie la déclaration de montage et
enregistre tout programme de migration déclaré. La compilation de la première
release consommateur ne nécessite aucune pile en cours d'exécution ni aucune
installation consommateur existante.

Avant de démarrer la pile, préparez et sélectionnez la release consommateur.
Omnitron vérifie la charge utile installée et monte son répertoire en lecture seule
sur `target`. Le diagnostic de pile dans la CLI et Console nomme l'application, le
service et la cible toujours en attente de sélection. La topologie peut afficher le
service déclaré avant même que son artefact ne soit installé.

### Lire la provenance de l'application en cours d'exécution {#read-the-executing-applications-origin}

Une application empaquetée peut utiliser le point d'entrée public
`@omnitron-dev/omnitron/runtime` pour associer sa sortie durable aux octets admis
pour son lancement. L'amorçage normal d'Omnitron fournit `RUNTIME_CONTEXT` via
l'injection de dépendances de Titan avant l'initialisation des fournisseurs
immédiats. Cela n'ajoute aucune dépendance envers Omnitron dans Titan lui-même.

`InstalledRuntimeContext` possède deux états explicites :

| État | Signification | Comportement de l'application |
| --- | --- | --- |
| `verified` | Le point d'entrée compilé, la charge utile installée, la liaison SDK, l'exécutable Node et les options autorisées correspondent au reçu d'installation privé. | Enregistrez l'identité du producteur et du consommateur avec les nouvelles sorties. |
| `unavailable` | Le mode développement ou une installation héritée ne dispose d'aucun contrat de provenance compatible. | Signalez une provenance inconnue ou refusez toute opération qui l'exige. |

Des métadonnées malformées, une charge utile modifiée ou un environnement
d'exécution incompatible lèvent une erreur `RuntimeOriginVerificationError`. Ces
échecs ne deviennent jamais un contexte indisponible. Les processus enfants
d'amorçage vérifiés doivent charger les modules compilés depuis la même
installation contrôlée. Le développement sur l'arbre de travail conserve son
chemin de chargement habituel.

Le contexte vérifié contient `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256` et `observedAt`. Les artefacts importés
conservent la release, le manifeste, l'archive, le commit du projet et le commit
du SDK du producteur d'origine. Le consommateur enregistre séparément la release
sélectionnée et l'alias d'application. La préparation locale et la génération de
reçus distants utilisent le même mappage de provenance. Lorsqu'un propriétaire
compatible vérifie une liaison consommateur, la CLI et Console regroupent ses
applications sous cette release sélectionnée et conservent chaque producteur
d'origine dans les preuves détaillées. Des producteurs différents au sein d'une
même release consommateur ne sont donc pas confondus avec des déploiements
conflictuels. Une preuve consommateur manquante ou malformée ne devient jamais une
sélection confirmée ; les reçus de lancement hérités conservent leur signification
d'origine.
Les importations distantes restent soumises aux restrictions de déploiement
décrites ci-dessus.

`ownerAttestation` vaut explicitement `null` : la vérification de la charge utile
au démarrage ne constitue pas un reçu de lancement du propriétaire de processus ni
une vérification continue de la mémoire en cours d'exécution. Un propriétaire plus
ancien peut exécuter l'application alors que son identité de lancement reste non
signalée. Le SDK de l'application ne peut pas ajouter de capacités de propriétaire
non prises en charge.

Pour un script compilé autonome, appelez `verifyInstalledRuntime(new URL(import.meta.url))`
avant de commencer le traitement. Cela vérifie le point d'entrée réel du script ;
les variables d'environnement, le HEAD Git d'un checkout source et la version d'un
paquet ne peuvent pas s'y substituer. Les DTO côté navigateur peuvent utiliser
`ArtifactIdentity`, `assertArtifactIdentity` et `parseArtifactIdentity` depuis
`@omnitron-dev/omnitron/runtime/identity` sans importer d'API de système de
fichiers ou de processus. L'analyse syntaxique valide les six champs d'identité ;
elle n'admet pas un artefact et ne prouve pas qu'un appelant a fourni des
métadonnées véridiques.

Pour un collecteur de données, validez une session d'ingestion avec ce contexte
avant d'ouvrir un flux externe, et préservez l'identité de cette session tout au
long du traitement en aval. Ne réétiquetez pas des lignes historiques ni les
messages d'un autre producteur avec l'environnement d'exécution de l'agrégateur
actuel. Gardez explicitement visibles les preuves historiques absentes.

### Empaqueter une release spécifique au projet {#package-a-project-specific-release}

Utilisez le point d'entrée sans interface `@omnitron-dev/omnitron/release-archive`
lorsqu'un projet ajoute son propre manifeste signé ou des artefacts natifs.
Remplissez un répertoire intermédiaire vierge avec les fichiers approuvés, puis
générez les hachages avant d'ajouter votre manifeste.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejette les liens symboliques. Le rédacteur d'archive prend
également en charge les liens relatifs internes pour les graphes de dépendances,
trie les entrées, préserve les bits d'exécution et supprime les horodatages du
système de fichiers. La création exclusive protège une release existante lorsque
deux constructeurs terminent en même temps.

## Construire et inspecter {#build-and-inspect}

Enregistrez le projet et commitez son `pnpm-lock.yaml`. Le commit de projet
sélectionné détermine la manière dont le contrôleur obtient le framework.

- **Registre de paquets.** Déclarez `@omnitron-dev/omnitron` dans un importateur de
  l'espace de travail. Le contrôleur résout la configuration de registre du projet,
  vérifie les archives d'origine par rapport aux empreintes SHA-512 du fichier de
  verrouillage, contrôle leur commit source commun et vérifie les fichiers de
  paquets installés. Une copie locale voisine d'Omnitron est inutile. Les archives
  doivent contenir un `gitHead` complet ; les paquets plus anciens dépourvus de
  cette preuve ne peuvent pas établir leur commit du framework. Les identifiants de
  registre relèvent de la configuration du gestionnaire de paquets, et non du
  manifeste de release.
- **Archives du framework commitées.** Un espace de travail peut épingler des
  archives tar locales du framework dans Git. Fournissez le commit source exact
  avec `--omni-commit <sha>`. Le constructeur de release compile indépendamment ce
  commit à partir de la source sélectionnée, compare le contenu des paquets avec
  les archives, vérifie leurs empreintes SHA-512 dans le fichier de verrouillage et
  contrôle les fichiers de paquets installés. Aucun fournisseur d'hébergement ni
  nom de branche n'est obligatoire. Un manifeste rédigé par le projet consommateur
  ne peut pas établir à lui seul l'origine d'un paquet.
- **Copie locale liée.** Pour le développement du framework, faites pointer les
  liens de l'espace de travail vers une seule copie locale d'Omnitron. Le
  contrôleur construit les paquets liés à partir de son clone propre. Le mélange de
  paquets du framework liés et issus d'un registre fait échouer le build.

### Lire le résultat du build {#read-the-build-result}

Un manifeste conservé signifie que l'empaquetage est terminé ; cela ne signifie pas
que la release a réussi ses vérifications. La CLI et la Console interprètent les
mêmes résultats enregistrés pour les portes de validation et les artefacts.
`release build` retourne **0** uniquement lorsque chaque vérification enregistrée
a réussi et qu'aucun artefact n'a échoué, **1** en cas d'échec d'une vérification
ou d'un artefact, et **2** lorsque des vérifications sont absentes ou inachevées
(y compris avec `--skip-gates`, les expirations de délai et les vérifications
interrompues). Un échec prime sur les vérifications inachevées. Les signaux et les
exceptions de build antérieures conservent leurs codes de sortie non nuls habituels.

La Console marque un build infructueux comme étant en échec, affiche la raison
spécifique liée à la porte de validation ou à l'artefact, et conserve son
identifiant de release, son manifeste, ses journaux et ses résultats individuels
pour le diagnostic. Des vérifications de build réussies n'autorisent pas le
déploiement : l'admission de destination, de source, d'exécution, de rôle et de
cycle de vie s'exécute toujours lors de la sélection de la release.

### Choisir une source SDK {#choose-an-sdk-source}

L'emplacement du dépôt et la confiance sont deux préoccupations distinctes.
Omnitron utilise Git plutôt que l'API d'un fournisseur d'hébergement pour inspecter
l'historique des sources. GitHub, GitLab, les serveurs privés, les miroirs et les
dépôts locaux utilisent le même contrat. Le dépôt du paquet officiel est une
valeur par défaut fournie par ses métadonnées, et non une exigence de la plateforme.

Conservez les valeurs par défaut du projet aux côtés de ses portes de validation
de release existantes dans le fichier `package.json` de l'espace de travail :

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

`repository` sélectionne la source SDK effective. `ref` est facultatif : un chemin
complet `refs/heads/...` exige que le commit exact appartienne à cette branche ; un
chemin complet `refs/tags/...` exige qu'il corresponde à ce tag. L'omettre
n'implique pas `main`. La configuration est lue à partir du commit de projet
sélectionné. La sélection suit un ordre unique : une surcharge de build,
`omnitron.framework` commité, puis les métadonnées de dépôt du paquet du framework
verrouillé. Les paquets hérités sans métadonnées de dépôt utilisent le dépôt
déclaré du paquet constructeur. Le développement lié utilise sa copie locale liée,
sauf si une source explicite est sélectionnée. Une configuration explicite invalide
échoue au lieu de sélectionner silencieusement une autre source.

Une surcharge délibérée par build remplace cette sélection :

Via la Console ou RPC, la sélection d'un autre dépôt SDK ou la fourniture de toute
surcharge d'environnement non vide nécessite une session administrateur active et
une intention d'audit durable avant le démarrage du build. Les scripts sources et
les paramètres d'environnement pour Git, les gestionnaires de paquets ou les
interpréteurs peuvent exécuter du code en tant qu'utilisateur système du
contrôleur. L'audit enregistre les noms des variables d'environnement, jamais leurs
valeurs. Un objet d'environnement vide ne constitue pas une surcharge. Les
opérateurs peuvent toujours construire les projets enregistrés à l'aide des
paramètres sources commités et de l'environnement existant du contrôleur. La CLI
locale fonctionne avec les accès existants de l'utilisateur système appelant ; la
validation de l'environnement s'applique néanmoins.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Les intégrations et les formulaires de navigateur peuvent valider la même requête
avec la fonction pure `parseFrameworkSource` issue de
`@omnitron-dev/omnitron/release-source`. Elle renvoie le contrat `FrameworkSource`
et rejette les champs inconnus, les références ambiguës et les identifiants ; elle
ne récupère pas de code ni n'accorde l'autorisation de construire.

La boîte de dialogue de build de la Console expose les mêmes options sous
**SDK source**. Les builds ordinaires ne nécessitent aucun champ supplémentaire.
La CLI et la Console affichent le dépôt sélectionné, la référence et le commit
exact dans la progression du build. Les surcharges sont enregistrées avec la
requête de build, et le manifeste résultant conserve le dépôt résolu, le commit
exact ainsi que toute référence requise. La Console désactive les surcharges sans
accès administrateur actif ou lorsqu'un contrôleur plus ancien ne signale pas cette
prise en charge ; ces contrôleurs conservent leur comportement antérieur de
sélection de source. Les identifiants doivent rester dans l'agent SSH ou
l'assistant d'identification de Git ; les URL contenant des mots de passe ou des
jetons HTTP sont rejetées avant la journalisation de la requête.

Les téléchargements depuis le registre utilisent la configuration,
l'authentification et le client HTTP propres à pnpm. L'espace de travail propre
sélectionné fournit `pnpm-workspace.yaml` et `.npmrc` ; la configuration
utilisateur fournit les identifiants, y compris les commandes `tokenHelper`
réservées à l'utilisateur. Les registres par portée, les options TLS et de proxy
suivent la même priorité que l'installation figée. La vérification du
téléchargement n'exécute jamais les hooks de cycle de vie des paquets ni
`.pnpmfile`. Les octets compressés d'origine doivent correspondre au SHA-512 commité
avant que leur contenu puisse établir l'identité du paquet.

Exécutez le contrôleur dans un environnement ordinaire sans redirections de dépôt ou
d'objets Git telles que `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. La vérification des
sources refuse ces surcharges car elles peuvent modifier le dépôt inspecté.
L'exécuteur de release hérite des clés d'environnement ambiantes. Une requête
interne de registre qui nécessite la suppression d'une clé est refusée avant le
démarrage d'un worker ; un environnement partiel n'est pas traité comme un
environnement de processus isolé. Les assistants d'identification Git et la
configuration SSH restent disponibles.

### Construire à partir de sources locales {#build-from-local-sources}

La copie locale Git du projet enregistré fournit son commit sélectionné ; un
service d'hébergement de projet accessible n'est pas requis pour cloner ces
entrées locales. Utilisez explicitement un dépôt SDK local lorsque son commit n'est
disponible que sur la machine de build :

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Le constructeur crée toujours des clones propres, exécute l'installation figée et
les portes de validation déclarées, et vérifie le contenu des archives. Des
dépendances préparées ou un registre accessible sont requis ; choisir Git en local
ne rend pas disponibles les paquets manquants. Pour un build entièrement hors
ligne, préparez d'abord ces dépendances et toutes les fixtures des portes de
validation.

La publication des sources est une observation distincte effectuée au moment du
build. Un dépôt local peut constituer une entrée de build valide sans être publié à
distance. Une panne réseau ou une ascendance indisponible est **non vérifiée**
(**unverified**), et non la preuve qu'un commit n'est pas publié. Les branches de
suivi distant en cache ne suffisent pas à elles seules à établir la publication. La
politique `release.requireOnRemote` de la pile détermine si une publication distante
confirmée est requise pour le déploiement. Lorsqu'elle est omise ou vaut `false`,
la publication n'est pas un prérequis ; une release doit tout de même satisfaire
toutes les autres exigences. Une valeur explicite `true` reste appliquée, y compris
pour les producteurs importés. Les surcharges de source ne contournent ni les
portes de validation, ni les vérifications de somme de contrôle, ni cette
politique. Ces états n'indiquent jamais où une application s'exécute. L'utilisation
hors ligne exige également que les sources sélectionnées, les dépendances et les
portes de validation déclarées soient disponibles dans cet environnement.

Dans la Console, **Releases → Built with** et la commande CLI
`omnitron release show` identifient la source du framework et le nombre de paquets.
Utilisez `--json` avec la CLI pour inspecter les versions npm enregistrées et les
empreintes d'intégrité. Sur une pile distante, une release issue d'un registre
exige un propriétaire d'exécution vérifié et une cible Node compatible. Son SDK
d'application reste le graphe empaqueté exact identifié par le producteur ; il n'a
pas à partager le commit SDK du propriétaire. Une mise à niveau du backend seule
peut laisser un propriétaire plus ancien en charge des applications.

L'admission de release obtient des preuves natives via les mêmes identifiants SSH
enregistrés, la même vérification d'hôte et le même point de terminaison Netron
privé que l'installation. Elle n'infère pas la compatibilité à partir de la version
publique du démon et n'exige pas qu'une application utilise le SDK du contrôleur.
La sonde actuelle de propriétaire géré distant prend en charge les installations
systemd Linux ; l'installation locale vérifie son propriétaire résident et son
exécutable natif sur l'hôte local. Un changement de propriétaire ou d'autorisation
du contrôleur invalide la preuve. Un propriétaire indisponible, une cible
incomplète ou un démon couplé entraîne un refus avant toute migration ou tout
redémarrage d'application. Corrigez la condition signalée et répétez la
vérification de release ; modifier un horodatage de build n'établit pas la
compatibilité.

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

`--for <stack>` inclut le bundle statique pour l'environnement de passerelle de
cette pile. Le déploiement conserve les répertoires de build montés par les
passerelles en cours d'exécution et arrêtées, y compris les passerelles plus
anciennes qui montent un build directement. Un lien `current-<project>-<stack>`
manquant n'identifie pas un autre build : le montage d'origine reste protégé
contre le nettoyage de rétention. Les onglets de navigateur existants conservent
l'accès à leurs ressources hachées par contenu lorsqu'un nouveau build est publié.

`--keep-source` conserve les clones de build après un succès. `--skip-gates`
enregistre les portes de validation comme non exécutées ; cela ne produit pas une
release vérifiée adaptée à une pile qui exige ces portes de validation.

Pour exécuter les vérifications existantes de l'espace de travail en tant que
portes de validation de release, déclarez les noms de leurs scripts dans le
`package.json` de l'espace de travail. Par exemple, définissez
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
lorsque les deux scripts existent. Chacun s'exécute via `pnpm run` dans l'ordre
avec un délai maximal par porte (`1..1440` minutes entières ; les portes non
listées ont une valeur par défaut de `120` minutes et chaque `GateOutcome`
enregistre `timeoutMs`). Les noms de portes inconnus ou les délais hors plage font
échouer à la fois l'aperçu et le build, et le constructeur revérifie la politique
de portes épinglée dans Git ainsi que le corps des scripts avant chaque porte. Un
script échoué ou interrompu laisse chaque porte suivante marquée `not-run`.
Utilisez une seule définition de portes par espace de travail. Un projet qui
fournit à la fois cette liste (ou `gateTimeoutMinutes`) et `scripts/gates.mjs`
échoue à la validation.

Lisez les résultats des portes de validation et la liste des artefacts avant le
déploiement. Le manifeste décrit ce qui a été construit ; la piste d'audit du
démon décrit quelle release une pile a prise.

## Comprendre ce qui est construit et ce qui est en cours d'exécution {#understand-what-is-built-and-what-is-running}

Un projet possède plusieurs stacks. Une release est un build stocké qui peut être déployé sur plusieurs stacks ; le construire ou le télécharger ne démarre aucune application. Gardez ces observations distinctes :

| Élément de preuve | Ce qu'il établit |
| --- | --- |
| Manifeste de release | Commits sources, portes de build et artefacts empaquetés |
| Inventaire actuel du stack | État observé des processus, nombre d'applications et joignabilité des nœuds |
| Dernier déploiement enregistré | Le dernier enregistrement d'audit `stack.start` pour ce stack |
| Attestation | Ce que les sondes ont mesuré, sur quel stack et à quel moment |
| Instantané de publication Git | Le résultat de publication des sources enregistré au moment du build ; les nouveaux builds interrogent l'origine déclarée |

Dans Console, sélectionnez le projet et ouvrez **Releases**. **État du déploiement** liste ses stacks, le placement, le nombre d'applications en cours d'exécution par rapport aux applications configurées, ainsi que le dernier déploiement enregistré. La même vue apparaît dans les détails de la release et du stack. Les liens vers les stacks et les releases relient ces vues. La liste des artefacts comptabilise le stockage sur le contrôleur, selon le filtre du projet sélectionné. Il ne s'agit pas d'un décompte des déploiements actifs. **Charge élevée de l'hôte** signale que la charge moyenne sur cinq minutes d'un hôte de build dépassait son nombre de cœurs CPU à la fin des vérifications ; les résultats des portes de build restent distincts.

Par exemple, `dev: stopped, Apps 0/6` et `test: running, Apps 6/6` décrivent deux stacks configurés dont seul le stack distant est en cours d'exécution. Une release historique affichée à côté de `test` ne prouve pas que ces processus utilisent toujours ce build après des mises à jour ultérieures. Les propriétaires mis à jour remontent des reçus de lancement vérifiés : l'identifiant de release, le SHA-256 du manifeste d'origine, le SHA-256 de l'artefact, l'identifiant de lancement et l'heure de vérification accompagnent chaque observation de processus. Console affiche **Release de lancement vérifiée** uniquement lorsque chaque application observée en cours d'exécution dispose de preuves de lancement complètes et cohérentes. Les pairs manquants, les anciens propriétaires, les manifestes contradictoires et les releases mixtes restent explicites. Un reçu identifie l'artefact admis au lancement ; il n'inspecte pas en continu le code déjà chargé en mémoire. Ne déduisez jamais l'identité de lancement à partir du dernier enregistrement d'audit, d'un nom de répertoire ou d'un marqueur de cache de build. Un nœud injoignable ou une requête d'inventaire échouée reste à l'état inconnu, et non arrêté ou vide. Les reçus de lancement font confiance au nœud, à son propriétaire de processus et au système de fichiers local ; ils ne constituent pas des attestations distantes signées contre un hôte compromis ou un autre processus disposant des mêmes privilèges d'utilisateur système.

Le propriétaire signale également la `generation` actuelle de l'application, indépendamment du `launchId` de son reçu. Le lecteur partagé exige qu'ils correspondent lorsque le propriétaire fournit une génération. Cela couvre les threads workers, les pools de processus et les applications composées uniquement de workers qui n'ont pas de PID principal unique ; `pid: null` ne signifie pas qu'une telle application s'est arrêtée. Le remplacement d'un processus enfant invalide le reçu actuel. Pour les applications installées, le remplacement automatique répète la vérification d'origine de l'exécutable et de l'environnement de chargement avant le démarrage du nouveau processus. Une fois la composition stabilisée, le propriétaire vérifie à nouveau la release installée et confirme uniquement les enfants du superviseur et les workers de pool actifs exactement observés tout au long de cette vérification. Un fichier modifié, une admission échouée, un worker manquant ou un arrêt concurrent maintient explicitement la raison à **non signalé**. Le recyclage normal d'un worker peut donc retrouver un reçu vérifié sans redémarrer toute l'application. Un redimensionnement partiellement achevé peut confirmer les membres réels ; la disponibilité et le nombre de workers demandé restent des observations distinctes.

Une génération obsolète ou mal formée ne peut pas être rattrapée par un PID positif. Les anciens propriétaires sans génération conservent leur lecture basée sur le PID ; les applications sans PID principal restent à **non signalé** jusqu'à ce qu'un propriétaire mis à jour puisse observer leur lancement. Une mise à jour du backend seule ne peut pas inventer cette preuve manquante. Pour les stacks distribués, chaque réplica physique porte sa propre génération et son propre reçu ; une ligne agrégée ne se substitue jamais à un réplica indisponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Cette commande en lecture seule utilise le même modèle que Console. Un code de sortie `0` signifie que les observations disponibles suffisent à établir le rapport ; `2` indique des preuves incomplètes, y compris une release actuelle non signalée ou un historique/inventaire indisponible ; `1` indique un échec de la commande. La sortie JSON sépare `inventory`, `history` et `runningRelease` par stack. Les anciens formats JSON de `list` et `show` conservent `deployedOn` par compatibilité et en précisent la signification via `deploymentEvidence: "audit-history"`.

Lorsque les preuves de lancement sont manquantes ou qu'une installation a pu être modifiée, utilisez **Inspecter les fichiers installés** sur la ligne État du déploiement du stack, ou `--inspect-installed` dans la CLI. Il s'agit d'une opération explicite en lecture seule accessible aux observateurs ; elle ne s'exécute jamais lors de l'interrogation périodique d'état et ne redémarre jamais les applications. Le nœud lie sa lecture à des observations fraîches du propriétaire concernant le processus, l'heure de démarrage et le point d'entrée, puis calcule le hachage des archives conservées et du bootstrap actuel. Le contrôleur fait correspondre le SHA-256 de l'archive **et sa taille en octets** avec chaque manifeste de projet correspondant.

Le résultat distingue une release de base conservée des modifications installées. Un bootstrap modifié ou un build de framework signalé différent est marqué comme **modifié**. Les artefacts réutilisés peuvent correspondre à plusieurs releases : tous les candidats restent visibles comme ambigus. Un bootstrap concordant ne constitue qu'une vérification partielle de l'installation ; les autres fichiers et la mémoire chargée ne sont pas prouvés. Les observations sur disque ne créent jamais de reçus de lancement. Les archives manquantes, les backends de nœud non pris en charge, les horodatages de build indisponibles, les erreurs de catalogue et les changements survenus pendant l'inspection restent explicites, plutôt que de produire une fausse correspondance. La sortie JSON ajoute une collection `installed` distincte sans modifier `runningRelease` ; les modifications, ambiguïtés ou inspections incomplètes se terminent également avec le code de sortie `2`.

L'inspection est bornée : une analyse par nœud, au plus 32 descripteurs d'application, huit archives par installation, 512 Mio par archive et 2 Gio de données d'archive par nœud. Les sous-processus d'archive ont un délai limite de dix secondes et une sortie bornée ; le travail disque du nœud dispose d'un délai limite de 45 secondes. Un stack inspecte au plus 16 nœuds avec quatre requêtes simultanées et signale tout nœud exclu par le budget temps. Les installations plus volumineuses ou les sources manquantes nécessitent une enquête d'intégrité distincte. Aucun chemin de fichier, variable d'environnement ni contenu d'archive n'est accepté de la part de l'observateur.

L'étiquette neutre **Historique : test** désigne un déploiement enregistré. **Git : publication enregistrée** signifie que le manifeste a enregistré un résultat positif de publication des sources. **Git : source non publiée** signifie qu'il a enregistré un résultat négatif, y compris pour une source explicitement locale. **Git : non vérifié** signifie que le compilateur n'a pas pu établir la publication. Ces étiquettes décrivent des preuves relatives aux sources, et non l'exécution sur localhost, l'état d'envoi vers le dépôt d'artefacts ou la disponibilité actuelle d'un serveur Git.

Les nouveaux builds interrogent les branches et tags actuels de l'origine déclarée. Les références distantes en cache ne suffisent pas à elles seules à établir la publication. Les manifestes plus anciens conservent l'observation de suivi distant plus faible effectuée par leur compilateur ; la mise à niveau de Console ne renforce ni ne réécrit ces reçus. Reconstruisez pour obtenir la nouvelle observation. La politique de stack existante `requireOnRemote` continue d'évaluer le résultat enregistré afin qu'une mise à niveau n'invalide pas silencieusement les releases épinglées ou les retours arrière.

Les configurations importées conservent leur espace de noms d'exécution. L'état du déploiement associe cet espace de noms au couple projet/stack canonique et sélectionne l'enregistrement le plus récent. Les enregistrements contradictoires ou les horodatages invalides restent une incertitude explicite ; aucun enregistrement supplémentaire du projet n'est nécessaire.

Le point d'entrée compatible navigateur `@omnitron-dev/omnitron/release-reading` exporte `readReleaseDeploymentState`, `stackDeploymentHistory` et `readSourcePublication` pour d'autres clients. Il compose les API de stack et d'audit existantes sans rien provisionner, démarrer, arrêter ni déployer.

## Identité des dépendances {#dependency-identity}

Pour le développement local du SDK, exécutez `omnitron sdk init` afin d'installer ou de mettre à niveau le hook pnpm géré. Les surcharges relatives `file:` et `link:` sont résolues depuis l'espace de travail consommateur dans le profil de développement, y compris pour les dépendances transitives. Utilisez `omnitron sdk registry` pour les paquets publiés ou `omnitron sdk vendored` pour les archives validées dans le dépôt.

Le bundle local transporte les paquets de l'espace de travail et les surcharges locales d'archives `file:`. Il demande à pnpm les surcharges effectives, valide le nom de paquet de chaque archive et enregistre sa version ainsi que son SHA-256 dans `BUNDLE.json`. La destination installe ces mêmes octets. Une archive manquante ou située en dehors de son espace de travail source fait échouer le build au lieu de sélectionner silencieusement le paquet publié. La copie est de nouveau vérifiée avant la finalisation du bundle ; la modification d'une archive pendant l'empaquetage fait échouer le build. Le contenu des archives, la configuration de résolution et les fichiers lockfile participent également au cache de build de l'application, y compris pour les remplacements à version identique.

Les dépendances directes et les dépendances optionnelles utilisent la même surcharge que les consommateurs transitifs. Les surcharges de version du registre sont également conservées. Les binaires spécifiques à la plateforme sont installés sur la destination ; une arborescence `node_modules` macOS n'est jamais copiée vers Linux. Après avoir publié une dépendance sur npm, mettez à jour sa version et son fichier lockfile, supprimez sa surcharge d'archive locale et vérifiez une installation propre avant le déploiement.

### Vérifier une dépendance depuis le registre {#promoting-a-dependency-from-npm}

Pour une release coordonnée de Xec ou Kysera, comparez chaque version exacte avec le SHA-512 enregistré par l'éditeur. Un téléversement accepté, un tag de distribution et une archive tarball téléchargeable peuvent devenir visibles à des moments différents. Téléchargez par nom de paquet et version exacte depuis un cache vierge afin de solliciter le même index qu'une installation. Si cette lecture renvoie `ETARGET` après que npm a accepté le téléversement, conservez le reçu d'origine et réessayez la lecture pendant que l'index du registre se met à jour.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Comparez le SHA-512 des octets téléchargés avec à la fois l'intégrité du registre et le reçu de préparation (Omnitron 0.4.47 épingle Xec `0.13.11` et Kysera `0.10.8`). Une fois que l'ensemble du lot correspond, mettez à jour les manifestes et le fichier lockfile conjointement. Limitez toute exception d'âge minimal de release à une version exacte et vérifiée du paquet. Exécutez deux builds depuis des clones propres distincts avec le même exécutable Node, la même version de pnpm et la même cible. Comparez le runtime, les archives applicatives et les ressources statiques, puis testez l'admission des archives résultantes sur le runtime cible. Les enregistrements de releases actives continuent de faire référence à leurs condensats d'origine.

### Suivre un transfert distant {#following-a-remote-transfer}

Ouvrez **Déploiements** dans l'espace de travail du projet ou exécutez `omnitron --json stack progress <project> [stack]`. Chaque démarrage de stack distant attribue un identifiant d'opération unique au provisionnement et à la livraison sur ses nœuds. Développez **Détails du transfert** pour copier cet identifiant, l'horodatage ou la release sélectionnée. Deux stacks partageant un hôte et un nom d'application disposent d'observations distinctes. Le dernier rapport pour chaque stack, nœud et application est conservé dans la mémoire du contrôleur. Un contrôleur plus ancien peut fournir des rapports sans identité d'espace de travail. Console place ceux-ci derrière un contrôle explicite. Utilisez **Audit** pour les démarrages enregistrés et **Releases** pour vérifier quel artefact un processus a chargé.

## Valider les checkouts sources liés {#validate-linked-source-checkouts}

Les applications en développement peuvent partager un checkout Omnitron voisin. Le compilateur de releases reproduit cette disposition relative avec des clones propres de commits épinglés. L'outillage applicatif peut utiliser la même validation via le point d'entrée réservé à Node `@omnitron-dev/omnitron/source-layout` :

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Le planificateur rejette les racines sources externes multiples, les cibles hors espace de travail et les dispositions qui sortent du répertoire de build isolé. L'outillage doit également vérifier que les liens installés et les manifestes de paquets existent. Les dépendances publiées ne nécessitent aucune disposition de checkout voisin. Ne remplacez pas cette validation par un nombre autorisé de liens : l'ajout d'un module de framework ne modifie pas la reproductibilité d'une disposition.

Lors de la vérification d'un lockfile prédécesseur patché durant une première transition vers un registre scopé, `@omnitron-dev/omnitron/source-layout` exporte également `previousPrismLayout(lockfile, selector, digest)` (exigeant un sélecteur exact `'@omnitron-dev/prism@<semver>'` et un condensat SHA-256 de 64 caractères hexadécimaux correspondant à `patchedDependencies` du lockfile et au `patch_hash` de chaque instantané Prism). `readReleaseGraph` et `readFrameworkLayout` continuent de rejeter tous les patchs locaux `@omnitron-dev/*` sur les releases candidates.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Vérifier le système déployé {#verify-the-deployed-system}

Une attestation enregistre ce que les sondes ont mesuré au sujet d'une release sur une stack nommée.
Le succès d'un build ne prouve pas à lui seul que l'application déployée fonctionne.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` déploie temporairement les propres sondes de la release sur le nœud de la stack et les exécute
sous son bail de déploiement. Le projet fournit son implémentation de sonde.
Le daemon enregistre les résultats ainsi que la provenance des sources de la sonde.

Pour soumettre plutôt un résultat déjà collecté :

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Utilisez un seul mode d'entrée : `--on-node` ou `--from`. Le daemon vérifie la fraîcheur
de l'attestation par rapport à l'historique des déploiements. Un échec de sonde enregistré reste un
échec ; le stockage du résultat ne le transforme pas en contrôle réussi.

## Déplacer une release entre des machines {#move-a-release-between-machines}

Configurez `releaseStore` dans la configuration du daemon et conservez ses identifiants
dans le coffre-fort. Les commandes de transfert utilisent le magasin d'artefacts :

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Une récupération (`pull`) vérifie la release reçue avant de la rendre disponible localement.
`--root <dir>` modifie la racine locale des releases. `push --repair` réécrit les objets
lorsqu'un magasin a été détecté comme endommagé ; il s'agit d'une opération de réparation explicite.

### S3 privé sur un nœud de build {#private-s3-on-a-build-node}

Un même bucket S3 peut desservir des builders sur différentes machines. Utilisez son point de terminaison HTTPS lorsque les builders peuvent l'atteindre directement. Pour un service MinIO lié à l'interface de boucle locale (loopback), configurez le builder sur l'hôte de stockage avec son point de terminaison local. Sur les autres builders, ajoutez une route SSH vers le même bucket dans la configuration du daemon. Omnitron utilise Xec pour ouvrir un socket de redirection privé pour chaque transfert. La CLI, les tâches de build et la Console utilisent la même configuration.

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

Le compte de service SSH n'a besoin que de la redirection locale vers l'adresse de boucle locale numérique et le port déclarés. Restreignez sa clé à cette destination. Gardez les sessions shell, le transfert d'agent, les PTY et la redirection distante désactivés. Une clé privée chiffrée peut désigner une entrée du coffre-fort dans `ssh.passphrase`. Avant d'activer la route, vérifiez l'empreinte du serveur SSH via l'enregistrement du nœud ou un autre canal de confiance. La clé S3 contrôle l'accès de manière indépendante. Limitez un rédacteur aux objets de son projet et n'accordez aux lecteurs que l'accès nécessaire pour récupérer des releases vérifiées.

Exécutez `omnitron release preflight` ou ouvrez **Releases → Build a release** pour voir la destination configurée. Cette inspection lit la configuration. Confirmez la livraison effective en publiant une release vérifiée, en la récupérant sur un autre hôte et en comparant le SHA-256 de l'index. Une route SSH fermée interrompt le transfert. Répéter l'opération vérifie l'index S3. Les points de terminaison de boucle locale sur différentes machines s'adressent à des services distincts, sauf si la route est configurée. Mettez à niveau tous les clients participants avant d'introduire la configuration SSH optionnelle ou d'écrire des index au format 2 dans un bucket partagé.

Pour un magasin partagé, délivrez des identifiants en écriture indépendants pour le préfixe de chaque projet et des identifiants en lecture seule à ses consommateurs. Accordez aux rédacteurs des droits PUT conditionnels et GET sur les objets de leur projet. Conservez l'identité administrative sur l'hôte de stockage. Validez l'accès avec une release synthétique avant d'attribuer un profil de travail. Un lecteur doit échouer à écrire, un builder doit échouer à écrire dans le préfixe d'un autre projet, et un GET anonyme d'un index connu doit échouer. Comparez le condensat réel de l'index et les octets de l'archive après un pull sur chaque hôte participant ainsi qu'après un transfert interrompu.

Un compte OpenSSH dédié uniquement à la redirection peut utiliser `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` et `MaxSessions 0`. Désactivez la redirection de sockets Unix et la redirection inverse, le transfert d'agent, X11 et l'allocation de PTY pour ce compte. Émettez une clé distincte par nœud et rendez les clés publiques autorisées lisibles par le compte. Confirmez la politique effective via `sshd -T -C` et testez une destination autorisée ainsi qu'une destination refusée. Conservez les identifiants SSH et les identifiants S3 dans les coffres-forts de leurs nœuds respectifs.

Vérifiez le support de sécurité du serveur S3 ainsi que sa compatibilité avec les écritures conditionnelles. L'image archivée MinIO Community de septembre 2025 accepte les écritures à signature forgée sans remorque (`unsigned-trailer`) dans les conditions documentées dans l'avis du fournisseur. Un bucket isolé et un réseau privé ne vérifient pas la signature d'une requête. [Avis de sécurité MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conserver les artefacts récupérables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sans `--yes`, `prune` indique ce qu'il supprimerait. Via RPC (`OmnitronRelease.prune`)
et dans la Console **Releases → Prune**, la suppression exige le condensat hexadécimal `review`
de 64 caractères renvoyé par l'aperçu (l'ancien paramètre `apply: true` est rejeté) et prend en charge
le ciblage par projet. L'élagage appliqué protège les releases nommées par les derniers
enregistrements de déploiement et les sélections de stack actives (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, et les preuves de worker
ou de consommateur). Si cet historique est indisponible
ou si une release enregistrée n'a pas d'identité, l'élagage appliqué normal refuse l'opération. Cette
protection n'atteste pas l'identité du processus en cours ; conservez explicitement les artefacts
de récupération et enquêtez sur les déploiements hors bande avant toute suppression.

Conserver un artefact n'est qu'une partie de la récupération. Une application précédente
doit toujours être compatible avec le schéma actuel. Consultez
[Préparation à la production](../deployment/production-readiness.md).

## Intégration des outils de projet {#project-tool-integration}

Les sondes et outils de compte spécifiques à l'application appartiennent au dépôt
de l'application. Omnitron fournit le transport des nœuds, la coordination des déploiements et
les adresses des conteneurs.

L'environnement des conteneurs utilise `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` et `<PROJECT>_GATEWAY_CONTAINER`. L'espace de noms
provient du nom du projet enregistré, mis en majuscules avec la ponctuation remplacée
par des underscores. Les valeurs utilisent le préfixe réel des conteneurs de la stack. Un projet
nommé `sample` reçoit donc `SAMPLE_PG_CONTAINER`, même si ses
conteneurs utilisent un préfixe personnalisé.

Ce contrat permet à une application privée de rester un banc de test d'intégration
sans intégrer son identité dans le framework.

Les outils TypeScript côté opérateur peuvent importer `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` et
`StackInfrastructureManager` depuis `@omnitron-dev/omnitron/operations`.
Il s'agit d'un point d'entrée serveur/CLI : gardez-le hors des bundles navigateur et laissez le
daemon conserver les identifiants de transport dans son coffre-fort. Les pipelines habituels de la CLI et de la Console
restent l'interface de référence pour exécuter et suivre les déploiements.

### Vérifier un reçu de déploiement {#deployment-target}

Un Pipeline peut se terminer avec succès après avoir préparé un build. Pour savoir s'il
a également activé l'application prévue, vérifiez séparément la cible enregistrée et le
reçu d'exécution. Les utilitaires de
`@omnitron-dev/omnitron/deployment-target` répondent à trois questions.

| Question | Vérification |
| --- | --- |
| S'agit-il de la route prévue ? | `registeredDeploymentTarget` lit `OMNITRON_DEPLOYMENT_TARGET` depuis une unique étape Xec inconditionnelle sans nouvelles tentatives ni dépendances. La cible lie le projet, la stack, l'ID du nœud, le commit opérateur, la révision et le condensat de l'artefact. Le nœud doit correspondre à l'étape. |
| Était-ce la demande examinée ? | `matchesDeploymentRequest` compare les ID d'exécution et de Pipeline, la révision de définition attendue, la cible et un éventuel condensat d'examen (`review`). Une exécution paramétrée ne peut pas être qualifiée. |
| A-t-elle signalé l'activation ? | `deploymentConfirmed` exige le succès de l'exécution et de l'unique étape Xec, un code de sortie zéro et une ligne JSON finale contenant uniquement `status: "confirmed"` et le `deployment` correspondant. |

Utilisez `checkedDeploymentCatalog` sur les deux premiers résultats de la découverte ciblée.
Il rejette les lignes sans rapport provenant de contrôleurs plus anciens qui ignorent la portée.
Une route enregistrée ne confère aucune autorité. Pour connaître l'état actuel des processus, reportez-vous à
[la release en cours d'exécution](#understand-what-is-built-and-what-is-running).

## Référence des commandes {#command-reference}

| Commande | Objectif |
| --- | --- |
| `omnitron release build <project>` | Construire les commits épinglés du projet et du runtime |
| `omnitron release list` | Lister les artefacts du contrôleur et l'historique des déploiements enregistrés |
| `omnitron release status <project>` | Observer le placement des stacks, l'état des processus et l'historique distinct des déploiements |
| `omnitron release show <id>` | Inspecter les commits, les contrôles et les artefacts |
| `omnitron release attest <id>` | Enregistrer les résultats des sondes pour une stack |
| `omnitron release push <id>` | Téléverser vers le magasin d'artefacts configuré |
| `omnitron release pull <id>` | Récupérer et vérifier une release stockée |
| `omnitron release prune` | Prévisualiser ou appliquer la rétention |

Utilisez `--help` sur une commande pour obtenir la liste complète de ses options.

## Préparer sans endommager la release en cours d'exécution {#prepare-without-damaging-the-running-release}

L'installation distante d'une application utilise un répertoire distinct identifié par la version
du paquet et le condensat de l'artefact. Réinstaller une version de paquet n'efface pas le
répertoire en cours d'exécution. Un échec de transfert, de validation d'archive ou de vérification de cible
laisse les fichiers d'application existants en place. Les releases vérifiées n'installent jamais
de paquets à l'arrivée. Le chemin explicite du bundle de développement hérité dispose de vérifications
d'installation et de moteur distinctes ; ce n'est pas une solution de repli pour une release vérifiée rejetée.

Le reçu d'installation enregistre le SDK et la charge utile inchangés de l'application,
les identités du producteur et du consommateur, la cible d'exécution exacte et la liaison
physique au propriétaire. Réutiliser le reçu d'un autre propriétaire est refusé même lorsque les octets
de son SDK correspondent. La préparation n'évalue pas de module d'application. Une entrée installée
doit réussir la vérification de son reçu avant toute introspection d'amorçage ou exécution de script ;
un reçu manquant ou modifié ne peut pas la transformer silencieusement en application de développement.

Pour chaque nœud, tous les artefacts sélectionnés doivent s'installer et migrer avec succès avant de publier de nouvelles définitions de démarrage. Si une préparation échoue, aucun candidat sur ce nœud n'est activé. Les migrations réussies antérieures ont peut-être déjà été validées (`committed`) : il ne s'agit pas d'une transaction couvrant plusieurs bases de données d'application. Utilisez des modifications de schéma rétrocompatibles et des sauvegardes de base de données vérifiées.

La publication préserve les définitions des applications en dehors du déploiement sélectionné, met à jour les chemins de release du contrat explicite de mise à niveau de l'hôte tout en conservant ses hooks, et écrit les fichiers de démarrage privés par remplacement atomique de fichiers. Un instantané privé d'enregistrement sur le nœud permet de restaurer la configuration précédente après un échec de publication ou d'enregistrement. Une publication multifichier peut être interrompue ; le contrôle préalable (`preflight`) de mise à niveau de l'hôte refuse toute configuration incohérente. La restauration de la configuration ne prouve pas à elle seule que les processus en cours d'exécution ont été ramenés en arrière ; inspectez la santé de l'application et le résultat du déploiement.

### Construire en avance sur le checkout en cours d'exécution {#published-source}

Supposons qu'un checkout enregistré propre doive rester à la révision A tandis que sa
branche publiée est prête pour la révision B. Pour une opération `xec update stack-auto`,
placez un objet `publishedSource` sous `builder` dans une politique privée
distincte. Il accepte exactement trois champs.

| Champ | Preuve requise |
| --- | --- |
| `localCommit` | SHA complet de A. La branche extraite (`checked-out`), sa référence de branche locale et HEAD doivent concorder. |
| `commit` | SHA complet de B, un commit différent descendant de A. La référence locale de suivi distant (`remote-tracking ref`) et la branche annoncée par le dépôt distant doivent toutes deux pointer vers B. |
| `remoteSha256` | SHA-256 en minuscules de l'URL de récupération (`fetch`) approuvée, sans saut de ligne final. Le dépôt distant doit avoir une seule URL de récupération et une seule URL d'envoi (`push`) identique. |

L'émetteur construit un instantané propre à partir de la référence de suivi vérifiée, laissant
le checkout enregistré et ses dépendances en place. Un changement de l'une ou l'autre
révision ou du dépôt distant avant l'envoi bloque la mise à jour. Conservez la même
politique pour l'examen, la préparation, l'activation et la réconciliation après une réponse
perdue. Un changement ultérieur de branche ne peut pas vous indiquer si une opération envoyée
s'est exécutée. Inspectez son reçu avant de prendre une autre décision.

Ce mode exclut `--watch`. Omettez `publishedSource` pour suivre la branche
locale. Pour un transfert de backend (`backend handoff`), vérifiez séparément tout
[reçu de montage historique](./backend-handoff.md#historical-mounts).

### Tests sélectifs, builds sur émetteur et bundles hors ligne {#selective-tests-and-issuer-builds}

- **Prévisualisation et exécution sélective des tests :** prévisualisez quelles
  barrières de test un build exécuterait à une révision épinglée avant de le
  démarrer :
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passer le `--test-scope <digest>` renvoyé lie le build à cette sélection
  exacte ; notez que les clones superficiels sans l'historique `--test-base`
  ne peuvent pas prouver un ensemble affecté). Les projets implémentant des
  barrières sélectives exposent `scripts/gates.mjs --only=...`. Les stacks
  important des artefacts producteurs peuvent également imposer
  `release.requiredProducerGates` dans `StackReleaseRequirements`.
- **Builds sur émetteur et bundles de registre hors ligne :** déléguez la
  construction de la release à un nœud émetteur enrôlé avec
  `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (ou inspectez le plan de build avec
  `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Pour les builds sur émetteur Linux x64 sans accès au registre en ligne,
  fournissez un miroir hors ligne vérifié via
  `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Vérification hors ligne de sous-arborescence web et de `sourceStamp` natif :**
  `inspectReleaseArtifact` vérifie à la fois
  `subtree: { directory, manifestSha256, artifactSha256 }`
  pour les builds web statiques et
  `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) pour les artefacts natifs.
- **Adoption du SDK vendored et préparation du retour arrière :** intégrez en
  local une révision Omnitron propre avec
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  et adoptez-la via
  `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Avant de basculer une stack consommatrice vers une nouvelle release SDK du
  registre, préparez son instantané de retour arrière avec
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  puis inspectez le jeton préparé résultant avec
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` et `--check` sont mutuellement exclusifs, et `--previous`
  nécessite `--registry-artifacts`).

### Pools de ressources statiques immuables {#immutable-static-asset-pools}

Pour éviter les erreurs `ChunkLoadError` lorsque des utilisateurs gardent des
onglets ouverts entre plusieurs déploiements frontend, conservez les ressources
hachées précédentes dans le pool de ressources immuables de l'hôte sous
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` :

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Chaque requête déclare le propriétaire `(project, stack, app)` ainsi qu'un
manifeste SHA-256 couvrant l'intégralité du répertoire. La publication refuse
les collisions d'URL avec des octets différents, enregistre un manifeste en
attente durable pour la reprise après incident et sert de véritables réponses
`404` avec `Cache-Control: no-store` pour les ressources absentes (jamais de
repli HTML SPA). Les scripts de déploiement côté serveur peuvent utiliser
`RemoteDeployer.carryPreviousBuildForward` (à portée limitée au propriétaire),
`immutableAssetsRoot(owner)`, `publishLocalAssets` et `verifyLocalAssets`
(`LocalAssetProof`) depuis `@omnitron-dev/omnitron/operations`.

### Préparer une passerelle pendant que l'ancien site sert le trafic {#prepare-gateway}

Pour une passerelle directe, demandez la mise en attente lors de la
**première** livraison de fichiers. Depuis un checkout de contrôleur compilé
disposant d'une politique d'application examinée, arrêtez-vous à l'étape de
préparation pour inspecter le résultat avant de basculer.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La préparation vérifie l'arborescence candidate pendant que le site d'origine
reste en ligne. Une préparation existante conserve ses entrées d'origine. Lors
de l'activation, la transition `preserve` vérifie l'infrastructure en cours
d'exécution ainsi que les arborescences source et cible examinées. Un retour
vérifie également la génération sélectionnée.

Si la release modifie un module OpenResty existant, les deux pairs doivent
prendre en charge `--stage-gateway-lua`. Incluez-le aux côtés de
`--stage-direct-gateway` lors de la première préparation. Un seul fichier
régulier `lua/<name>.lua` avec le mode `0644` peut changer dans l'arborescence
montée. Le répertoire doit rester monté en lecture seule dans le même conteneur
de passerelle.

Pendant l'arrêt conservé, le destinataire vérifie les octets montés, teste la
configuration et autorise un rechargement après validation. Il doit observer
des workers de remplacement stables sous le même processus maître. L'isolation
de maintenance de la passerelle utilise une opération compare-and-set Lua Redis
sur les clés de déploiement et d'avis, et les mises à niveau d'hôte comme les
déploiements d'applications vérifient `/` et `/api/main/health` (en exigeant du
JSON `status: "online"` et en rejetant tout repli HTML SPA) sous une même
génération de passerelle et un même jeton de sonde. La distribution des
déploiements d'applications utilise `OmnitronProject.dispatchReviewedRelease`
(liant des compteurs de tentatives de contrôleur à usage unique afin qu'une
distribution interrompue puisse reprendre une fois en toute sécurité, exigeant
3 observations saines récentes espacées d'au moins 5 secondes et vérifiant
`builder.sdk` ainsi que les descripteurs du pool de workers) ; les déploiements
Linux sans surveillance peuvent également être pilotés via
`pnpm exec xec update deploy <policy>`. Si une réponse manque ou si les workers
dérivent, conservez les deux builds, l'enregistrement d'arrêt et le journal du
destinataire. Réconciliez l'opération avant toute autre action. Ne répétez pas
le rechargement.

Si un téléversement vers une passerelle directe est refusé avant publication,
la CLI destinataire se termine avec `GATEWAY_UPLOAD_REFUSED` et préserve le
journal du destinataire sans modifier le sélecteur actif ni les applications en
cours d'exécution. Le contrôleur et la CLI destinataire peuvent tous deux
examiner une unique nouvelle tentative limitée aux fichiers statiques :

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omettez `--stage-direct-gateway` et `--stage-gateway-lua` lors de l'examen et
de la nouvelle tentative ; Xec récupère les entrées de mise en attente
d'origine depuis le journal de préparation. L'examen vérifie la requête
d'origine, les deux arborescences d'application installées sur le destinataire,
le sélecteur actif et la preuve du refus (le protocole 1 vérifie l'unique
téléversement rejeté intact correspondant à la taille de l'archive et au
SHA-256 ; le protocole 2 vérifie le sceau de refus typé). La nouvelle tentative
ne met en attente que l'arborescence statique sans réinstaller les applications,
basculer le sélecteur ni recharger la passerelle.

Pour une stack locale sur arborescence de travail avec des conteneurs
préservés, consultez [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)
afin d'examiner et d'attester une modification locale de `lua/*.lua` par
rapport aux commits Git et aux fichiers montés en direct. Après un démarrage à
froid sur une stack locale désactivée sans moniteur d'infrastructure actif,
examinez d'abord les conteneurs conservés avec
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (ce qui
marque `coldGateway: true` et exige un `--review <digest>` explicite pour
enregistrer `retainedGatewaySha256`), puis exécutez
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
La confirmation de la passerelle à froid maintient les applications arrêtées
(`savedStart: null`, `launch: "separate-review-required"`) et n'autorise ni un
lancement, ni une mise à jour du SDK, ni une sauvegarde, ni une migration de
base de données.

`omnitron fleet publish-assets` conserve séparément les ressources publiques
immuables. Choisissez un identifiant de nœud ou `--local` et fournissez
`--request` avec le propriétaire et les inventaires sources épinglés. Le reçu
indique les fichiers ajoutés et réutilisés. Cela permet de garder les anciens
fragments hachés accessibles aux navigateurs lors d'un basculement.

Le protocole de déploiement utilise des commandes destinataires cachées
exécutées sous le compte de service enrôlé, avec des descripteurs d'archive
privés `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 Mio) et des
vérifications d'identité de descripteur avant publication :
`omnitron fleet verify-published` vérifie les deux arborescences d'application
installées et la preuve du propriétaire, `omnitron fleet probe-static` contrôle
le compte de service et le répertoire de verrouillage privé,
`omnitron fleet receive-static` diffuse et valide l'archive sur l'entrée
standard, `omnitron fleet review-static` inspecte en lecture seule les preuves
de refus, `omnitron fleet select-static` vérifie ou bascule le sélecteur
direct, et `omnitron fleet gateway-operation` prend en charge une publication
approuvée. Exécutez le workflow de déploiement examiné plutôt que d'appeler
ces workers manuellement. Consultez le
[guide de mise à niveau de l'hôte](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md).

Pour les migrations PostgreSQL additives qui nécessitent de mettre en attente
une release de retour compatible du même SDK (`xec recovery-handlers`), de
vérifier les programmes de migration historiques du registre
(`reviewRegistryCliRelease`) et de coordonner un propriétaire de données
PostgreSQL enrôlé (`xec migrate-release`), consultez
[Migrations PostgreSQL additives examinées](./migrations.md#reviewed-additive-postgres-migrations).

### Vérifier le prochain démarrage du démon {#verify-daemon-startup}

Avant une mise à niveau contrôlée du démon, Omnitron compare l'inventaire en service avec la configuration qu'un nouveau démon chargerait depuis le disque. Des applications manquantes ou des chemins de release obsolètes font échouer la vérification préalable avant l'arrêt du démon. L'exécutable Node réel d'un démon forké est capturé et réutilisé pour le redémarrage contrôlé, sans modifier le lien Node global de l'hôte. Les mises à niveau Systemd préservent la liaison d'exécution capturée de l'unité. Les contrôles de santé propres à chaque application doivent réussir après la restauration.

Les nouveaux nœuds sans environnement d'exécution utilisent Node 22.23.4 par défaut. Les environnements d'exécution existants ne sont pas remplacés globalement par un déploiement. Vérifiez la compatibilité du moteur de l'application et utilisez une configuration d'exécution ou de superviseur explicitement ciblée lors de la mise à niveau d'un hôte qui exécute d'autres logiciels.
