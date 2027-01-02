---
id: "fr/omnitron/releases"
slug: "/fr/docs/omnitron/releases"
title: "Releases et vérification"
description: "Compilez à partir de commits épinglés du projet et du runtime, vérifiez les artefacts, attestez sur une pile et conservez un chemin de récupération."
locale: "fr"
canonicalId: "omnitron/releases"
canonicalSha256: "4c7f32cea79de756"
---

# Releases et vérification {#releases-and-verification}

`omnitron release` sépare la compilation d'un artefact de son déploiement. Une release
enregistre le **commit du projet** et le **commit Omnitron** utilisés pour compiler ses
applications. La compilation s'exécute dans des clones propres et stocke ses contrôles,
ses artefacts et son manifeste.

## Développement SDK local et déploiements via registre {#local-sdk-development-and-registry-deployments}

[Configurez le registre](../getting-started/package-registry.md#project) pour votre espace de travail. Donnez un lecteur distinct à l'exécuteur de compilation. Vérifiez que les versions épinglées sont disponibles avant de créer une release.

Validez les versions exactes de la plateforme dans votre catalogue pnpm ainsi que le
fichier de verrouillage du registre qui en résulte. Avec un dépôt local du framework,
`omnitron sdk init` prépare un petit hook pnpm pour le dépôt consommateur. Validez ce
hook et son fichier de verrouillage mis à jour. Arrêtez les applications de l'arbre de
travail avant de changer leurs dépendances installées. Depuis l'espace de travail
consommateur :

```sh
omnitron sdk dev /work/framework --stack dev
```

La commande compile les paquets sélectionnés et vérifie leur résolution physique à
travers les importateurs de l'espace de travail. Un profil privé sous
`.omnitron/dev-sdk` fournit les substitutions locales et le verrou pnpm aux
installations normales, aux commandes de test et aux IDE. Laissez la commande en cours
d'exécution pendant que vous modifiez la plateforme. Elle surveille les modifications
des sources, attend la réussite des compilations, puis actualise les applications en
ligne concernées dont la politique de surveillance est activée dans la pile locale
nommée. Un frontend Vite peut servir les modules compilés des paquets sélectionnés via
son chemin HMR normal. Omettez `--stack` pour gérer vous-même le rechargement des
applications. Utilisez `--no-watch` pour installer le profil séparément. Reprenez avec
`omnitron sdk dev --stack dev`. La sélection enregistrée persiste, mais le surveillant
est un processus au premier plan : il s'arrête lorsque cette commande se termine.

La modification de la sélection conserve d'abord l'installation actuelle des dépendances
et les sorties de compilation dans `OMNITRON_DEV_CACHE`. Cette copie de récupération
est distincte des sauvegardes de bases de données d'applications : elle permet à
`sdk recover` de restaurer exactement les octets SDK précédents sans recompilation ni
nouvelle résolution de dépendances. Placez le cache sur un volume de développement
disposant de suffisamment d'espace pour le volume d'octets conservés signalé. Une
recompilation ponctuelle explicite ou un démarrage validé conserve également une copie
de récupération lorsque la sélection est déjà active. Un succès du cache Turbo peut
toujours remplacer des fichiers dans le répertoire de sortie.

Pour les arborescences `node_modules` de `8 MiB` ou plus, les instantanés de
récupération dev et de registre utilisent le **format d'image de récupération SDK 1** —
deux fichiers privés (`data` en tant que flux séquentiel et `index` enregistrant les
empreintes SHA-256 par page, les empreintes de fichiers, les modes, les horodatages, les
répertoires et les liens symboliques). La restauration d'instantanés au format 1
nécessite une CLI prenant en charge le format d'image 1 (les instantanés de répertoires
antérieurs restent lisibles). `omnitron sdk dev --prepared` lit simultanément
l'installation en direct et l'image de récupération, `preflightRuntimeRegistrySdks`
vérifie l'état Git dès le départ, vérifie jusqu'à trois racines SDK indépendantes en
parallèle (`REGISTRY_PROJECT_CONCURRENCY = 3`) avec des revérifications croisées des
liens d'enregistrement entre pairs à chaque achèvement et avant chaque nouvel
emplacement, partage des preuves d'archives analysées déterministes (`archiveScope`)
entre les lecteurs, et permet aux longs parcours de répertoires d'emprunter
dynamiquement des threads de travail inactifs aux limites d'exécution (`>= 128` entrées
restantes) à mesure que les vérifications plus courtes se terminent.

À partir d'Omnitron 0.4.13, chaque ligne de progression SDK nomme la phase suivante et
indique la durée de la phase terminée ainsi que le temps total écoulé. L'inventaire
mesure les fichiers sélectionnés. La rétention les copie et vérifie les copies. La
vérification revérifie les fichiers d'origine et enregistre la preuve de récupération.
Le total en MiB signalé couvre les dépendances et les sorties générées.

Les lectures de fichiers, les vérifications d'entrées, le hachage des reçus, la
vérification d'archives et les copies indépendantes s'exécutent avec une concurrence
bornée (copies parallèles d'arborescences sœurs sur des voies partagées, hachage
annulable dans des threads de travail pour les arborescences non triviales, et budget
partagé de descripteurs de fichiers lors de la vérification des archives du framework
installé). Les lignes de progression signalent les fichiers réguliers terminés, les
liens symboliques et les MiB logiques au plus une fois toutes les 2 secondes pendant
`retain` et une fois à `verify` (couvrant les octets logiques, y compris les candidats
de cache écartés et les fichiers clonés, et non l'utilisation physique du disque). La
preuve enregistre le contenu, les modes et les liens symboliques dans un ordre
déterministe. Si la copie échoue, tous les rédacteurs actifs se terminent avant que le
répertoire de travail privé ne soit supprimé. La récupération refuse les modifications
externes ou une écriture interrompue dont la propriété ne peut pas être établie. Arrêtez
les consommateurs de sources avant la récupération ; un délai d'attente expiré ne
prouve pas qu'un ancien processus d'écriture s'est arrêté.

Pour une pile de l'arbre de travail arrêtée intentionnellement, confirmez d'abord que
son dernier arrêt a conservé l'infrastructure. Obtenez une nouvelle validation de
démarrage sur cet état arrêté, puis transmettez son condensat au surveillant SDK :

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Le surveillant compile le SDK et demande un démarrage pour cet arrêt. Les premières
générations d'applications confirmées établissent les reçus SDK. Si la réponse est
perdue, inspectez l'état signalé avant de réessayer. Les applications qui gèrent leur
propre HMR (`watch: false`) sont signalées séparément. Ajoutez `--no-watch` pour un seul
démarrage validé.

`omnitron --json sdk status` signale l'origine active et le nombre d'importations
vérifiées. Ajoutez `--explain` pour un diagnostic hors ligne comparant les métadonnées
locales du registre, la révision/l'arbre du dépôt local, le fichier de verrouillage/les
entrées, les versions SDK résolues et `previous.identity` (identifiant les anciens
reçus macOS comme `device-changed-without-uuid` — les nouveaux reçus macOS lient l'UUID
de volume APFS + l'inode afin que les remontages restent vérifiables, et
`verifyPreparedRegistryInputs` prend en charge la migration depuis les anciens reçus
basés sur le numéro de périphérique) sans contacter le propriétaire d'exécution
(`admission: "not-checked"`).
Ajoutez `--stack dev` pour vérifier les reçus existants par rapport aux générations
actuelles du propriétaire, y compris les chaînes de mises à jour de runtime `local-sync`
acceptées et vérifiées via la ligne de base `registrySdk` en lecture seule enregistrée
lors de la préparation locale validée du runtime (qui résout une limite `registeredPath`
liée vers son `root` physique et ne modifie jamais les reçus d'installation ni
n'autorise la sélection/récupération du SDK).
Pour confirmer un nouveau lancement `preserve` (ou un changement limité aux
`staticCheckoutFiles` déclarés) sur un SDK de registre accepté inchangé sans toucher
aux autres piles, exécutez
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(ou `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Les révisions de dépôt consommateur dans `sdk reattest` et les transitions SDK
acceptent des identifiants d'objet Git complets en minuscules au format
**SHA-1 (40 hex)** ou **SHA-256 (64 hex)** correspondant à
`--show-object-format=storage` — les empreintes abrégées et les étiquettes sont
rejetées, les deux dépôts extraits dans une transition ou une revue statique doivent
utiliser le même format d'objet consommateur, et les révisions du framework/runtime
(`--omni-commit`, `--reader-commit`, `framework`) restent en SHA-1 de 40 caractères.
Lors de l'inspection de projets locaux pairs qui épinglent une version différente de
pnpm pendant `sdk registry --prepare/--check/--review`, définissez
`OMNITRON_SDK_INSPECTION_PNPM` sur le chemin absolu d'un exécutable pnpm. Lors d'une
**première** transition de registre délimitée
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` avec `--prepare`
ou `--prepared --start-stopped` et sans reçu de lancement SDK préalable), le
planificateur peut conserver un correctif exact validé `@omnitron-dev/prism@<semver>`
sous `patches/<name>.patch` (blob Git régulier `<= 1 MiB`, référencé par
`pnpm-workspace.yaml` et épinglé par SHA-256 dans le fichier de verrouillage) pour un
retour en arrière après une vérification stricte en mémoire de remplacements de texte LF
exacts sur jusqu'à 16 fichiers `dist/**/*.js` / `dist/**/*.d.ts` (`<= 8 MiB` au total) ;
le correctif vérifié apparaît sous `plan.before.rollbackPatch` (couvert par le condensat
de revue), tandis que la release candidate doit passer à une version différente de
`@omnitron-dev/prism` et à un commit de framework différent sans **aucun** correctif
`@omnitron-dev/*`. Voir
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/SDK-REATTEST.md).
Après avoir arrêté les applications qui utilisent le SDK de développement, choisissez la commande qui correspond à la distribution dans le fichier de verrouillage du projet.

| Distribution du projet | Retour du développement | Vérification |
| --- | --- | --- |
| Paquets npm | `omnitron sdk registry` | Les versions installées et les sommes SHA-512 correspondent au fichier de verrouillage figé du registre. |
| Archives SDK validées | `omnitron sdk vendored` | Les blobs Git des archives, les empreintes du fichier de verrouillage, les fichiers de paquets installés et les dépendances transitives du framework correspondent. |

Définissez `omnitron.release.frameworkInput` dans le manifeste de paquet racine sur `"registry"` ou `"vendored"` pour exiger cette entrée lors des compilations de release. Pour une release vendored, fournissez la révision complète du framework avec `--omni-commit` et le dépôt source pour la reproduction. Le compilateur vérifie les archives avant d'installer le projet. Utilisez `omnitron sdk recover` si un changement de distribution a été interrompu.

## Recompiler un artefact {#rebuilding-an-artifact}

Une compilation ciblée résout les mêmes noms de piles que le démon. Elle lit
`omnitron.stacks.json` depuis le répertoire enregistré dans le clone propre, puis applique
les déclarations du fichier d'écosystème avec priorité en cas de collision de noms. La
sélection d'artefacts, les programmes de migration de base de données et les fichiers
statiques de la passerelle utilisent cette table résolue. Un fichier de piles invalide
arrête la compilation.

Enregistrez le répertoire contenant la configuration de l'écosystème. Le compilateur
clone l'ensemble du dépôt au commit sélectionné et lit cette configuration depuis son
chemin enregistré. À partir de là, il recherche le fichier `pnpm-lock.yaml` validé le
plus proche jusqu'à la racine du dépôt. Le répertoire de ce fichier de verrouillage régit
l'installation des dépendances, les compilations de l'espace de travail et les
contrôles. Une configuration imbriquée peut partager le fichier de verrouillage du
monorepo. Le manifeste enregistre son chemin relatif dans `project.directory`.

Déclarez `@omnitron-dev/titan` comme dépendance d'exécution de chaque application
d'amorçage. Lors de l'empaquetage, le compilateur résout son point d'entrée public dans
le graphe d'application installé. Une dépendance Titan fournie uniquement par un espace
de travail parent échoue à cette vérification avant qu'une archive ne soit écrite.

Compilez à partir de commits propres du projet et du framework avec les fichiers de
verrouillage validés et leur gestionnaire de paquets épinglé. Les commits de projet à
travers les compilations, la résolution d'espace de travail, les aperçus de test
(`previewTests`), l'inspection d'artefacts, la qualification de récupération
(`probeCommit`), le placement distant et les boîtes de dialogue de la Console acceptent
des OID Git complets en minuscules au format **SHA-1 (40 hex)** ou **SHA-256 (64 hex)**
(`isGitOid` exporté depuis `@omnitron-dev/omnitron/release-reading`), appliqués avec
`--no-replace-objects`, une égalité exacte de commit (de sorte qu'un SHA-1 à 40
caractères hexadécimaux ne puisse pas correspondre par préfixe à un commit SHA-256 à 64
caractères hexadécimaux), et des formats d'objet correspondants entre `projectCommit` et
`testBase` ; les commits du framework restent en SHA-1 de 40 caractères. L'horodatage de
compilation dans un paquet de framework propre correspond à l'heure du commit ;
l'enregistrement de release consigne le moment où la compilation s'est réellement
exécutée. Un export de source sans métadonnées Git peut fournir `SOURCE_DATE_EPOCH` en
secondes Unix entières pour l'horodatage de compilation. L'intégration continue compare le
SHA-256 de deux archives compilées et empaquetées indépendamment et vérifie que la
modification du contenu d'un fichier ou de sa permission d'exécution modifie l'empreinte.

Des empreintes d'archives identiques identifient les octets livrés. Elles n'identifient
pas à elles seules un processus en cours d'exécution et ne prouvent pas que des
dépendances natives compilées pour macOS s'exécuteront sous Linux. Utilisez le reçu de
lancement et le runtime de la destination lors de la vérification d'une pile.

### Choisir le stockage de compilation {#choose-build-storage}

Le constructeur natif, le catalogue des versions, l'inspection des artefacts et la
purge utilisent tous la même variable `OMNITRON_RELEASES_DIR`. Sans elle, les
versions sont stockées dans `$OMNITRON_HOME/releases` (par défaut :
`~/.omnitron/releases`). Définissez cette variable dans l'environnement du
contrôleur et de la CLI pour placer les extractions de code source, les
dépendances de compilation installées, les journaux et les artefacts sur un
disque dédié.

Créez d'abord les répertoires sur un disque de compilation monté. Par exemple :

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Le répertoire des versions doit être absolu et déjà exister. Un disque
indisponible fait échouer l'opération ; Omnitron ne crée pas de chemin de montage
de remplacement et ne se rabat pas sur le disque système. Les sorties de
compilation temporaires utilisent un répertoire privé unique sous la racine
temporaire du système d'exploitation (`TMPDIR` sur macOS/Linux, `TEMP`/`TMP` sur
Windows). Chaque processus enfant reçoit ce répertoire privé ; une fin normale,
un échec ou une annulation le supprime. Un arrêt brutal du processus de
compilation peut laisser des données temporaires. Gardez le chemin de la racine
temporaire court lorsque les tests créent des sockets Unix. `--keep-source`
conserve les extractions de code source, mais pas les fichiers temporaires.

Le choix du stockage appartient à l'hôte. Les surcharges d'environnement par
compilation ne peuvent pas modifier ces chemins. Changer de répertoire ne migre
pas un catalogue existant : préservez ses artefacts et ses enregistrements, et
coordonnez tout déplacement avec les compilations et déploiements actifs. Un
contrôleur en cours d'exécution doit recevoir le même paramètre via sa procédure
normale d'activation validée.

### Qualifier une copie de travail distincte {#qualify-a-separate-working-copy}

Installez les dépendances dans chaque extraction de code en utilisant la cible
Node et la version de pnpm épinglées par le projet. Conservez
`verifyDepsBeforeRun: error`. Un lien symbolique vers l'intégralité du répertoire
`node_modules` d'une autre extraction réutilise également l'état et les liens de
l'espace de travail de cette dernière ; des fichiers de verrouillage identiques
ne suffisent pas à en faire l'installation de cette extraction. Partagez plutôt
le [stockage adressable par contenu](https://pnpm.io/symlinked-node-modules-structure)
du gestionnaire de paquets. Sur une nouvelle extraction, exécutez normalement les
vérifications déclarées du projet :

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Utilisez `--offline` pour l'installation lorsque le stockage contient déjà tous
les paquets requis. Un paquet manquant constitue un prérequis en échec.
Conservez intacts le fichier de verrouillage, les vérifications d'intégrité des
archives et les scripts de compilation autorisés. Exécuter directement un
binaire de test sous-jacent peut aider à diagnostiquer un échec, mais ne prouve
pas que le point d'entrée normal du gestionnaire de paquets a réussi. Les
dépendances natives doivent correspondre à la version de Node, au système
d'exploitation et à l'architecture sélectionnés.

Les vérifications sur copie de travail couvrent les fichiers présents lors de
cette exécution. Pour une version, commitez le code source souhaité et utilisez
le constructeur existant. Il crée de nouveaux clones, installe à partir du
fichier de verrouillage figé et enregistre les portes et les artefacts déclarés.
Pour les archives de framework vendored, fournissez leur révision source
complète et un dépôt local la contenant ; le constructeur reproduit et vérifie
leurs octets. La reproduction exécute la commande `pnpm run build` déclarée par
le framework, y compris toutes les étapes auxiliaires de génération et de
déclaration, avec les lectures du cache Turbo désactivées. Elle ne s'y
substitue pas par une liste partielle de tâches. Le résultat doit correspondre
au SHA-512 de chaque archive commitée avant l'installation de l'application ou
l'exécution des portes. Un dépôt Git local est une source prise en charge et ne
nécessite pas de push.

Les compilations actuelles des paquets du SDK résolvent le compilateur à partir
du fichier de verrouillage de l'espace de travail. Pour un SDK historique,
conservez les outils de compilation requis par cette révision dans le `PATH` du
constructeur isolé. Si ses scripts de compilation appellent `npx`, incluez la
CLI npm fournie avec la distribution Node.js épinglée. Exécutez la compilation
déclarée du paquet dans la même image, avec le même `PATH` et la même politique
réseau, avant de qualifier la version complète. Le reçu de la compilation
complète identifie les artefacts produits.

Un répertoire de contrôleur isolé maintient les enregistrements et les sorties de
qualification hors du registre d'un contrôleur en cours d'exécution. Créez un
nouveau répertoire pour la tentative, laissez son démon arrêté et utilisez le
même répertoire pour les deux commandes :

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Enregistrez le répertoire contenant `omnitron.config.ts`, qui peut être imbriqué
dans un monorepo. Déclarez les portes via `omnitron.release.gates` dans le
`package.json` de l'espace de travail ou via son fichier `scripts/gates.mjs`
existant (qui doit être un blob Git standard dans le commit épinglé), jamais les
deux. Le champ optionnel `omnitron.release.gateTimeoutMinutes` associe les noms
déclarés dans `omnitron.release.gates` à des délais en minutes entières
(`1..1440`, par défaut `120` minutes, enregistrés dans chaque
`GateOutcome.timeoutMs`). Le constructeur vérifie les noms de portes dans
`package.json`, les délais d'expiration, les entrées Git
`omnitronEsbuildRecovery` et le corps des scripts — ainsi que la présence et le
type de `scripts/gates.mjs` — par rapport au commit Git épinglé après
l'installation et avant **chaque** script de porte afin que les hooks de cycle de
vie ne puissent pas modifier la politique des portes après l'extraction. En
l'absence des deux, le manifeste enregistre `not-run` ; un artefact ne constitue
pas une preuve de réussite des tests. `OMNITRON_HOME` isole l'état du
contrôleur, pas les bases de données de test, les ports applicatifs ni les
services externes. Configurez-les séparément pour les vérifications du projet.

### Préserver la sémantique de résolution du gestionnaire de paquets {#keep-package-manager-resolution-semantics}

Une release vérifiée préserve le graphe de dépendances de production installé à partir de son fichier de verrouillage figé (*frozen lockfile*). La réutilisation des builds calcule le hachage des règles de surcharge (`override`) pnpm effectives, de leur ordre et du contenu des archives de surcharge locales. Les fichiers qualifiés par version, les alias, les sélecteurs spécifiques au parent et les suppressions de dépendances participent donc à la même identité de build sans être convertis vers les règles d'un autre gestionnaire de paquets. La modification des octets d'une archive au même chemin invalide la réutilisation ; un checkout identique à un autre chemin temporaire ne l'invalide pas. Les archives de surcharge locales doivent rester à l'intérieur de l'espace de travail sélectionné et conserver leurs octets vérifiés.

Un bundle source installable via npm est un produit de sortie différent. Ses formes de surcharge prises en charge sont plus restreintes. En particulier, `parent>child` de pnpm cible un enfant direct, tandis qu'une surcharge imbriquée npm affecte également les descendants plus profonds. Omnitron refuse une conversion non prise en charge plutôt que d'en élargir la portée. Les archives locales qualifiées par version nécessitent également le chemin de release vérifié :

```bash
omnitron release build <project>
```

Cela empaquette le graphe installé et vérifié pour la cible sélectionnée. Cela n'assouplit pas les vérifications d'admission de la source, du fichier de verrouillage, de l'archive ou du runtime. Consultez la [sémantique des surcharges pnpm](https://pnpm.io/settings/dependency-resolution#overrides) native et la [sémantique des surcharges de bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Séparer l'identité du dépôt des identifiants d'authentification {#keep-repository-identity-separate-from-credentials}

Les adresses de dépôt deviennent des informations publiques de provenance de build dans la CLI, la Console et les manifestes exportés. Utilisez un assistant d'identifiants Git (*credential helper*) ou un agent SSH pour l'authentification. Les builds de release rejettent les URL distantes contenant des informations d'utilisateur HTTP, des mots de passe, des paramètres de requête ou des fragments avant le clonage ou l'enregistrement de ces adresses. Les noms d'utilisateur SSH ordinaires et les chemins de dépôt locaux restent pris en charge.

Un manifeste existant non sûr ou mal formé est signalé comme **manifeste invalide**, avec un motif de refus sûr ; il n'est pas présenté comme un build inachevé. Le catalogue retient ses métadonnées brutes, y compris les manifestes de producteur intégrés. L'admission vérifie les mêmes identités sans modifier leurs octets épinglés. Restaurez un manifeste d'origine vérifié ou créez une nouvelle release avec un dépôt distant sans identifiants ; la modification d'un manifeste sélectionné invalide son condensat (*digest*).

### Opérations indépendantes par projet {#independent-project-operations}

Une équipe projet peut soumettre un build au contrôleur depuis la CLI ou depuis **Releases → Build** dans la Console. Les deux soumettent au même service Netron. L'identifiant de tâche renvoyé identifie le travail entre les clients. La fermeture du client laisse la tâche sous la supervision du contrôleur.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Exécutez `omnitron --json release preflight` pour inspecter les outils installés, les emplacements de build et la prise en charge de la publication. La boîte de dialogue de build de la Console lit les mêmes capacités et respecte les contrôleurs plus anciens dotés d'un seul générateur exclusif. Différents projets peuvent être compilés simultanément. Une soumission en double est refusée avec l'identifiant de tâche existant. Utilisez cet identifiant pour suivre ou annuler la tâche. Le contrôleur démarre jusqu'à deux builds par défaut, ou un seul sur un générateur monocœur. Définissez `releaseBuildConcurrency` dans la configuration de l'instance pour l'adapter à la capacité CPU, mémoire, disque et aux services de test. Les projets suivants attendent dans l'ordre de soumission. L'annulation d'une tâche en file d'attente la supprime avant l'installation ou l'exécution. Chaque tâche en cours dispose de son propre répertoire source, de ses propres journaux, de ses propres groupes de processus et de son propre signal d'annulation.

Les tâches en file d'attente et en cours d'exécution apparaissent dans la vue **Releases** du projet. L'espace de travail global affiche les tâches actives entre les projets. Les opérateurs peuvent annuler une tâche. Les lecteurs peuvent inspecter sa progression. Les surcharges d'environnement nécessitent un accès administrateur. L'historique des tâches conserve les noms des variables d'environnement et omet leurs valeurs. Après un redémarrage du contrôleur, un manifeste final permet de récupérer le résultat. Une tâche incomplète est identifiée comme interrompue et reste disponible pour inspection. Utilisez une nouvelle soumission pour la relancer.

#### Déployer une release qualifiée {#deploy-a-qualified-release}

Compilez sur une machine correspondant à la cible d'exécution, y compris l'exécutable Node, l'ABI et la libc. Le point d'entrée de premier plan `release build` prend en charge les générateurs CI isolés sans contrôleur opérationnel. Un stockage de releases partagé compatible S3 et configuré transporte les releases qualifiées entre un générateur et un contrôleur. L'index est publié une fois que tous les octets sont arrivés. Les rédacteurs actuels adressent chaque charge utile par SHA-256 et valident un index au format 2 à l'aide d'un PUT S3 conditionnel. Des éditeurs concurrents produisant différents builds sous le même identifiant ne peuvent pas écraser la charge utile gagnante. Les mesures concurrentes d'un même build fusionnent avec l'index actuel. Les lecteurs vérifient chaque charge utile et le manifeste avant d'installer la release.

Mettez à niveau les contrôleurs qui publient vers ou extraient depuis un stockage partagé avant d'activer les écritures au format 2. Les lecteurs actuels acceptent également le format 1. Un index hérité inchangé reste au format 1. La mise à jour de son contenu ou l'exécution d'une réparation publie un instantané vérifié au format 2. Les applications déjà installées utilisent leur sélection locale. Le point de terminaison S3 doit prendre en charge les PUT conditionnels et les ETag forts.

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

**Releases → Construire une release** propose **Publier le build vérifié dans le stockage partagé** lorsque le contrôleur annonce une destination configurée. Les deux clients soumettent la même tâche. La publication démarre une fois que toutes les portes de validation ont réussi et que les artefacts demandés sont construits. Le reçu final inclut le SHA-256 de l'index. Si un contrôleur perd la réponse, inspectez la tâche et utilisez `release push <id>` pour réconcilier le build terminé. Un générateur isolé peut toujours exécuter un build au premier plan et publier son répertoire vérifié avec `release push` depuis une machine configurée.

**Releases → Déployer** et la boîte de dialogue de release de la stack acceptent une sélection du catalogue ou un identifiant de release exact. La vérification initiale est en lecture seule. **Récupérer et vérifier** transfère une release manquante dans le catalogue du contrôleur et répète l'admission cible. La préparation met également en scène les archives installées pour une stack locale. Les opérateurs sur différentes stacks demandant la même release manquante partagent le téléchargement. Un répertoire local incomplet reste intact pour investigation. Un `stack start --release` explicite peut lui-même récupérer la release depuis le stockage configuré. La reprise automatique utilise la sélection installée.

Lors d'un démarrage, la CLI interactive et la Console affichent les observations évolutives des nœuds et des applications pour le projet, la stack et la release sélectionnés. La boîte de dialogue peut ouvrir la stack pendant que l'exécution se poursuit. Un transfert terminé ou un flux de progression indisponible ne clôt pas le démarrage. Après le déploiement, inspectez les reçus de lancement et la disponibilité des applications. Le retour arrière (*rollback*) utilise la release vérifiée précédente via les mêmes opérations d'admission et de démarrage. Vérifiez la compatibilité de la base de données et conservez un point de récupération spécifique à la stack lorsqu'une migration modifie des données persistées.

Les emplacements de build et les baux de déploiement protègent des ressources différentes. Sur des nœuds disjoints, les projets se déploient indépendamment. Les déploiements immuables attendent jusqu'à cinq minutes un rédacteur identifié sur un nœud partagé. Définissez `settings.deploymentLeaseWaitSeconds` de 0 à 1800 dans la déclaration de la stack. Zéro signale immédiatement la contention. `stack progress` et la vue de déploiement de la Console affichent le nœud occupé et la stack qui le détient. Les autres nœuds acquis sont libérés pendant l'attente. Une nouvelle vérification d'admission précède la première mutation après contention. Une commande distante non résolue nécessite une inspection. Tous les nœuds cibles doivent être joignables pour acquérir leurs baux lors d'un déploiement immuable.

La conception du plan de contrôle décrit les limites de propriété et les scénarios de défaillance pour les hôtes partagés. [Audit et conception du déploiement multi-projets](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecter la provenance des migrations {#inspect-migration-provenance}

Un artefact d'application enregistre son paquet Git propriétaire dans `artifacts[].packageSource`. La table `migrations` identifie les fichiers de migration suivis ; `migrationPrograms` identifie les modules d'entrée explicitement déclarés, y compris les registres dont les noms de fichiers ne contiennent pas `migrations`.

Chaque entrée déclarée enregistre le chemin source, le blob Git et le SHA-256, ainsi que le chemin compilé et le SHA-256 issus de la fermeture empaquetée réelle. Le générateur utilise la même propriété de base de données et les mêmes surcharges de stack que le déploiement. Avec `--for <stack>`, il enregistre les déclarations de cette stack. Sans stack sélectionnée, il combine les stacks configurées et refuse les liaisons conflictuelles. Il vérifie les fichiers physiques et les octets source validés (*committed*) sans évaluer le code de l'application ni des migrations.

La provenance du programme ne prouve pas quelles migrations ont été exécutées dans une base de données, et n'inventorie pas non plus chaque fichier source importé. Un registre peut changer lors de l'ajout d'une migration ; son empreinte est distincte de la table immuable des fichiers de migration. L'exécuteur Kysera partagé reste responsable de la comparaison des corps de migrations appliqués avec l'historique de la base de données. Les applications importées conservent les enregistrements du producteur. Des enregistrements manquants dans un artefact plus ancien signifient **inconnu**, et une table de fichiers de migration vide ne prouve pas l'absence de programmes de migration.

### Inspecter une archive sans l'exécuter {#inspect-an-archive-without-running-it}

Utilisez le point d'entrée public `@omnitron-dev/omnitron/release-archive` lorsque l'outillage doit inspecter hors ligne des modules compilés, des binaires natifs ou des ressources statiques :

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

Obtenez `trustedManifestSha256` à partir de la sélection de release examinée, indépendamment du stockage inspecté. Le résultat inclut l'artefact consommateur, son producteur et sa cible d'origine, la fermeture vérifiée, ainsi que la taille et le SHA-256 de chaque fichier demandé. Le stockage par défaut peut être remplacé avec `releasesRoot`.

L'inspection réutilise le chargement de release, l'extraction bornée et la vérification complète de la fermeture. Elle accepte une cible différente de la machine d'inspection et n'importe jamais de code applicatif, ne démarre aucun propriétaire et n'enregistre aucune installation. Les fichiers demandés doivent être des membres réguliers physiques. Le hachage est effectué en flux (*streamed*) ; `includeContents` permet d'inclure au maximum 4 Mio par fichier et 16 Mio par requête. Il peut y avoir jusqu'à 64 fichiers demandés, en plus de l'entrée de lancement. Les copies temporaires privées sont supprimées en cas de succès comme d'échec. Les limites de ressources existantes du vérificateur d'arborescence complet s'appliquent toujours.

Cela prouve l'intégrité par rapport au manifeste de confiance, et non l'autorisation de déploiement, le passage des portes de validation de release, le comportement de l'application ou la sécurité des migrations. Une archive héritée sans lancement compilé, fermeture ou cible enregistrés est refusée. Le chargeur partagé vérifie toutes les archives de la release sélectionnée, de sorte qu'un artefact frère absent ou corrompu entraîne également le refus de l'inspection.

### Faire correspondre la cible d'exécution {#match-the-execution-target}

Une archive d'application vérifiée contient son code compilé, ses dépendances de production, ses paquets optionnels installés et ses dépendances paires résolues. Construisez-la avec le système d'exploitation, l'architecture, le binaire Node et la libc cibles. `omnitron release show <release>` et **Releases → Built with** affichent la cible. Les manifestes plus anciens affichent *Target not recorded*. La sortie JSON inclut également l'empreinte de l'exécutable Node.

L'application possède son propre SDK complet et son adaptateur d'amorçage (*bootstrap*). L'installation locale et l'installation distante conservent le même graphe de dépendances archivé : les octets des paquets, les dépendances paires, les dépendances optionnelles et les identités des modules restent ceux admis lors du build. Un propriétaire (*owner*) mis à jour indépendamment fournit la supervision des processus et l'exécutable Node exact ; il ne remplace pas les paquets Titan ou Omnitron de l'application. Le commit du SDK de l'application et le commit du propriétaire sont des identités distinctes et peuvent différer.

Les deux chemins utilisent la même extraction d'archive bornée et la même vérification de fermeture. Avant l'exécution, ils vérifient l'empreinte et la taille de l'archive, le point d'entrée de lancement compilé, le graphe de paquets privé, la charge utile complète, la cible et les options Node autorisées. La livraison vérifiée s'exécute hors ligne, sans installer de dépendances ni relier le graphe. En cas de discordance, l'opération est refusée avec indication de la cause ; reconstruisez pour la cible requise ou réparez l'entrée déclarée au lieu de modifier une archive installée.

L'admission à distance et la livraison vérifiée utilisent la même sonde native authentifiée du propriétaire. Celle-ci vérifie le superviseur enregistré, le processus actif, le runtime scellé et le protocole d'exécution résident privé Netron 1. La sonde mesure la cible avec l'exécutable Node réel du propriétaire, indépendamment du contrôleur et du shell de connexion SSH. L'admission compare la plateforme, l'architecture, la version de Node, l'ABI native, le SHA-256 de l'exécutable et la libc par rapport au producteur de chaque artefact. Un commit de framework identique ne peut pas se substituer à cette preuve ; des commits de framework différents sont valides.

Le backend destinataire fournit l'extracteur depuis son runtime attesté ; le propriétaire fournit la liaison d'exécution. L'identifiant du propriétaire, le PID et l'époque du contrôleur sont vérifiés avant la livraison, l'enregistrement et le démarrage. Un protocole inconnu, un démon couplé ou une autorisation modifiée entraînent le refus de l'opération. Ces vérifications préservent les exigences existantes en matière de rôle et de cloisonnement (*fencing*) des destinataires ; elles ne constituent pas une transaction entre nœuds. Un propriétaire plus ancien peut exécuter le propre SDK compatible de son application sans revendiquer les capacités plus récentes de reçu de lancement.

Le paramètre optionnel `NODE_OPTIONS=--max-old-space-size=<MiB>` doit correspondre à la valeur enregistrée dans l'archive. Les chemins de modules supplémentaires, les chargeurs (*loaders*) et les préchargements (*preloads*) ne peuvent pas être attestés. La vérification de l'amorçage de la release inspecte les arborescences Git par lots bornés, la vérification d'application figée calcule `treeSha256` en une seule passe (et les lancements classiques ignorent la vérification redondante de pré-introspection), et après le démarrage le propriétaire vérifie le point d'entrée de l'application, le runtime et l'arborescence de fichiers installée. Le reçu de lancement permet à la CLI et à Console de distinguer l'historique de livraison de la release qu'un processus exécute réellement.

### Interpréter un démarrage à distance après une perte de réponse {#remote-start-evidence}

Une connexion interrompue laisse deux questions distinctes en suspens. Le nœud destinataire a-t-il démarré l'application ? Le contrôleur peut-il confirmer quelle release est en cours d'exécution ? Vérifiez le reçu de lancement du destinataire, le nombre d'applications en ligne et l'état de santé des applications avant de relancer un démarrage.

Le contrôleur peut lire le diagnostic délimité du destinataire après la perte d'une réponse SSH. Il distingue un résultat en attente, un délai d'attente dépassé, une connexion au démon perdue et une configuration modifiée. Un démarrage partiel peut inclure le nombre d'applications en ligne. La sortie brute de la CLI reste sur le nœud destinataire.

Le provisionnement peut attendre jusqu'à deux minutes lorsque les seules vérifications inachevées sont les premières sondes de santé Docker. Il vérifie les mêmes identités de conteneurs et le résultat complet du provisionnement avant l'installation de l'application.

### Épingler une pile locale {#pin-a-local-stack}

Une pile locale peut conserver son code applicatif séparément du répertoire de travail du développeur. Sa release sélectionnée identifie l'archive et le manifeste utilisés pour les démarrages ultérieurs. La configuration du projet enregistré continue de fournir ses répertoires de travail, son environnement, les emplacements de données et son infrastructure. Une pile qui n'a jamais sélectionné de release continue de démarrer depuis son arbre de travail.

L'admission compare les entrées sources de la configuration avec le commit de la release. Les importations relatives peuvent atteindre des configurations sœurs ou des fichiers partagés n'importe où dans le même dépôt ; ces fichiers et les répertoires de configuration livrés participent à la vérification. Un lien symbolique utilisé et sa cible résolue participent tous deux : le simple fait de modifier le lien ne peut pas sélectionner silencieusement une autre configuration ayant des octets actuels identiques. Chaque lien utilisé doit être suivi par Git, y compris les liens dans les chemins de répertoires ; sa cible résolue doit rester à l'intérieur du même dépôt et ne peut pas être une entrée source ignorée. Les mêmes règles s'appliquent aux liens utilisés par les fichiers de configuration livrés. Les liens non suivis ou sortant du dépôt, les cibles ignorées, le code importé en dehors du dépôt et les sources situées dans un sous-module Git sans liaison propre vérifiée entraînent le refus de l'admission.

Une erreur d'inventaire des entrées arrête la préparation ; elle ne réduit pas silencieusement l'ensemble des fichiers vérifiés. Les fichiers d'exécution ignorés ordinaires, tels que les secrets locaux à la machine lus explicitement par la configuration, restent des entrées d'exécution dont les octets ne sont pas vérifiés par rapport au commit de la release. Cette exception ne rend admissibles ni le code importé ignoré ni la cible ignorée d'un lien symbolique utilisé. Un reçu de source n'atteste pas chaque fichier externe ou service qu'un code de configuration de confiance peut lire.

1. Construisez la release du projet pour la cible d'exécution locale. Chaque application nécessite un point d'entrée empaqueté et un graphe complet de dépendances de production. Les applications d'amorçage doivent résoudre leur propre adaptateur Titan et Omnitron compatible. Par défaut, l'amorçage empaqueté est `dist/bootstrap.js`. Définissez `releaseEntry` sur l'application pour sélectionner un autre fichier JavaScript compilé à l'intérieur de son paquet.
2. Exécutez `omnitron --json stack prepare-release <project> <stack> <release>`. La préparation vérifie les archives et les dépose temporairement dans un répertoire privé. Elle peut s'exécuter pendant que la pile sert du trafic. Une préparation réussie peut signaler `prepared: true`, `ok: false`, `state: "requires-stop"`. Les fichiers sont prêts, mais les applications actives utilisent encore le code précédent. Pour une pile locale détenue indépendamment, `declarations: "refresh-required"` signifie que le contrôleur a besoin des déclarations de cette release candidate spécifique avant de pouvoir examiner la préservation. Un administrateur exécute `omnitron topology refresh <project> <stack> --release <release>` pendant que le déploiement actuel sert le trafic. Inspectez les éventuels échecs de capture par application. Vérifiez de nouveau l'admission et exécutez `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` pour passer en revue les ressources réelles avant de planifier l'arrêt. Un placement qui nécessite un arrêt continue de signaler cet état.
3. Consignez la sélection actuelle à partir de `omnitron --json stack status <project> <stack>` et convenez d'une fenêtre de maintenance applicative. Pour maintenir les bases de données et les autres conteneurs de la pile en cours d'exécution, examinez `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, puis exécutez le même mode avec `--review <digest>`. Cela arrête les applications, désactive la reprise automatique et préserve la propriété de l'infrastructure ainsi que la release sélectionnée. Confirmez chaque reçu d'arrêt avant de poursuivre. N'omettez `--keep-infrastructure` que lorsque le plan examiné inclut la suppression de conteneurs. Conservez la release précédente ou l'arbre de travail disponible en cas de restauration.
4. Exécutez `omnitron stack start <project> <stack> --release <release>`. Vérifiez la disponibilité des applications et les contrôles de santé propres aux sources. Un démarrage ultérieur simple, y compris lors d'une reprise du contrôleur, sélectionne le même manifeste. Les rechargements de projet préservent l'entrée physique de la release.

Le contrôleur stocke l'identifiant sélectionné et le SHA-256 du manifeste dans SQLite. Le propriétaire maintient les applications cloisonnées pendant la modification de leurs définitions. Si le propriétaire perd un accusé de réception lors du basculement, inspectez la pile avant d'émettre un démarrage explicite pour terminer l'opération. Un contenu de release modifié ou manquant bloque le lancement.

Avant de tester la reprise après un plantage du contrôleur, vérifiez que `execution.recovery.status` vaut `ready` pour la nouvelle génération. L'arrêt ou le démarrage d'une application invalide le certificat précédent. Un plantage avant l'émission du certificat suivant laisse le propriétaire résident continuer à servir ses applications et le superviseur en attente de réconciliation. Consultez [Reprise après un plantage du backend](./backend-handoff.md#recovery-after-a-backend-crash).

Pour effectuer un retour arrière (*rollback*), confirmez que les applications concernées sont arrêtées et exécutez la même commande de démarrage avec l'identifiant de la release précédente. Si la source d'origine était l'arbre de travail, utilisez `omnitron stack start <project> <stack> --working-tree`. Ce choix affecte les redémarrages ultérieurs. Les migrations de base de données, les écritures externes et les événements survenus pendant l'indisponibilité nécessitent leur propre plan de compatibilité et de récupération. Un retour arrière du code ne restaure pas ces données.

Un épinglage local nécessite un propriétaire d'exécution indépendant connecté sous macOS ou Linux ainsi que l'empreinte de l'exécutable Node enregistrée lors du build. Une allocation détenue par un autre contrôleur reçoit sa release de ce contrôleur. Une passerelle locale servant un répertoire statique mutable de l'arbre de travail ne peut pas utiliser cette sélection de release. Une application reposant sur un script ou un lien symbolique situé en dehors de l'archive doit empaqueter cette dépendance avant de pouvoir être épinglée.

### Modifier les applications d'une pile locale {#changing-a-local-stacks-applications}

Utilisez la même préparation de release, le même arrêt examiné et le même démarrage explicite lorsqu'une pile locale ajoute ou supprime des applications. Une pile de développement non épinglée utilise le même contrat propriétaire avec sa configuration enregistrée. Le propriétaire doit annoncer `stoppedStackReconciliation@1`. La commande `stack prepare-release` de la CLI et l'admission de release de Console indiquent quels enregistrements conservés seront retirés. Un propriétaire plus ancien signale la mise à niveau requise du propriétaire avant que la release sélectionnée ne change.

1. Conservez la configuration précédente, la release précédente et le plan de récupération des données. Préparez la nouvelle configuration et la nouvelle release, y compris les archives complètes de producteurs pour toutes les applications importées. Le hachage du script d'un worker partagé ne suffit pas à lui seul à épingler le SDK qu'il importe.
2. Examinez et effectuez l'arrêt de **l'ensemble de l'ancienne pile**. Son inventaire conservé inclut les applications déjà retirées de la configuration cible. Utilisez `--keep-infrastructure` lorsque ses bases de données et autres conteneurs doivent rester actifs.
3. Démarrez explicitement la nouvelle release. Le propriétaire vérifie les générations exactes arrêtées, supprime les surveillances de sources obsolètes, met à jour les définitions conservées et retire les enregistrements situés en dehors du graphe cible. Il admet ensuite le démarrage normal ordonné selon les dépendances. Les journaux, les artefacts et l'infrastructure sont préservés.
4. Vérifiez la release observée et l'état de santé de chaque application. Après une interruption du contrôleur, inspectez l'état réel du propriétaire et relancez explicitement le démarrage sélectionné. La reprise à froid lit la même sélection SQLite. Le démarrage système et la reprise automatique ne suppriment jamais d'eux-mêmes les applications conservées.

Pour effectuer un retour arrière, arrêtez la pile actuelle, restaurez la configuration précédente et sélectionnez explicitement sa release précédente. Les enregistrements précédemment retirés sont recréés à partir de ces artefacts scellés d'origine. Un plan périmé, une sortie de processus non confirmée, une opération inachevée ou une écriture durable échouée bloque la transition ; cela n'est pas considéré comme une suppression réussie.

Pour les extensions réversibles à une seule application sur un destinataire annonçant `stoppedStackReconciliation`, `omnitron stack check-release` et `omnitron stack start` acceptent `--infrastructure preserve --add-application <name>` (pour une application indépendante sans dépendances de démarrage ni migrations) et `--return-expansion <digest>` (avec `--deployment-review`) afin de revenir proprement à l'état antérieur.

Une pile de développement séparée peut alors fournir le HMR tandis qu'une pile de services partagés conserve son graphe de producteurs scellé. Le découpage d'une pile mixte existante nécessite toujours un arrêt examiné de toutes les applications appartenant à cette ancienne pile. Cela ne fournit pas d'arrêt public persistant ni de sélection de source par application, et ne rend pas sûr un basculement complet de pile sans examiner les services partagés qu'il affecte.

### Mode développement et release sélectionnée {#development-mode-and-a-selected-release}

Une stack locale peut exécuter soit son arbre de travail enregistré, soit une release sélectionnée. Un hôte local, un checkout de projet utilisé comme `cwd` et `watch: true` n'impliquent pas que le code en cours d'exécution provient de ce checkout. Inspectez l'identité de release observée et le point d'entrée de chaque application. Un serveur web statique empaqueté n'exécute pas Vite et ne fournit pas de HMR ; modifier le checkout ne peut pas mettre à jour ce serveur.

La sélection persistante actuelle s'applique à **l'ensemble de la stack**. `stack start --working-tree` modifie les lancements ultérieurs pour toutes ses applications et nécessite un arrêt vérifié de cette stack. `project reread` préserve une release sélectionnée. Il n'existe actuellement aucun basculement durable par application entre le code de l'arbre de travail et celui d'une release. Ne remplacez pas une charge utile installée et ne redéfinissez pas une entrée de propriétaire en privé pour en simuler un : cela contourne la sélection et risque d'être perdu lors d'une reprise.

Une transition fiable par application nécessite la même sélection de source persistante au démarrage, lors de la relecture et dans les diagnostics, ainsi qu'une transition de propriétaire limitée aux applications sélectionnées. Elle doit préserver les identités des autres processus, survivre à une interruption du contrôleur et conserver la source précédente pour permettre un retour en arrière. Tant que ce contrat n'est pas implémenté et qualifié, une stack contenant des services scientifiques ou de production partagés ne doit pas être basculée en mode développement pour corriger le frontend.

### Utiliser une application d'un autre projet {#use-an-application-from-another-project}

Un consommateur peut épingler une application issue d'une release productrice construite indépendamment. La release productrice doit déjà exister dans le magasin de releases du contrôleur. Obtenez son identifiant et son `manifestSha256` exact avec `omnitron --json release show <release-id>` ; la Console affiche la même empreinte sous **Releases → Construit avec → Manifeste SHA-256**. Enregistrez les deux valeurs dans la configuration du consommateur :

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

Construisez le consommateur via la commande habituelle `omnitron release build`. Elle vérifie les jalons de validation (gates) du producteur, la taille et l'empreinte de l'archive, le point d'entrée figé, la source du paquet et la cible d'exécution. Une ancienne archive dépourvue de ces enregistrements ne peut pas être importée. Un alias de consommateur modifie le nom de l'application dans sa stack ; il ne reconstruit pas l'archive et ne remplace pas le SDK du producteur. Le consommateur embarque les octets exacts du manifeste du producteur ainsi que son archive, de sorte qu'il reste autonome si la release productrice autonome est ultérieurement supprimée du magasin. Les importations imbriquées conservent chaque référence de producteur ainsi que les résultats indépendants de ses jalons de validation.

Dans **Releases → Artefacts**, dépliez la source d'une application pour voir son dépôt et son commit producteur, le commit du SDK, la cible et la chaîne de manifestes. La sortie texte et JSON de la CLI affichent la même origine par application. Les champs source de premier niveau du consommateur décrivent toujours son propre build. Il s'agit des entrées de build enregistrées ; les observations de lancement actuelles restent dans **État du déploiement**.

Les applications importées utilisent actuellement l'installation de release **locale** vérifiée. Préparez et sélectionnez la release du consommateur comme décrit ci-dessus. L'exécutable Node, l'ABI et la plateforme du producteur doivent correspondre au propriétaire d'exécution local, et son propre adaptateur ainsi que ses dépendances doivent rester à l'intérieur de l'archive. Son répertoire de travail par défaut est le paquet installé. Un `cwd` explicite peut désigner des données mutables externes, mais ne doit pas réintroduire de code d'exécution ni de dépendances provenant d'un checkout de développement. Une entrée `releaseFrom` ne peut pas non plus surcharger `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, ni activer un observateur.

La préparation vérifie le code sans exécuter le `bootstrap` du producteur. Les détails des prérequis et de la topologie restent inconnus tant que sa déclaration n'est pas disponible via le cycle de vie normal de l'application ; une importation non résolue est signalée explicitement. Lors du remplacement d'une release sélectionnée, les vérifications de migration comparent le paquet producteur réel et ses fichiers de migration existants. Une provenance précédente manquante ou des migrations appliquées modifiées bloquent la mise à jour.

Le déploiement distant d'une application importée est refusé avant toute modification de provisionnement ou d'enregistrement. Il nécessite des déclarations de déploiement capturées par le producteur et un propriétaire distant compatible ; une importation locale n'accorde pas ces capacités. D'anciens propriétaires locaux peuvent exécuter le paquet vérifié tout en ne signalant aucun reçu de lancement. La release sélectionnée et les fichiers inspectés restent des preuves utiles, mais ni l'un ni l'autre n'est présenté comme une identité de processus actuelle confirmée.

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

Déclarez `web` dans `apps`. Définissez `enabled: false` lorsque la passerelle sert ses fichiers et que la stack ne doit démarrer aucun processus web. Le constructeur de release inclut l'artefact référencé, vérifie la déclaration de montage et enregistre tous les programmes de migration déclarés. La construction de la première release du consommateur ne nécessite ni stack en cours d'exécution ni installation existante du consommateur.

Avant de démarrer la stack, préparez et sélectionnez la release du consommateur. Omnitron vérifie la charge utile installée et monte son répertoire en lecture seule sur `target`. Le diagnostic de la stack dans la CLI et la Console indique le nom de l'application, du service et de la cible toujours en attente de sélection. La topologie peut afficher le service déclaré avant que son artefact ne soit installé.

### Lire l'origine de l'application en cours d'exécution {#read-the-executing-applications-origin}

Une application empaquetée peut utiliser le point d'entrée public `@omnitron-dev/omnitron/runtime` pour associer ses sorties durables aux octets admis pour son lancement. L'amorçage normal d'Omnitron fournit `RUNTIME_CONTEXT` via l'injection de dépendances de Titan avant l'initialisation des fournisseurs immédiats. Cela n'ajoute aucune dépendance envers Omnitron dans Titan lui-même.

`InstalledRuntimeContext` possède deux états explicites :

| État | Signification | Comportement de l'application |
| --- | --- | --- |
| `verified` | Le point d'entrée compilé, la charge utile installée, la liaison SDK, l'exécutable Node et les options autorisées correspondent au reçu d'installation privé. | Enregistrer l'identité du producteur et du consommateur avec les nouvelles sorties. |
| `unavailable` | L'environnement de développement ou une installation héritée ne dispose d'aucun contrat d'origine compatible. | Signaler une provenance inconnue ou refuser toute opération qui l'exige. |

Des métadonnées mal formées, une charge utile modifiée ou un environnement d'exécution non concordant lèvent une erreur `RuntimeOriginVerificationError`. Ces échecs ne deviennent jamais un contexte indisponible. Les processus enfants d'amorçage vérifiés doivent charger les modules compilés depuis la même installation contrôlée. Le développement sur l'arbre de travail conserve son chemin de chargement habituel.

Le contexte vérifié contient `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` et `observedAt`. Les artefacts importés conservent la release, le manifeste, l'archive, le commit du projet et le commit du SDK du producteur d'origine. Le consommateur enregistre séparément la release sélectionnée et l'alias de l'application. La préparation locale et la génération de reçus distants utilisent le même mappage d'origine. Lorsqu'un propriétaire compatible vérifie une liaison de consommateur, la CLI et la Console regroupent ses applications sous cette release sélectionnée et conservent chaque producteur d'origine dans les preuves dépliées. Des producteurs différents au sein d'une même release consommateur ne sont donc pas confondus avec des déploiements conflictuels. Une preuve consommateur manquante ou mal formée ne devient jamais une sélection confirmée ; les reçus de lancement hérités conservent leur signification d'origine.
Les importations distantes restent soumises aux restrictions de déploiement décrites ci-dessus.

`ownerAttestation` est explicitement `null` : la vérification de la charge utile au démarrage ne constitue ni un reçu de lancement du propriétaire de processus, ni une vérification continue de la mémoire en cours d'exécution. Un ancien propriétaire peut exécuter l'application tandis que son identité de lancement reste non signalée. Le SDK de l'application ne peut pas ajouter de capacités de propriétaire non prises en charge.

Pour un script compilé autonome, appelez `verifyInstalledRuntime(new URL(import.meta.url))` avant de commencer le travail. Cela vérifie le point d'entrée réel du script ; les variables d'environnement, le HEAD Git d'un checkout source et une version de paquet ne peuvent s'y substituer. Les DTO navigateur peuvent utiliser `ArtifactIdentity`, `assertArtifactIdentity` et `parseArtifactIdentity` depuis `@omnitron-dev/omnitron/runtime/identity` sans importer d'API de système de fichiers ou de processus. L'analyse valide les six champs d'identité ; elle n'admet pas un artefact et ne prouve pas qu'un appelant a fourni des métadonnées véridiques.

Pour un collecteur de données, validez une session d'ingestion avec ce contexte avant d'ouvrir un flux externe et préservez l'identité de cette session tout au long du traitement en aval. Ne réétiquetez pas des lignes historiques ou les messages d'un autre producteur avec le runtime de l'agrégateur actuel. Laissez explicitement apparaître l'absence de preuve historique.

### Empaqueter une release spécifique à un projet {#package-a-project-specific-release}

Utilisez le point d'entrée sans interface `@omnitron-dev/omnitron/release-archive` lorsqu'un projet ajoute son propre manifeste signé ou des artefacts natifs. Peuplez un répertoire de préparation neuf avec les fichiers approuvés, puis générez les empreintes avant d'ajouter votre manifeste.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejette les liens symboliques. Le rédacteur d'archive prend également en charge les liens relatifs internes pour les graphes de dépendances, trie les entrées, préserve les bits d'exécution et supprime les horodatages du système de fichiers. La création exclusive protège une release existante lorsque deux constructeurs se terminent en même temps.

## Construire et inspecter {#build-and-inspect}

Enregistrez le projet et commitez son `pnpm-lock.yaml`. Le commit du projet
sélectionné détermine la manière dont le contrôleur obtient le framework.

- **Registre de paquets.** Déclarez `@omnitron-dev/omnitron` dans un importateur
  de l'espace de travail. Le contrôleur résout la configuration du registre du
  projet, vérifie les archives d'origine par rapport aux empreintes SHA-512 du
  fichier de verrouillage, contrôle leur commit source commun et vérifie les
  fichiers de paquets installés. Un clone Omnitron voisin est inutile. Les
  archives doivent contenir un `gitHead` complet ; les paquets plus anciens
  dépourvus de cette preuve ne peuvent pas établir leur commit de framework. Les
  identifiants de registre relèvent de la configuration du gestionnaire de
  paquets, et non du manifeste de release.
- **Archives de framework commitées.** Un espace de travail peut épingler des
  archives tar locales du framework dans Git. Fournissez le commit source exact
  avec `--omni-commit <sha>`. Le générateur de release construit indépendamment
  ce commit à partir de la source sélectionnée, compare le contenu des paquets
  avec les archives, vérifie leurs empreintes SHA-512 dans le fichier de
  verrouillage et contrôle les fichiers de paquets installés. Aucun fournisseur
  d'hébergement ni nom de branche n'est obligatoire. Un manifeste rédigé par le
  projet consommateur ne peut pas, à lui seul, établir l'origine du paquet.
- **Clone lié.** Pour le développement du framework, faites pointer les liens
  de l'espace de travail vers un unique clone Omnitron. Le contrôleur construit
  les paquets liés à partir de son clone propre. Le mélange de paquets de
  framework liés et issus d'un registre fait échouer le build.

### Lire le résultat du build {#read-the-build-result}

Un manifeste conservé signifie que l'empaquetage est terminé ; cela ne signifie
pas que la release a réussi ses vérifications. La CLI et la Console
interprètent les mêmes résultats enregistrés pour les portes de validation et
les artefacts. `release build` se termine avec le code **0** uniquement lorsque
chaque vérification enregistrée a réussi et qu'aucun artefact n'a échoué, **1**
en cas d'échec d'une vérification ou d'un artefact, et **2** lorsque des
vérifications sont absentes ou inachevées (y compris avec `--skip-gates`, en
cas de dépassement de délai ou de vérifications interrompues). Un échec prime
sur les vérifications inachevées. Les signaux et les exceptions de build
antérieures conservent leurs codes de sortie non nuls habituels.

La Console marque un build infructueux comme étant en échec, affiche le motif
précis lié à la porte de validation ou à l'artefact, et conserve son
identifiant de release, son manifeste, ses journaux et ses résultats individuels
à des fins de diagnostic. La réussite des vérifications de build n'autorise pas
le déploiement : l'admission de destination, de source, d'exécution, de rôle et
de cycle de vie s'exécute toujours lors de la sélection de la release.

### Choisir une source de SDK {#choose-an-sdk-source}

L'emplacement du dépôt et la confiance sont deux aspects distincts. Omnitron
utilise Git plutôt que l'API d'un fournisseur d'hébergement pour inspecter
l'historique des sources. GitHub, GitLab, les serveurs privés, les miroirs et
les dépôts locaux utilisent le même contrat. Le dépôt du paquet officiel est
une valeur par défaut fournie par ses métadonnées, et non une exigence de la
plateforme.

Conservez les valeurs par défaut du projet à côté de ses portes de validation de
release existantes dans le `package.json` de l'espace de travail :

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
`refs/heads/...` complet exige que le commit exact appartienne à cette branche ;
un `refs/tags/...` complet exige qu'il corresponde à ce tag. L'omettre n'implique
pas `main`. La configuration est lue à partir du commit du projet sélectionné.
La sélection suit un ordre unique : une surcharge de build, `omnitron.framework`
commité, puis les métadonnées de dépôt du paquet de framework verrouillé. Les
anciens paquets dépourvus de métadonnées de dépôt utilisent le dépôt déclaré par
le paquet du générateur de build. Le développement lié utilise son clone lié,
sauf si une source explicite est sélectionnée. Une configuration explicite
invalide échoue au lieu de sélectionner silencieusement une autre source.

Une surcharge délibérée par build remplace cette sélection :

Via la Console ou RPC, la sélection d'un autre dépôt de SDK ou la fourniture de
toute surcharge d'environnement non vide nécessite une session administrateur
active et une intention d'audit durable avant le démarrage du build. Les scripts
source et les paramètres d'environnement pour Git, les gestionnaires de paquets
ou les interpréteurs peuvent exécuter du code en tant qu'utilisateur système du
contrôleur. L'audit enregistre les noms des variables d'environnement, jamais
leurs valeurs. Un objet d'environnement vide ne constitue pas une surcharge.
Les opérateurs peuvent toujours construire les projets enregistrés à l'aide des
paramètres de source commités et de l'environnement existant du contrôleur. La
CLI locale opère avec les droits d'accès existants de l'utilisateur système
appelant ; la validation de l'environnement reste applicable.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Les intégrations et les formulaires de navigateur peuvent valider la même
requête avec la fonction pure `parseFrameworkSource` issue de
`@omnitron-dev/omnitron/release-source`. Elle retourne le contrat
`FrameworkSource` et rejette les champs inconnus, les références ambiguës ainsi
que les identifiants ; elle ne récupère pas de code et n'accorde pas
d'autorisation de build.

La boîte de dialogue de build de la Console expose les mêmes options sous
**SDK source**. Les builds ordinaires ne nécessitent aucun champ supplémentaire.
La CLI et la Console indiquent le dépôt, la référence et le commit exact
sélectionnés dans la progression du build. Les surcharges sont enregistrées avec
la requête de build, et le manifeste résultant conserve le dépôt résolu, le
commit exact et toute référence requise. La Console désactive les surcharges en
l'absence d'un accès administrateur actif ou lorsqu'un contrôleur plus ancien ne
signale pas cette prise en charge ; ces contrôleurs conservent leur comportement
antérieur de sélection de source.
Les identifiants doivent rester dans l'agent SSH ou l'assistant
d'identification de Git ; les URL contenant des mots de passe ou des jetons
HTTP sont rejetées avant la journalisation de la requête.

Les téléchargements depuis le registre utilisent la configuration,
l'authentification et le client HTTP propres à pnpm. L'espace de travail
sélectionné propre fournit `pnpm-workspace.yaml` et `.npmrc` ; la configuration
utilisateur fournit les identifiants, y compris les commandes `tokenHelper`
réservées à l'utilisateur. Les registres de portées, les options TLS et les
options de proxy suivent le même ordre de priorité que l'installation figée. La
vérification du téléchargement n'exécute jamais les hooks de cycle de vie des
paquets ni ceux de `.pnpmfile`. Les octets compressés d'origine doivent
correspondre au SHA-512 commité avant que leur contenu puisse établir
l'identité du paquet.

Exécutez le contrôleur dans un environnement ordinaire sans redirections de
dépôt ou d'objets Git telles que `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. La
vérification des sources refuse ces surcharges car elles peuvent modifier le
dépôt inspecté. L'exécuteur de release hérite des clés d'environnement
ambiantes. Une requête interne au registre qui nécessite de supprimer une clé
est refusée avant le démarrage d'un worker ; un environnement partiel n'est pas
traité comme un environnement de processus isolé. Les assistants d'identification
Git et la configuration SSH restent disponibles.

### Construire à partir de sources locales {#build-from-local-sources}

Le clone Git local du projet enregistré fournit son commit sélectionné ; un
service d'hébergement de projet accessible n'est pas nécessaire pour cloner ces
entrées locales. Utilisez explicitement un dépôt de SDK local lorsque son commit
n'est disponible que sur la machine de build :

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Le générateur de build crée toujours des clones propres, exécute l'installation
figée et les portes de validation déclarées, et vérifie le contenu des archives.
Des dépendances préparées ou un registre accessible sont nécessaires ; le choix
d'un dépôt Git local ne rend pas disponibles les paquets manquants. Pour un
build entièrement hors ligne, préparez d'abord ces dépendances ainsi que toutes
les fixtures nécessaires aux portes de validation.

La publication des sources est une observation distincte effectuée au moment du
build. Un dépôt local peut constituer une entrée de build valide sans être
publié à distance. Une panne réseau ou une ascendance indisponible est
considérée comme **non vérifiée**, et non comme la preuve qu'un commit n'est pas
publié. Les branches de suivi distant mises en cache ne suffisent pas à elles
seules à établir la publication. La politique `release.requireOnRemote` de la
pile détermine si une publication distante confirmée est requise pour le
déploiement. Lorsqu'elle est omise ou définie sur `false`, la publication n'est
pas un prérequis ; une release doit néanmoins satisfaire toutes les autres
exigences. Une valeur explicite à `true` reste appliquée, y compris pour les
producteurs importés. Les surcharges de source ne contournent ni les portes de
validation, ni les vérifications de sommes de contrôle, ni cette politique. Ces
états n'indiquent jamais où une application s'exécute. L'utilisation hors ligne
exige également que les sources sélectionnées, les dépendances et les portes de
validation déclarées soient disponibles dans cet environnement.

Dans la Console, **Releases → Built with** et la commande CLI
`omnitron release show` identifient la source du framework et le nombre de
paquets. Utilisez `--json` avec la CLI pour inspecter les versions npm
enregistrées et les empreintes d'intégrité. Sur une pile distante, une release
issue d'un registre requiert un propriétaire d'exécution vérifié et une cible
Node compatible. Son SDK applicatif reste le graphe empaqueté exact identifié
par le producteur ; il n'est pas tenu de partager le commit de SDK du
propriétaire. Une mise à niveau du backend seule peut laisser un propriétaire
plus ancien en charge des applications.

L'admission de release obtient des preuves natives via les mêmes identifiants
SSH enregistrés, la même vérification d'hôte et le même point de terminaison
Netron privé que l'installation. Elle ne déduit pas la compatibilité à partir
de la version publique du démon et n'exige pas qu'une application utilise le SDK
du contrôleur. La sonde actuelle de propriétaire géré à distance prend en
charge les installations Linux systemd ; l'installation locale vérifie son
propriétaire résident et son exécutable natif sur l'hôte local. Un changement de
propriétaire ou d'autorisation du contrôleur invalide la preuve. Un propriétaire
indisponible, une cible incomplète ou un démon couplé entraîne un refus avant
toute migration ou tout redémarrage d'application. Corrigez la condition signalée
et relancez la vérification de release ; modifier un marqueur de build n'établit
pas la compatibilité.

Épinglez `--project-commit` pour reproduire un build. Pour les sources liées,
`--omni-commit` sélectionne une révision. Pour les paquets issus d'un registre,
il vérifie le commit exact déjà épinglé par leurs archives.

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
anciennes qui montent directement un build. Un lien `current-<project>-<stack>`
manquant n'identifie pas un autre build : le montage d'origine reste protégé
contre le nettoyage de rétention. Les onglets de navigateur existants conservent
l'accès à leurs ressources hachées par contenu lorsqu'un build plus récent est
publié.

`--keep-source` conserve les clones de build après réussite. `--skip-gates`
enregistre les portes de validation comme non exécutées ; cela ne produit pas
une release vérifiée adaptée à une pile qui exige ces portes.

Pour exécuter les vérifications existantes de l'espace de travail en tant que
portes de validation de release, déclarez les noms de leurs scripts dans le
`package.json` de l'espace de travail. Par exemple, définissez
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
lorsque les deux scripts existent. Chacun s'exécute via `pnpm run` dans
l'ordre avec un délai maximal par porte (`1..1440` minutes entières ; les portes
non listées utilisent `120` minutes par défaut et chaque `GateOutcome`
enregistre `timeoutMs`). Les noms de portes inconnus ou les délais hors plage
font échouer aussi bien l'aperçu que le build, et le générateur de build
revérifie la politique de portes épinglée dans Git ainsi que le corps des scripts
avant chaque porte. Un script en échec ou interrompu laisse chaque porte
suivante marquée comme `not-run`. Utilisez une seule définition de portes par
espace de travail. Un projet qui fournit à la fois cette liste (ou
`gateTimeoutMinutes`) et `scripts/gates.mjs` échoue à la validation.

Lisez les résultats des portes de validation et la liste des artefacts avant le
déploiement. Le manifeste décrit ce qui a été construit ; la piste d'audit du
démon décrit la release adoptée par une pile.

## Comprendre ce qui est construit et ce qui est en cours d'exécution {#understand-what-is-built-and-what-is-running}

Un projet possède plusieurs stacks. Une release est un build stocké qui peut être déployé
sur plusieurs stacks ; le construire ou le télécharger ne démarre aucune application.
Gardez ces observations distinctes :

| Preuve | Ce qu'elle établit |
| --- | --- |
| Manifeste de release | Commits sources, portes de build et artefacts empaquetés |
| Inventaire actuel de la stack | État observé des processus, nombre d'applications et joignabilité des nœuds |
| Dernier déploiement enregistré | Le dernier enregistrement d'audit `stack.start` pour cette stack |
| Attestation | Ce que les sondes ont mesuré, sur quelle stack et à quel moment |
| Instantané de publication Git | Le résultat de publication des sources enregistré au moment du build ; les nouveaux builds interrogent l'origine déclarée |

Dans Console, sélectionnez le projet et ouvrez **Releases**. **Deployment state** liste
ses stacks, leur placement, le nombre d'applications en cours d'exécution/configurées et le dernier déploiement
enregistré. La même vue apparaît dans les détails de la release et de la stack. Des liens vers les stacks et les releases
relient ces vues. La liste des artefacts comptabilise le stockage sur le contrôleur,
dans le filtre du projet sélectionné. Il ne s'agit pas d'un décompte des déploiements actifs.
**High host load** indique que la charge moyenne sur cinq minutes d'un hôte de build dépassait son nombre
de cœurs CPU à la fin des vérifications ; les résultats des portes restent distincts.

Par exemple, `dev: stopped, Apps 0/6` et `test: running, Apps 6/6` décrivent deux
stacks configurées dont seule la stack distante est en cours d'exécution. Une release historique à côté de
`test` ne prouve pas que ces processus utilisent encore ce build après des mises à jour ultérieures.
Les propriétaires mis à jour signalent des reçus de lancement vérifiés : l'identifiant de release, le SHA-256 du manifeste
d'origine, le SHA-256 de l'artefact, l'identifiant de lancement et l'heure de vérification accompagnent chaque observation
de processus. Console affiche **Launch release verified** uniquement lorsque chaque application observée
en cours d'exécution dispose de preuves de lancement complètes et cohérentes. Les pairs manquants,
les anciens propriétaires, les manifestes conflictuels et les releases mixtes restent explicites. Un reçu
identifie l'artefact admis au lancement ; il n'inspecte pas en continu le code
déjà chargé en mémoire. Ne déduisez jamais l'identité de lancement à partir du dernier enregistrement d'audit,
d'un nom de répertoire ou d'un marqueur de cache de build. Un nœud injoignable ou une requête d'inventaire
échouée reste inconnu, et non arrêté ou vide. Les reçus de lancement font confiance au nœud,
à son propriétaire de processus et au système de fichiers local ; il ne s'agit pas d'attestations distantes signées
contre un hôte compromis ou un autre processus disposant des mêmes privilèges d'utilisateur OS.

Le propriétaire signale également la `generation` actuelle de l'application, indépendamment du
`launchId` de son reçu. Le lecteur partagé exige qu'ils correspondent lorsque le
propriétaire fournit une génération. Cela couvre les thread workers, les pools de processus et
les applications composées uniquement de workers qui n'ont pas de PID principal unique ; `pid: null` ne signifie pas
qu'une telle application s'est arrêtée. Le remplacement d'un enfant invalide le reçu actuel.
Pour les applications installées, le remplacement automatique répète la vérification d'origine de l'exécutable
et de l'environnement de chargement avant le démarrage du processus. Une fois la composition stabilisée, le
propriétaire vérifie à nouveau la release installée et confirme uniquement les enfants du superviseur et les workers du pool
exacts et actifs observés tout au long de cette vérification. Un fichier modifié,
une admission échouée, un worker manquant ou un arrêt concurrent maintient la raison
explicitement **non signalée**. Un recyclage normal des workers peut donc retrouver un reçu
vérifié sans redémarrer l'ensemble de l'application. Un redimensionnement partiellement terminé
peut confirmer les membres réels ; la disponibilité et le nombre de workers demandé restent
des observations distinctes.

Une génération obsolète ou malformée ne peut pas être rattrapée par un PID positif. Les anciens
propriétaires sans génération conservent leur lecture basée sur le PID ; les applications sans
PID principal restent **non signalées** jusqu'à ce qu'un propriétaire mis à jour puisse observer leur lancement.
Une mise à jour du backend seule ne peut pas inventer cette preuve manquante. Pour les stacks
distribuées, chaque réplique physique porte sa propre génération et son propre reçu ; une ligne agrégée
ne se substitue jamais à une réplique indisponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Cette commande en lecture seule utilise le même modèle que Console. Le code de sortie `0` signifie que les observations
disponibles résolvent le rapport ; `2` signifie des preuves incomplètes, notamment une
release actuelle non signalée ou un historique/inventaire indisponible ; `1` signifie un échec
de la commande. Le JSON sépare `inventory`, `history` et `runningRelease` par stack.
Les anciens formats JSON de `list` et `show` conservent `deployedOn` pour la compatibilité et précisent
sa signification avec `deploymentEvidence: "audit-history"`.

Lorsque les preuves de lancement sont manquantes ou qu'une installation a pu changer, utilisez **Inspect
installed files** sur la ligne Deployment state de la stack, ou `--inspect-installed` dans
la CLI. Il s'agit d'une opération explicite en lecture seule accessible aux lecteurs ; elle ne
s'exécute jamais lors de l'interrogation d'état et ne redémarre jamais les applications. Le nœud lie sa
lecture à des observations fraîches du propriétaire concernant le processus, l'heure de démarrage et le point d'entrée,
puis calcule le hachage des archives conservées et du bootstrap actuel. Le contrôleur fait correspondre
le SHA-256 de l'archive **et le nombre d'octets** avec chaque manifeste de projet correspondant.

Le résultat distingue une release de base conservée des modifications installées. Un
bootstrap modifié ou un build de framework signalé différent est **modifié**. Les artefacts réutilisés
peuvent correspondre à plusieurs releases : tous les candidats restent visibles comme ambigus.
Sur les installations figées, `InstalledArtifactObservation` peut également transporter jusqu'à deux
`retentionPins` (`{ releaseId, manifestSha256 }` issus du reçu privé v2,
effacés en cas de `changed-during-inspection`) uniquement comme indices positifs de rétention — jamais comme
preuve du code chargé et jamais comme autorisation de supprimer les releases non épinglées.
Un bootstrap correspondant ne constitue qu'une vérification partielle de l'installation ; les autres fichiers et la mémoire
chargée ne sont pas prouvés. Les observations sur disque ne créent jamais de reçus de lancement.
Les archives manquantes, les backends de nœud non pris en charge, les empreintes de build indisponibles, les erreurs
de catalogue et les changements survenus pendant l'inspection restent explicites, au lieu de produire une
fausse correspondance. Le JSON ajoute une collection distincte `installed` sans modifier
`runningRelease` ; les modifications, l'ambiguïté ou une inspection incomplète renvoient également le code de sortie `2`.

L'inspection est bornée : une analyse par nœud, au plus 32 descripteurs d'application, huit
archives par installation, 512 Mio par archive et 2 Gio d'entrées d'archive par nœud.
Les sous-processus d'archive disposent d'un délai de dix secondes et d'une sortie bornée ; le travail
disque du nœud dispose d'un délai de 45 secondes. Une stack inspecte au plus 16 nœuds avec quatre
requêtes simultanées et signale tout nœud exclu en raison du budget temps. Les installations plus volumineuses
ou les sources manquantes nécessitent une enquête d'intégrité distincte. Aucun
chemin de fichier, variable d'environnement ou contenu d'archive n'est accepté de la part du lecteur.

Le libellé neutre **History: test** signifie un déploiement enregistré. **Git:
publication recorded** signifie que le manifeste a enregistré un résultat positif de publication des
sources. **Git: unpublished source** signifie qu'il a enregistré un résultat négatif, y compris
pour une source explicitement locale. **Git: unverified** signifie que le constructeur n'a pas pu
établir la publication. Ces libellés décrivent les preuves liées aux sources, et non l'exécution sur
localhost, l'état du téléversement vers le magasin d'artefacts ou la disponibilité actuelle d'un serveur Git.

Les nouveaux builds interrogent les branches et les étiquettes actuelles de l'origine déclarée. Les références distantes
mises en cache ne peuvent pas à elles seules établir la publication. Les manifestes plus anciens conservent l'observation
plus faible de suivi distant effectuée par leur constructeur ; la mise à niveau de Console ne
renforce ni ne réécrit ces reçus. Reconstruisez pour obtenir la nouvelle observation.
La politique de stack existante `requireOnRemote` continue d'évaluer le résultat
enregistré afin qu'une mise à niveau n'invalide pas silencieusement les releases épinglées ni le retour arrière.

Les configurations importées conservent leur espace de noms d'exécution. L'état du déploiement associe
cet espace de noms au couple projet/stack canonique et retient l'enregistrement le plus récent.
Les enregistrements conflictuels ou les horodatages invalides restent une incertitude explicite ; aucun
enregistrement supplémentaire du projet n'est nécessaire.

Le point d'entrée compatible navigateur `@omnitron-dev/omnitron/release-reading` exporte
`isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` et
`readSourcePublication` pour les autres clients. Il compose les API de stack et
d'audit existantes sans rien provisionner, démarrer, arrêter ni déployer ;
`preparationFromRun` et `deploymentConfirmed` rejettent les exécutions d'émetteur ou de déploiement
dont les étapes signalent `remoteOutcome === 'unconfirmed'`.

## Identité des dépendances {#dependency-identity}

Pour le développement local du SDK, exécutez `omnitron sdk init` afin d'installer ou de mettre à niveau le hook pnpm géré. Les surcharges relatives `file:` et `link:` sont résolues depuis l'espace de travail consommateur dans le profil de développement, y compris pour les dépendances transitives. Utilisez `omnitron sdk registry` pour les paquets publiés ou `omnitron sdk vendored` pour les archives commitées.

Le bundle local transporte les paquets de l'espace de travail et les surcharges d'archives locales `file:`.
Il demande à pnpm les surcharges effectives, valide le nom de paquet de chaque archive
et enregistre sa version ainsi que son SHA-256 dans `BUNDLE.json`. La destination installe
ces mêmes octets. Une archive manquante ou une archive située hors de son espace de travail source
fait échouer le build au lieu de sélectionner silencieusement le paquet publié. La copie est
vérifiée de nouveau avant l'achèvement du bundle ; la modification d'une archive pendant l'empaquetage
fait échouer le build. Le contenu des archives, la configuration de résolution et les fichiers de verrouillage
participent également au cache de build de l'application, y compris lors de remplacements à version identique.

Les dépendances directes et les dépendances optionnelles utilisent la même surcharge que les consommateurs
transitifs. Les surcharges de version du registre sont également conservées. Les binaires spécifiques à la plateforme
sont installés sur la destination ; une arborescence `node_modules` de macOS n'est jamais copiée vers
Linux. Après avoir publié une dépendance sur npm, mettez à jour sa version et son fichier de verrouillage,
supprimez sa surcharge d'archive locale et vérifiez une installation propre avant le déploiement.

### Vérifier une dépendance depuis le registre {#promoting-a-dependency-from-npm}

Pour une release coordonnée de Xec ou Kysera, comparez chaque version exacte avec le
SHA-512 enregistré par l'éditeur. Un envoi accepté, une étiquette de distribution et une
archive tarball téléchargeable peuvent devenir visibles à des moments différents. Téléchargez par nom de
paquet et version exacte depuis un cache vierge pour solliciter le même index qu'une
installation. Si cette lecture renvoie `ETARGET` après que npm a accepté l'envoi, conservez le
reçu d'origine et réessayez la lecture à mesure que l'index du registre se met à jour.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Comparez le SHA-512 des octets téléchargés avec l'intégrité du registre
ainsi qu'avec le reçu de préparation (Omnitron 0.4.49 épingle Xec `0.13.11` et Kysera
`0.10.8`). Une fois que l'ensemble du lot correspond, mettez à jour les
manifestes et le fichier de verrouillage ensemble. Maintenez toute exception d'âge minimal de release
limitée à une version exacte et vérifiée du paquet. Exécutez deux builds depuis des extractions
propres distinctes avec le même exécutable Node, la même version de pnpm et la même cible.
Comparez le runtime, les archives d'application et les ressources statiques, puis testez
l'admission des archives obtenues sur le runtime cible. Les enregistrements de release actifs
continuent de se référer à leurs empreintes d'origine.

### Suivre un transfert à distance {#following-a-remote-transfer}

Ouvrez **Deployments** dans l'espace de travail du projet ou exécutez
`omnitron --json stack progress <project> [stack]`. Chaque démarrage de stack distant
attribue un identifiant d'opération au provisionnement et à la livraison sur l'ensemble de ses nœuds.
Développez **Transfer details** pour copier cet identifiant, l'horodatage ou la release sélectionnée.
Deux stacks partageant un hôte et un nom d'application disposent d'observations distinctes.
Le dernier rapport pour chaque stack, nœud et application est conservé dans la mémoire du contrôleur.
Un contrôleur plus ancien peut fournir des rapports sans identité d'espace de travail.
Console les conserve derrière un contrôle explicite. Utilisez **Audit** pour les démarrages
enregistrés et **Releases** pour les preuves de l'artefact qu'un processus a chargé.

## Valider les checkouts sources liés {#validate-linked-source-checkouts}

Les applications en développement peuvent partager un checkout Omnitron voisin. Le
constructeur de release reproduit cette disposition relative avec des clones propres
de commits épinglés. L'outillage applicatif peut utiliser la même validation via le
point d'entrée Node uniquement `@omnitron-dev/omnitron/source-layout` :

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Le planificateur rejette les racines sources externes multiples, les cibles hors
espace de travail et les dispositions sortant du répertoire de build isolé.
L'outillage doit également vérifier que les liens installés et les manifestes de
paquets existent. Les dépendances publiées ne nécessitent aucune disposition avec
checkout voisin. Ne remplacez pas cette validation par un nombre autorisé de liens :
l'ajout d'un module de framework ne change pas la reproductibilité d'une disposition.

Lors de la vérification d'un lockfile prédécesseur patché au cours d'une première
transition vers un registre scopé, `@omnitron-dev/omnitron/source-layout` exporte
également `previousPrismLayout(lockfile, selector, digest)` (exigeant un sélecteur
exact `'@omnitron-dev/prism@<semver>'` et un condensat SHA-256 de 64 caractères
hexadécimaux correspondant au champ `patchedDependencies` du lockfile ainsi qu'au
`patch_hash` de chaque instantané Prism). `readReleaseGraph` et
`readFrameworkLayout` continuent de rejeter tous les correctifs locaux
`@omnitron-dev/*` sur les releases candidates.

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

Une attestation enregistre ce que les sondes ont mesuré à propos d'une release sur
une pile nommée. Le succès d'un build ne suffit pas à établir que l'application
déployée fonctionne.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prépare les propres sondes de la release sur le nœud de la pile et les
exécute sous son bail de déploiement. Le projet fournit son implémentation de sonde.
Le démon enregistre les résultats et la provenance des sources de sondes.

Pour soumettre à la place un résultat déjà collecté :

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Utilisez un seul mode d'entrée : `--on-node` ou `--from`. Le démon vérifie la
fraîcheur de l'attestation par rapport à l'historique de déploiement. Un échec de
sonde enregistré reste un échec ; stocker le résultat ne le transforme pas en jalon
validé.

## Déplacer une release entre machines {#move-a-release-between-machines}

Configurez `releaseStore` dans la configuration du démon et conservez ses
identifiants dans le coffre-fort. Les commandes de transfert utilisent le magasin
d'artefacts :

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un pull vérifie la release reçue avant de la rendre disponible localement.
`--root <dir>` modifie la racine locale des releases. `push --repair` réécrit les
objets lorsqu'un magasin s'est révélé endommagé ; il s'agit d'une opération de
réparation explicite.

### S3 privé sur un nœud de build {#private-s3-on-a-build-node}

Un même compartiment S3 peut desservir des constructeurs sur différentes machines. Utilisez son point de terminaison HTTPS lorsque les constructeurs peuvent l'atteindre directement. Pour un service MinIO lié à l'interface de bouclage, configurez le constructeur sur l'hôte de stockage avec son point de terminaison local. Sur les autres constructeurs, ajoutez une route SSH vers le même compartiment dans la configuration du démon. Omnitron utilise Xec pour ouvrir un socket de transfert privé pour chaque opération de transfert. La CLI, les tâches de build et la Console utilisent la même configuration.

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

Le compte de service SSH n'a besoin que d'une redirection locale vers l'adresse de bouclage numérique et le port déclarés. Restreignez sa clé à cette destination. Maintenez les sessions shell, le transfert d'agent, les PTY et la redirection distante désactivés. Une clé privée chiffrée peut désigner une entrée du coffre-fort dans `ssh.passphrase`. Avant d'activer la route, vérifiez l'empreinte du serveur SSH via l'enregistrement du nœud ou un autre canal de confiance. La clé S3 contrôle l'accès indépendamment. Limitez un rédacteur aux objets de son projet et n'accordez aux lecteurs que l'accès nécessaire pour récupérer les releases vérifiées.

Exécutez `omnitron release preflight` ou ouvrez **Releases → Construire une release** pour voir la destination configurée. Cette inspection lit la configuration. Confirmez la livraison réelle en publiant une release vérifiée, en la récupérant sur un autre hôte et en comparant le SHA-256 de l'index. Une route SSH fermée interrompt le transfert. Répéter l'opération vérifie l'index S3. Les points de terminaison de bouclage sur différentes machines s'adressent à des services distincts tant que la route n'est pas configurée. Mettez à niveau tous les clients participants avant d'introduire la configuration SSH optionnelle ou d'écrire des index de format 2 dans un compartiment partagé.

Pour un magasin partagé, émettez des identifiants d'écriture indépendants pour le préfixe de chaque projet et des identifiants en lecture seule pour ses consommateurs. Accordez aux rédacteurs les opérations PUT conditionnelles et GET sur les objets de leur projet. Conservez l'identité administrative sur l'hôte de stockage. Validez l'accès avec une release synthétique avant d'attribuer un profil de travail. Un lecteur doit échouer en écriture, un constructeur doit échouer à écrire dans le préfixe d'un autre projet, et un GET anonyme d'un index connu doit échouer. Comparez le condensat réel de l'index et les octets de l'archive après un pull sur chaque hôte participant ainsi qu'après un transfert interrompu.

Un compte OpenSSH dédié uniquement à la redirection peut utiliser `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` et `MaxSessions 0`. Désactivez la redirection de socket Unix et la redirection inverse, le transfert d'agent, X11 et l'allocation de PTY pour ce compte. Émettez une clé distincte par nœud et rendez les clés publiques autorisées lisibles par le compte. Confirmez la politique effective via `sshd -T -C` et testez une destination autorisée ainsi qu'une destination refusée. Conservez les identifiants SSH et les identifiants S3 dans les coffres-forts respectifs de leurs nœuds.

Vérifiez le support de sécurité du serveur S3 ainsi que sa compatibilité avec les écritures conditionnelles. L'image archivée de MinIO Community de septembre 2025 accepte des écritures forgées à en-tête de fin non signé (unsigned-trailer) dans les conditions documentées par l'avis du fournisseur. Un compartiment isolé et un réseau privé ne vérifient pas la signature d'une requête. [Avis de sécurité MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conserver les artefacts récupérables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sans `--yes`, la commande prune signale ce qu'elle supprimerait. Via RPC
(`OmnitronRelease.prune`) et dans la Console sous **Releases → Purger**, la
suppression exige le condensat hexadécimal de 64 caractères `review` renvoyé par
l'aperçu (l'ancien paramètre `apply: true` est rejeté) et prend en charge le
filtrage par projet. La purge appliquée protège les releases nommées par les
derniers enregistrements de déploiement et les sélections de piles actives
(`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease`, ainsi que les preuves des workers
ou consommateurs). Si cet historique est indisponible ou qu'une release enregistrée
n'a pas d'identité, la purge appliquée normale refuse de s'exécuter. Cette protection
n'atteste pas l'identité actuelle des processus ; conservez explicitement les
artefacts de récupération et examinez les déploiements hors bande avant toute
suppression.

La conservation d'un artefact n'est qu'une partie de la récupération. Une application
précédente doit toujours être compatible avec le schéma actuel. Voir
[Préparation à la production](../deployment/production-readiness.md).

### Retrait des archives après confirmation {#post-confirmation-archive-retirement}

Dans le magasin de releases privé par défaut du démon du contrôleur (ignoré dès que
`OMNITRON_RELEASES_DIR` est défini, que des builds sont en cours ou en file
d'attente, que l'audit est indisponible, ou qu'une pile présente des opérations
inachevées, des preuves de placement incomplètes ou des releases applicatives non
confirmées), un nouveau déploiement confirmé ou un transfert de relai retire
automatiquement les archives applicatives obsolètes non référencées :

- **Ensembles protégés :** conserve les 5 builds complets les plus récents par
  projet physique (identité `project` + `omni`), les sélections de piles actives,
  les confirmations de lancement, les cibles de déploiement actives et les releases
  de retour arrière, les releases de workers/consommateurs, les chaînes de
  producteurs importées, les checkouts contenant `src/`, ainsi que les transferts
  `files:job:*` actifs.
- **Libération des droits consommés :** ne libère un droit de publication Files
  consommé qu'après avoir remonté une chaîne continue de déploiements confirmés sur
  au moins deux remplacements confirmés (`depth >= 2`, préservant le retour arrière)
  et vérifié l'unique tâche de transfert terminée par rapport à l'inode physique du
  répertoire de la release.
- **Détachement atomique et récupération côté destinataire :** sous le verrou
  d'écriture SQLite, revérifie la propriété, renomme atomiquement
  `<release>/artifacts` en `<release>/.retired-artifacts`, et ne supprime les liens
  que pour les archives `.tar.gz` vérifiées (isolant les archives endommagées ou
  incomplètes plutôt que d'effacer des octets non vérifiés). Le répertoire de la
  release, les chemins de passerelle `statics/`, `manifest.json` et les journaux de
  préparation restent intacts, les arborescences de workers installées ne sont pas
  touchées, les releases retirées disparaissent des listes déployables (`loadRelease`
  rejette avec `'The release archives have been retired'`), et le résultat est audité
  sous `release.retention.archived` ou `release.retention.deferred`. Une fois qu'une
  promotion confirmée du contrôleur retire une archive obsolète localement, le
  contrôleur notifie également les esclaves récepteurs inactifs via
  `OmnitronFileNode.confirmArchiveRetirement` (lorsque `OMNITRON_RELEASES_DIR` n'est
  pas défini) afin de détacher et supprimer en toute sécurité les archives de releases
  obsolètes vérifiées et les arborescences d'installation dont l'arrêt est avéré via
  des parcours de descripteurs `O_NOFOLLOW` (en auditant
  `release.retention.recipient-archived` ou
  `release.retention.recipient-deferred`), tout en réexaminant jusqu'aux 4 nettoyages
  différés de destinataires les plus anciens lors des lancements confirmés suivants.

## Intégration des outils de projet {#project-tool-integration}

Les sondes spécifiques à l'application et les outils de compte appartiennent au dépôt
applicatif. Omnitron fournit le transport des nœuds, la coordination du déploiement
et les adresses des conteneurs.

L'environnement des conteneurs utilise `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` et `<PROJECT>_GATEWAY_CONTAINER`. L'espace de noms
provient du nom de projet enregistré, mis en majuscules avec la ponctuation
remplacée par des underscores. Les valeurs utilisent le préfixe réel des conteneurs
de la pile. Un projet nommé `sample` reçoit donc `SAMPLE_PG_CONTAINER`, même si ses
conteneurs utilisent un préfixe personnalisé.

Ce contrat permet à une application privée de rester un banc de test d'intégration
sans intégrer son identité au framework.

Les outils TypeScript côté opérateur peuvent importer `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` et
`StackInfrastructureManager` depuis `@omnitron-dev/omnitron/operations`. Il s'agit
d'un point d'entrée serveur/CLI : tenez-le hors des bundles navigateur et laissez le
démon conserver les identifiants de transport dans son coffre-fort. La CLI habituelle
et les pipelines de la Console restent l'interface pour exécuter et suivre les
déploiements.

### Vérifier un reçu de déploiement {#deployment-target}

Un Pipeline peut se terminer avec succès après avoir préparé un build. Pour savoir
s'il a également activé l'application prévue, vérifiez séparément la cible
enregistrée et le reçu d'exécution. Les fonctions d'aide de
`@omnitron-dev/omnitron/deployment-target` répondent à trois questions.

| Question | Vérification |
| --- | --- |
| S'agit-il de l'itinéraire prévu ? | `registeredDeploymentTarget` lit `OMNITRON_DEPLOYMENT_TARGET` depuis une unique étape Xec inconditionnelle sans tentatives de relance ni dépendances. La cible lie le projet, la pile, l'identifiant du nœud, le commit de l'opérateur, la révision et le condensat de l'artefact. Le nœud doit correspondre à l'étape. |
| S'agissait-il de la requête examinée ? | `matchesDeploymentRequest` compare les identifiants de l'exécution et du Pipeline, la révision de définition attendue, la cible et le condensat de revue optionnel. Une exécution paramétrée ne peut pas être éligible. |
| A-t-elle signalé l'activation ? | `deploymentConfirmed` exige le succès de l'exécution et de l'unique étape Xec, un code de sortie nul et une dernière ligne JSON contenant uniquement `status: "confirmed"` ainsi que le `deployment` correspondant. |

Utilisez `checkedDeploymentCatalog` sur les deux premiers résultats de la découverte
scopée. Elle rejette les lignes sans rapport provenant d'anciens contrôleurs qui
ignorent la portée. Un itinéraire enregistré n'accorde aucune autorité. Pour
connaître l'état actuel des processus, suivez
[la release en cours d'exécution](#understand-what-is-built-and-what-is-running).

## Référence des commandes {#command-reference}

| Commande | Objectif |
| --- | --- |
| `omnitron release build <project>` | Construire des commits de projet et de runtime épinglés |
| `omnitron release list` | Lister les artefacts du contrôleur et l'historique des déploiements enregistrés |
| `omnitron release status <project>` | Observer le placement sur les piles, l'état des processus et l'historique de déploiement distinct |
| `omnitron release show <id>` | Inspecter les commits, les jalons et les artefacts |
| `omnitron release attest <id>` | Enregistrer les résultats de sondes pour une pile |
| `omnitron release push <id>` | Téléverser vers le magasin d'artefacts configuré |
| `omnitron release pull <id>` | Récupérer et vérifier une release stockée |
| `omnitron release prune` | Prévisualiser ou appliquer la rétention |

Utilisez `--help` sur une commande pour afficher l'ensemble complet de ses options.

## Préparer sans endommager la version en cours d'exécution {#prepare-without-damaging-the-running-release}

L'installation d'une application distante utilise un répertoire distinct identifié par la version du paquet et l'empreinte de l'artefact. Réinstaller une version de paquet n'efface pas le répertoire actuellement en cours d'exécution. La réouverture d'une publication distante déjà préparée réutilise les chemins d'application enregistrés (à la fois les champs principaux `directory`/`treeSha256` et ceux du transfert géré `requestDirectory`/`requestTreeSha256` ainsi que `installationDigest`) et valide l'intégralité du mappage des répertoires, comptes et paires **avant** d'extraire ou de modifier une quelconque application — en refusant toute paire modifiée ou divergence de répertoire plutôt que d'allouer des répertoires de collision UUID supplémentaires. En cas d'échec du transfert, de la validation de l'archive ou de la vérification de la cible, les fichiers d'application existants restent en place. Les versions vérifiées n'installent jamais de paquets à l'arrivée. Le chemin explicite de l'ancien bundle de développement dispose de vérifications d'installation et de moteur distinctes ; il ne constitue pas une solution de repli pour une version vérifiée rejetée.

Le reçu d'installation consigne le SDK et la charge utile inchangés de l'application, les identités du producteur et du consommateur, la cible d'exécution exacte et la liaison au propriétaire physique. La réutilisation du reçu d'un autre propriétaire est refusée même lorsque les octets de son SDK correspondent. La préparation n'évalue aucun module d'application. Une entrée installée doit réussir la vérification de son reçu avant l'introspection d'amorçage ou l'exécution de scripts ; un reçu manquant ou modifié ne peut pas la transformer silencieusement en application de développement.

Pour chaque nœud, tous les artefacts sélectionnés doivent être installés et migrés avec succès avant de publier de nouvelles définitions de démarrage. Si une préparation échoue, aucun candidat sur ce nœud n'est activé. Les migrations précédentes réussies peuvent déjà avoir été validées : il ne s'agit pas d'une transaction globale couvrant toutes les bases de données d'application. Utilisez des modifications de schéma rétrocompatibles et des sauvegardes de base de données vérifiées.

La publication préserve les définitions des applications situées en dehors du déploiement sélectionné, met à jour les chemins de version du contrat explicite de mise à niveau de l'hôte tout en conservant ses hooks, et écrit les fichiers de démarrage privés par remplacement atomique de fichiers. Un instantané privé d'enregistrement sur le nœud permet de restaurer la configuration précédente après un échec de publication ou d'enregistrement. Une publication multi-fichiers peut être interrompue ; le contrôle préalable à la mise à niveau de l'hôte refuse toute configuration incohérente. La restauration de la configuration ne prouve pas à elle seule que les processus en cours d'exécution ont été restaurés à leur état antérieur ; inspectez la santé des applications et le résultat du déploiement.

### Construire en avance sur le checkout en cours d'exécution {#published-source}

Supposons qu'un checkout enregistré propre doive rester à la révision A alors que sa branche publiée est prête pour la révision B. Pour une opération `xec update stack-auto`, placez un objet `publishedSource` sous `builder` dans une politique privée distincte. Il accepte exactement trois champs.

| Champ | Preuve requise |
| --- | --- |
| `localCommit` | SHA complet de A. La branche extraite, sa référence de branche locale et HEAD doivent concorder. |
| `commit` | SHA complet de B, un commit différent descendant de A. La référence locale de suivi distant et la branche annoncée par le dépôt distant doivent toutes deux pointer vers B. |
| `remoteSha256` | SHA-256 en minuscules de l'URL fetch approuvée, sans saut de ligne final. Le dépôt distant doit avoir une seule URL fetch et une seule URL push identique. |

L'émetteur construit un instantané propre à partir de la référence de suivi vérifiée, en laissant le checkout enregistré et ses dépendances en place. Toute modification de l'une ou l'autre révision ou du dépôt distant avant l'envoi bloque la mise à jour. Conservez la même politique pour la révision, la préparation, l'activation et la réconciliation après la perte d'une réponse. Une modification ultérieure de la branche ne permet pas de savoir si une opération envoyée s'est exécutée. Inspectez son reçu avant de prendre une autre décision.

Ce mode exclut `--watch`. Omettez `publishedSource` pour suivre la branche locale. Pour un transfert backend, vérifiez séparément les éventuels [reçus de montage historiques](./backend-handoff.md#historical-mounts).

### Tests sélectifs, builds sur émetteur et bundles hors ligne {#selective-tests-and-issuer-builds}

- **Prévisualisation et exécution sélective des tests :** prévisualisez quelles barrières de tests un build exécuterait à une révision épinglée avant de le démarrer :
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passer le `--test-scope <digest>` retourné lie le build à cette sélection exacte ; notez que les clones superficiels sans historique `--test-base` ne peuvent pas prouver un ensemble impacté). Les projets implémentant des barrières sélectives exposent `scripts/gates.mjs --only=...`. Les stacks important des artefacts producteurs peuvent également imposer `release.requiredProducerGates` dans `StackReleaseRequirements`.
- **Builds sur émetteur et bundles de registre hors ligne :** déléguez la construction de la version à un nœud émetteur inscrit avec `omnitron release build ... --issuer <node-id> --run-id <uuid>` (en validant `--run-id` avant de résoudre les références de base des tests, en vidant entièrement le flux stdout avant de valider les reçus de build de l'émetteur, et en retenant `releaseBuild` chaque fois qu'une étape distante se termine avec `remoteOutcome === 'unconfirmed'` ; ou inspectez le plan de build avec `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Pour les builds d'émetteur Linux x64 sans accès direct au registre, fournissez un miroir hors ligne vérifié via `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Vérification de sous-arborescence web hors ligne et de `sourceStamp` natif :**
  `inspectReleaseArtifact` vérifie à la fois `subtree: { directory, manifestSha256, artifactSha256 }` pour les builds web statiques et `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) pour les artefacts natifs.
- **Adoption de SDK vendored et préparation du rollback :** intégrez en vendoring une révision propre d'Omnitron avec `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` et adoptez-la via `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Avant de basculer une stack consommatrice vers une nouvelle version de SDK du registre, préparez son instantané de rollback avec `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`, puis inspectez le jeton préparé résultant avec `omnitron sdk registry --prepared <token> [--start-stopped] --check` (`--prepare` et `--check` sont mutuellement exclusifs, et `--previous` nécessite `--registry-artifacts`).

### Pools de ressources statiques immuables {#immutable-static-asset-pools}

Pour éviter les erreurs `ChunkLoadError` lorsque des utilisateurs gardent des onglets ouverts entre plusieurs déploiements frontend, conservez les ressources hachées précédentes dans le pool de ressources immuables de l'hôte à l'emplacement `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` :

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Chaque requête déclare le propriétaire `(project, stack, app)` ainsi qu'un manifeste SHA-256 complet du répertoire. La publication refuse les collisions d'URL avec des octets différents, enregistre un manifeste en attente durable pour la reprise après incident et sert de véritables réponses `404` avec `Cache-Control: no-store` pour les ressources absentes (jamais de repli HTML SPA). Les scripts de déploiement côté serveur peuvent utiliser `RemoteDeployer.carryPreviousBuildForward` (limité au propriétaire), `immutableAssetsRoot(owner)`, `publishLocalAssets` et `verifyLocalAssets` (`LocalAssetProof`) depuis `@omnitron-dev/omnitron/operations`.

### Préparer une passerelle pendant que l'ancien site sert le trafic {#prepare-gateway}

Pour une passerelle directe, demandez la préparation intermédiaire (*staging*) lors de la **première** livraison Files. À partir d'un checkout contrôleur compilé doté d'une politique d'application révisée, arrêtez-vous à l'étape de préparation pour inspecter le résultat avant de basculer.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La préparation vérifie l'arborescence candidate pendant que le site d'origine reste en ligne. Une préparation existante conserve ses entrées d'origine. Lors de l'activation, la transition `preserve` vérifie l'infrastructure en cours d'exécution ainsi que les arborescences source et cible révisées. Un retour arrière vérifie également la génération sélectionnée.

Si la version modifie un module OpenResty existant, les deux pairs doivent prendre en charge `--stage-gateway-lua`. Incluez-le en même temps que `--stage-direct-gateway` lors de la première préparation. Un seul fichier régulier `lua/<name>.lua` avec le mode `0644` peut être modifié dans l'arborescence montée. Le répertoire doit rester monté en lecture seule dans le même conteneur de passerelle.

Pendant l'arrêt conservé, le destinataire vérifie les octets montés, teste la configuration et autorise un rechargement après validation. Il doit observer des workers de remplacement stables sous le même processus maître. Le cloisonnement de maintenance de la passerelle utilise une opération Redis Lua compare-and-set sur les clés de déploiement et de notification, et tant les mises à niveau de l'hôte que les déploiements d'application vérifient `/` et `/api/main/health` (en exigeant un JSON `status: "online"` et en rejetant tout repli HTML SPA) sous une même génération de passerelle et un même jeton de sonde. L'envoi du déploiement d'application utilise `OmnitronProject.dispatchReviewedRelease` (qui lie des compteurs de tentatives à usage unique côté contrôleur afin qu'un envoi interrompu puisse reprendre une fois en toute sécurité, en exigeant 3 nouvelles observations saines espacées d'au moins 5 secondes et en vérifiant `builder.sdk` ainsi que les descripteurs du pool de workers) ; les déploiements Linux sans surveillance peuvent également être pilotés via `pnpm exec xec update deploy <policy>`. Si une réponse manque ou si les workers dérivent, conservez les deux builds, l'enregistrement d'arrêt et le journal du destinataire. Réconciliez l'opération avant toute autre action. Ne répétez pas le rechargement.

Si un téléversement vers une passerelle directe est refusé avant publication, la CLI réceptrice se termine avec `GATEWAY_UPLOAD_REFUSED` et préserve le journal du destinataire sans modifier le sélecteur actif ni les applications en cours d'exécution. Le contrôleur comme la CLI réceptrice peuvent tous deux examiner une unique nouvelle tentative portant uniquement sur les fichiers statiques :

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omettez `--stage-direct-gateway` et `--stage-gateway-lua` lors de la révision et de la nouvelle tentative ; Xec récupère les entrées d'origine de la préparation intermédiaire à partir du journal de préparation. La révision vérifie la requête d'origine, les deux arborescences d'application installées sur le destinataire, le sélecteur actif et la preuve de refus (le protocole 1 contrôle l'unique téléversement rejeté intact correspondant à la taille et au SHA-256 de l'archive ; le protocole 2 vérifie le sceau de refus typé). La nouvelle tentative ne prépare que l'arborescence statique, sans réinstaller les applications, ni basculer le sélecteur, ni recharger la passerelle.

Pour une stack locale sur arborescence de travail avec conteneurs préservés, consultez [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) afin de réviser et d'attester une modification locale `lua/*.lua` par rapport aux commits Git et aux fichiers montés en direct. Après un démarrage à froid sur une stack locale désactivée sans moniteur d'infrastructure actif, révisez d'abord les conteneurs conservés avec `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (ce qui positionne `coldGateway: true` et exige un `--review <digest>` explicite pour enregistrer `retainedGatewaySha256`), puis exécutez `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. La confirmation de la passerelle à froid maintient les applications arrêtées (`savedStart: null`, `launch: "separate-review-required"`) et n'autorise ni démarrage, ni mise à jour du SDK, ni sauvegarde, ni migration de base de données.

`omnitron fleet publish-assets` conserve séparément les ressources publiques immuables. Choisissez un identifiant de nœud ou `--local` et fournissez `--request` avec le propriétaire et les inventaires sources épinglés. Le reçu indique les fichiers ajoutés et réutilisés. Cela permet de maintenir les anciens segments hachés accessibles aux navigateurs lors d'un basculement.

Le protocole de déploiement utilise des commandes destinataires masquées exécutées sous le compte de service inscrit avec des descripteurs d'archive privés `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 Mio) et des vérifications d'identité de descripteur avant publication : `omnitron fleet verify-published` vérifie les deux arborescences d'application installées ainsi que la preuve de propriété, `omnitron fleet probe-static` contrôle le compte de service et le répertoire de verrou privé, `omnitron fleet receive-static` reçoit en flux continu et valide l'archive sur stdin, `omnitron fleet review-static` inspecte la preuve de refus en lecture seule, `omnitron fleet select-static` contrôle ou bascule le sélecteur direct, et `omnitron fleet gateway-operation` traite une publication approuvée. Exécutez le workflow de déploiement révisé plutôt que d'appeler ces composants manuellement. Consultez le [guide de mise à niveau de l'hôte](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md).

Pour les migrations PostgreSQL additives nécessitant la préparation d'une version de retour compatible utilisant le même SDK (`xec recovery-handlers`), la vérification des programmes de migration historiques du registre (`reviewRegistryCliRelease`) et la coordination d'un propriétaire de données PostgreSQL inscrit (`xec migrate-release`), consultez [Migrations PostgreSQL additives révisées](./migrations.md#reviewed-additive-postgres-migrations).

### Vérifier le prochain démarrage du démon {#verify-daemon-startup}

Avant une mise à niveau contrôlée du démon, Omnitron compare l'inventaire en cours de service avec la configuration qu'un nouveau démon chargerait depuis le disque. Des applications manquantes ou des chemins de version obsolètes font échouer les vérifications préalables avant l'arrêt du démon. L'exécutable Node réel d'un démon forké est capturé et réutilisé pour le redémarrage contrôlé, sans modifier le lien Node global de l'hôte. Les mises à niveau Systemd préservent la liaison d'exécution de l'unité capturée. Les contrôles de santé spécifiques à chaque application doivent réussir après la restauration.

Les nouveaux nœuds sans environnement d'exécution utilisent Node 22.23.4 par défaut. Les environnements d'exécution existants ne sont pas remplacés globalement lors d'un déploiement. Vérifiez la compatibilité du moteur des applications et utilisez une configuration d'environnement d'exécution ou de superviseur explicitement ciblée lors de la mise à niveau d'un hôte qui exécute d'autres logiciels.
