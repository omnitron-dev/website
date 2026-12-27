---
id: "fr/omnitron/releases"
slug: "/fr/docs/omnitron/releases"
title: "Releases et vérification"
description: "Construisez à partir de commits de projet et de runtime épinglés, vérifiez les artefacts, attestez sur une stack et conservez un chemin de récupération."
locale: "fr"
canonicalId: "omnitron/releases"
canonicalSha256: "833598c43be96c95"
---

# Releases et vérification {#releases-and-verification}

`omnitron release` sépare la construction d'un artefact de son déploiement. Une release
enregistre le **commit du projet** et le **commit d'Omnitron** utilisés pour construire ses
applications. La compilation s'exécute dans des clones propres et stocke ses gates, ses artefacts
et son manifeste.

## Développement local du SDK et déploiements depuis le registre {#local-sdk-development-and-registry-deployments}

[Configurez le registre](../getting-started/package-registry.md#project) pour votre espace de travail. Donnez un lecteur distinct au runner de build. Vérifiez que les versions épinglées sont disponibles avant de créer une release.

Commitez les versions exactes de la plateforme dans votre catalogue pnpm ainsi que le
lockfile du registre qui en résulte. Avec un checkout local du framework, `omnitron sdk init`
prépare un petit hook pnpm pour le dépôt consommateur. Commitez ce hook et son lockfile mis à jour.
Arrêtez les applications de l'arbre de travail avant de basculer leurs dépendances installées.
Depuis l'espace de travail consommateur :

```sh
omnitron sdk dev /work/framework --stack dev
```

La commande compile les paquets sélectionnés et vérifie leur résolution physique
à travers les importeurs de l'espace de travail. Un profil privé sous `.omnitron/dev-sdk` fournit
les surcharges locales et le verrou pnpm aux installations normales, aux commandes de test et aux IDE.
Laissez la commande s'exécuter pendant que vous modifiez la plateforme. Elle surveille les modifications
des sources, attend la réussite des builds, puis actualise les applications en ligne concernées dont la
politique de surveillance (watch) est activée dans la stack locale nommée. Un frontend Vite peut servir
les modules compilés des paquets sélectionnés via son chemin HMR habituel. Omettez `--stack`
pour gérer vous-même le rechargement des applications. Utilisez `--no-watch` pour installer le profil
séparément. Reprenez avec `omnitron sdk dev --stack dev`. La sélection enregistrée persiste,
mais l'observateur (watcher) est un processus au premier plan : il s'arrête lorsque cette commande se termine.

La modification de la sélection conserve d'abord l'installation actuelle des dépendances et
les sorties de build dans `OMNITRON_DEV_CACHE`. Cette copie de récupération est distincte des
sauvegardes de base de données applicative : elle permet à `sdk recover` de restaurer exactement
les octets précédents du SDK sans recompilation ni nouvelle résolution des dépendances. Placez le
cache sur un volume de développement disposant de suffisamment d'espace pour le volume d'octets conservés signalé.
Une recompilation ponctuelle explicite ou un démarrage validé conserve également une copie de récupération
lorsque la sélection est déjà active. Un succès du cache Turbo peut toutefois encore remplacer des fichiers
dans le répertoire de sortie.

À partir d'Omnitron 0.4.13, chaque ligne de progression du SDK nomme la phase suivante et
indique la durée de la phase terminée ainsi que le temps total écoulé.
L'inventaire mesure les fichiers sélectionnés. La rétention les copie et vérifie les
copies. La vérification contrôle à nouveau les fichiers d'origine et enregistre la preuve de récupération.
Le volume en Mio signalé couvre les dépendances et les sorties générées.

Les lectures de fichiers, les vérifications d'entrée et les copies indépendantes s'exécutent avec une concurrence bornée.
La preuve enregistre le contenu, les modes et les liens symboliques dans un ordre déterministe.
Si la copie échoue, tous les processus d'écriture actifs se terminent avant que le répertoire de transit privé
ne soit supprimé. La récupération refuse les modifications externes
ou une écriture interrompue dont la propriété ne peut être établie. Arrêtez les consommateurs de sources
avant la récupération ; un délai d'expiration (timeout) ne prouve pas qu'un ancien processus d'écriture s'est arrêté.

Pour une stack d'arbre de travail intentionnellement arrêtée, confirmez d'abord que son dernier
arrêt a conservé l'infrastructure. Obtenez une nouvelle révision de démarrage sur cet état
arrêté, puis transmettez son empreinte (digest) à l'observateur du SDK :

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

L'observateur compile le SDK et demande un démarrage pour cet arrêt. Les premières
générations d'applications confirmées établissent les reçus du SDK. Si la réponse est
perdue, inspectez l'état signalé avant de réessayer. Les applications qui gèrent
leur propre HMR (`watch: false`) sont signalées séparément. Ajoutez `--no-watch` pour
un démarrage unique validé.

`omnitron --json sdk status` signale l'origine active et le nombre d'imports vérifiés.
Ajoutez `--stack dev` pour vérifier les reçus existants par rapport aux générations actuelles
du propriétaire.
Après avoir arrêté les applications qui utilisent le SDK de développement, choisissez la commande correspondant à la distribution dans le lockfile du projet.

| Distribution du projet | Retour depuis le développement | Vérification |
| --- | --- | --- |
| Paquets npm | `omnitron sdk registry` | Les versions installées et les sommes SHA-512 correspondent au lockfile figé du registre. |
| Archives SDK commitées | `omnitron sdk vendored` | Les blobs Git des archives, les empreintes du lockfile, les fichiers de paquets installés et les dépendances transitives du framework correspondent. |

Définissez `omnitron.release.frameworkInput` dans le manifeste du paquet racine sur `"registry"` ou `"vendored"` pour exiger cette entrée lors des builds de release. Pour une release vendored, fournissez la révision complète du framework avec `--omni-commit` ainsi que le dépôt source pour la reproduction. Le builder vérifie les archives avant d'installer le projet. Utilisez `omnitron sdk recover` si un changement de distribution a été interrompu.

## Reconstruire un artefact {#rebuilding-an-artifact}

Un build ciblé résout les mêmes noms de stack que le démon. Il lit
`omnitron.stacks.json` depuis le répertoire enregistré dans le checkout propre,
puis applique les déclarations du fichier d'écosystème avec priorité en cas de collision
de noms. La sélection d'artefacts, les programmes de migration de base de données et les fichiers statiques
de passerelle utilisent cette table résolue. Un fichier de stack invalide arrête le build.

Enregistrez le répertoire contenant la configuration de l'écosystème. Le builder
clone l'ensemble du dépôt au commit sélectionné et lit cette configuration
depuis son chemin enregistré. À partir de là, il recherche le fichier `pnpm-lock.yaml` commité
le plus proche en remontant jusqu'à la racine du dépôt. Le répertoire de ce lockfile gère
l'installation des dépendances, les builds de l'espace de travail et les gates. Une configuration imbriquée peut
partager le lockfile du monorepo. Le manifeste enregistre son chemin relatif dans
`project.directory`.

Déclarez `@omnitron-dev/titan` comme dépendance d'exécution (runtime) de chaque application
d'amorçage. Lors de l'empaquetage, le builder résout son point d'entrée public
à l'intérieur du graphe d'application installé. Une dépendance Titan fournie uniquement par un
espace de travail parent échoue à cette vérification avant qu'une archive ne soit écrite.

Compilez à partir de commits propres du projet et du framework avec les lockfiles validés et
leur gestionnaire de paquets épinglé. L'horodatage de build dans un paquet de framework propre correspond
à l'heure du commit ; l'enregistrement de release consigne le moment où le build s'est réellement exécuté. Un export
de sources sans métadonnées Git peut fournir `SOURCE_DATE_EPOCH` en secondes Unix entières
pour l'horodatage du build. La CI compare le SHA-256 de deux archives compilées et
empaquetées indépendamment et vérifie que la modification du contenu d'un fichier ou de la permission d'exécution
modifie l'empreinte.

Des empreintes d'archive identiques identifient les octets livrés. Elles n'identifient pas à elles seules
un processus en cours d'exécution et ne prouvent pas non plus que des dépendances natives compilées pour macOS fonctionneront sous
Linux. Utilisez le reçu de lancement et le runtime de la destination lors de la vérification d'une stack.

### Choisir le stockage de build {#choose-build-storage}

Le builder natif, le catalogue de releases, l'inspection d'artefacts et l'élagage utilisent la
même variable `OMNITRON_RELEASES_DIR`. Sans elle, les releases résident dans
`$OMNITRON_HOME/releases` (par défaut : `~/.omnitron/releases`). Définissez cette variable dans
l'environnement du contrôleur ainsi que de la CLI pour placer les checkouts de sources,
les dépendances de build installées, les journaux et les artefacts sur un disque dédié.

Créez d'abord les répertoires sur un disque de build monté. Par exemple :

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Le répertoire des releases doit être absolu et exister au préalable. Un disque indisponible
fait échouer l'opération ; Omnitron ne crée pas de chemin de montage de remplacement et ne se rabat
pas sur le disque système. Les sorties de build temporaires utilisent un répertoire privé unique
sous la racine temporaire du système d'exploitation (`TMPDIR` sous macOS/Linux, `TEMP`/`TMP` sous Windows).
Chaque processus enfant reçoit ce répertoire privé ; une fin normale, un échec ou une
annulation le supprime. L'arrêt brutal du processus de build peut laisser des données
temporaires sur disque. Gardez une racine temporaire courte lorsque les tests créent des sockets Unix.
`--keep-source` conserve les checkouts de sources, mais pas les fichiers temporaires.

La sélection du stockage appartient à l'hôte. Les surcharges d'environnement par build ne peuvent pas
modifier ces chemins. Changer de répertoire ne migre pas un catalogue existant :
préservez ses artefacts et enregistrements, et coordonnez tout déplacement avec
les builds et déploiements actifs. Un contrôleur en cours d'exécution doit recevoir le même
paramètre via son activation normale et validée.

### Qualifier une copie de travail distincte {#qualify-a-separate-working-copy}

Installez les dépendances dans chaque checkout en utilisant la cible Node et la version de pnpm
épinglées par le projet. Conservez `verifyDepsBeforeRun: error`. Un lien symbolique vers l'intégralité du
`node_modules` d'un autre checkout réutilise également l'état et les liens de l'espace de travail de ce dernier ;
des lockfiles identiques ne suffisent pas à en faire l'installation de ce checkout.
Partagez plutôt le [store adressable par contenu](https://pnpm.io/symlinked-node-modules-structure)
du gestionnaire de paquets. Sur un checkout vierge, exécutez normalement les vérifications déclarées du projet :

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Utilisez `--offline` pour l'installation lorsque le store contient déjà tous les paquets
requis. Un paquet manquant constitue un prérequis non satisfait. Conservez le lockfile, les vérifications
d'intégrité des archives et les scripts de build autorisés intacts. Exécuter directement un binaire de test
sous-jacent peut aider à diagnostiquer un échec, mais ne prouve pas que le point d'entrée normal du
gestionnaire de paquets a réussi. Les dépendances natives doivent correspondre à la version de Node,
au système d'exploitation et à l'architecture sélectionnés.

Les vérifications de la copie de travail couvrent les fichiers présents lors de cette exécution. Forcément pour une release,
commitez les sources souhaitées et utilisez le builder existant. Il crée de nouveaux clones,
installe depuis le lockfile figé et enregistre les gates et artefacts déclarés.
Pour les archives de framework vendored, fournissez leur révision source complète ainsi qu'un dépôt local
la contenant ; le builder reproduit et vérifie leurs octets.
La reproduction exécute le `pnpm run build` déclaré par le framework, y compris toutes les
étapes auxiliaires de génération et de déclaration, avec les lectures du cache Turbo désactivées. Elle ne lui
substitue pas une liste partielle de tâches. Le résultat doit correspondre au SHA-512 de chaque
archive commitée avant l'installation de l'application ou l'exécution des gates.
Un dépôt Git local est une source prise en charge et ne nécessite pas de push.

Les builds actuels des paquets SDK résolvent le compilateur depuis le lockfile de l'espace de travail. Pour
un SDK historique, conservez les outils de build requis par cette révision dans le `PATH` du builder
isolé. Si ses scripts de build appellent `npx`, incluez la CLI npm fournie
avec la distribution Node.js épinglée. Exécutez le build déclaré du paquet dans la
même image, avec le même `PATH` et la même politique réseau, avant de qualifier la release
complète. Le reçu du build complet identifie les artefacts résultants.

Un répertoire de contrôleur isolé maintient les enregistrements et sorties de qualification hors
du registre d'un contrôleur en cours d'exécution. Créez un nouveau répertoire pour la tentative,
laissez son démon arrêté et utilisez le même répertoire pour les deux commandes :

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Enregistrez le répertoire contenant `omnitron.config.ts`, qui peut être imbriqué dans un
monorepo. Déclarez les gates via `omnitron.release.gates` dans le `package.json` de l'espace de travail
ou son fichier `scripts/gates.mjs` existant, jamais les deux. Sans aucun des deux,
le manifeste enregistre `not-run` ; un artefact ne prouve pas que les tests ont réussi.
`OMNITRON_HOME` isole l'état du contrôleur, pas les bases de données de test, les ports d'application
ni les services externes. Configurez-les séparément pour les vérifications du projet.

### Préserver la sémantique de résolution du gestionnaire de paquets {#keep-package-manager-resolution-semantics}

Une release vérifiée préserve le graphe de dépendances de production installé à partir de son fichier de verrouillage figé. La réutilisation de build hache les règles de surcharge pnpm effectives, leur ordre ainsi que le contenu des archives de surcharge locales. Les fichiers qualifiés par version, les alias, les sélecteurs spécifiques à un parent et les suppressions de dépendances participent donc à la même identité de build sans être convertis vers les règles d'un autre gestionnaire de paquets. La modification des octets d'une archive au même chemin invalide la réutilisation ; un checkout identique à un autre chemin temporaire ne l'invalide pas. Les archives de surcharge locales doivent rester à l'intérieur de l'espace de travail sélectionné et conserver leurs octets vérifiés.

Un paquet source installable avec npm constitue une sortie différente. Ses formes de surcharge prises en charge sont plus restreintes. En particulier, la syntaxe `parent>child` de pnpm cible un enfant direct, tandis qu'une surcharge imbriquée npm affecte également les descendants plus profonds. Omnitron refuse toute conversion non prise en charge plutôt que d'en élargir la portée. Les archives locales qualifiées par version requièrent également le chemin de release vérifié :

```bash
omnitron release build <project>
```

Cette opération empaquette le graphe installé vérifié pour la cible sélectionnée. Elle n'assouplit ni les contrôles sur les sources, le fichier de verrouillage ou les archives, ni les contrôles d'admission à l'exécution. Consultez la [sémantique des surcharges pnpm](https://pnpm.io/settings/dependency-resolution#overrides) et la [sémantique des surcharges des paquets npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) natives.

### Séparer l'identité du dépôt des identifiants {#keep-repository-identity-separate-from-credentials}

Les adresses de dépôt deviennent des données publiques de provenance de build dans la CLI, la Console et les manifestes exportés. Utilisez un assistant d'identifiants Git ou un agent SSH pour l'authentification. Les builds de release rejettent les URL distantes contenant des informations utilisateur HTTP, des mots de passe, des paramètres de requête ou des fragments avant même de cloner ou d'enregistrer ces adresses. Les noms d'utilisateur SSH ordinaires et les chemins de dépôt locaux restent pris en charge.

Un manifeste existant non sécurisé ou mal formé est signalé comme **manifeste invalide**, accompagné d'un motif de refus sûr ; il n'est pas présenté comme un build inachevé. Le catalogue retient ses métadonnées brutes, y compris les manifestes producteurs embarqués. L'admission vérifie ces mêmes identités sans modifier leurs octets épinglés. Restaurez un manifeste d'origine vérifié ou créez une nouvelle release avec une adresse distante sans identifiants ; la modification d'un manifeste sélectionné invalide son condensat.

### Opérations indépendantes par projet {#independent-project-operations}

Une équipe projet peut soumettre un build au contrôleur depuis la CLI ou via **Releases → Build** dans la Console. Les deux soumettent la demande au même service Netron. L'identifiant de tâche retourné identifie le travail d'un client à l'autre. La fermeture du client laisse la tâche sous la supervision du contrôleur.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Exécutez `omnitron --json release preflight` pour inspecter les outils installés, les emplacements de build disponibles et la prise en charge de la publication. La boîte de dialogue de build de la Console lit les mêmes capacités et respecte les contrôleurs plus anciens dotés d'un seul générateur exclusif. Différents projets peuvent exécuter des builds simultanément. Une soumission en double est refusée avec l'identifiant de la tâche existante. Utilisez cet identifiant pour suivre ou annuler la tâche. Le contrôleur démarre jusqu'à deux builds par défaut, ou un seul sur une machine de build mono-CPU. Définissez `releaseBuildConcurrency` dans la configuration de l'instance pour l'adapter à la capacité CPU, mémoire, disque et de services de test. Les projets suivants attendent dans l'ordre de soumission. L'annulation d'une tâche en file d'attente la supprime avant son installation ou son exécution. Chaque tâche en cours dispose de son propre répertoire source, de ses journaux, de ses groupes de processus et de son signal d'annulation.

Les tâches en file d'attente et en cours d'exécution apparaissent dans la vue **Releases** du projet. L'espace de travail global affiche les tâches actives sur l'ensemble des projets. Les opérateurs peuvent annuler une tâche. Les observateurs peuvent suivre sa progression. Les surcharges d'environnement requièrent un accès administrateur. L'historique des tâches conserve les noms des variables d'environnement et omet leurs valeurs. Après un redémarrage du contrôleur, un manifeste final permet de récupérer le résultat. Une tâche incomplète est identifiée comme interrompue et reste consultable pour inspection. Utilisez une nouvelle soumission pour la relancer.

#### Déployer une release qualifiée {#deploy-a-qualified-release}

Effectuez le build sur une machine correspondant à la cible d'exécution, y compris l'exécutable Node, l'ABI et la libc. Le point d'entrée au premier plan `release build` prend en charge les environnements CI isolés dépourvus de contrôleur actif. Un dépôt de releases partagé compatible S3 configuré achemine les releases qualifiées entre un environnement de build et un contrôleur. L'index est publié une fois que tous les octets ont été reçus. Les émetteurs actuels adressent chaque charge utile par son SHA-256 et valident un index au format 2 à l'aide d'un PUT S3 conditionnel. Des éditeurs concurrents publiant des builds différents sous un même identifiant ne peuvent pas écraser la charge utile gagnante. Les mesures concurrentes d'un même build sont fusionnées avec l'index courant. Les lecteurs vérifient chaque charge utile et le manifeste avant d'installer la release.

Mettez à niveau les contrôleurs qui publient vers un dépôt partagé ou qui en téléchargent des données avant d'activer les écritures au format 2. Les lecteurs actuels acceptent également le format 1. Un ancien index inchangé reste au format 1. La mise à jour de son contenu ou le lancement d'une réparation publie un instantané vérifié au format 2. Les applications déjà installées utilisent leur sélection locale. Le point de terminaison S3 doit prendre en charge les requêtes PUT conditionnelles et les ETag forts.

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

**Releases → Build a release** propose l'option **Publish verified build to shared store** lorsque le contrôleur annonce une destination configurée. Les deux clients soumettent la même tâche. La publication démarre une fois que tous les jalons de validation ont réussi et que les artefacts demandés sont construits. Le reçu final inclut le SHA-256 de l'index. Si un contrôleur perd la réponse, inspectez la tâche et utilisez `release push <id>` pour réconcilier le build terminé. Un environnement de build isolé peut toujours exécuter un build au premier plan et publier son répertoire vérifié avec `release push` depuis une machine configurée.

**Releases → Deploy** et la boîte de dialogue de release de la pile acceptent une sélection dans le catalogue ou un identifiant de release exact. La vérification initiale est en lecture seule. **Fetch and verify** transfère une release manquante dans le catalogue du contrôleur et répète l'admission sur la cible. La préparation met également en scène les archives installées pour une pile locale. Les opérateurs sur différentes piles demandant la même release manquante partagent le téléchargement. Un répertoire local incomplet reste intact pour investigation. Un appel explicite à `stack start --release` peut récupérer la release directement depuis le dépôt configuré. La reprise automatique utilise la sélection installée.

Lors d'un démarrage, la CLI interactive et la Console affichent en temps réel l'évolution des observations des nœuds et des applications pour le projet, la pile et la release sélectionnés. La boîte de dialogue permet d'ouvrir la pile pendant que l'exécution se poursuit. Un transfert terminé ou un flux de progression indisponible ne clôture pas le démarrage. Après le déploiement, inspectez les reçus de lancement et l'état de disponibilité des applications. Le retour arrière utilise la release vérifiée précédente via les mêmes opérations d'admission et de démarrage. Vérifiez la compatibilité de la base de données et conservez un point de récupération propre à la pile lorsqu'une migration modifie des données persistantes.

Les emplacements de build et les baux de déploiement protègent des ressources distinctes. Sur des nœuds disjoints, les projets se déploient indépendamment. Les déploiements immuables attendent jusqu'à cinq minutes la libération d'un nœud partagé par un rédacteur identifié. Définissez `settings.deploymentLeaseWaitSeconds` entre 0 et 1800 dans la déclaration de la pile. La valeur zéro signale immédiatement la contention. `stack progress` et la vue de déploiement de la Console affichent le nœud occupé ainsi que la pile qui le détient. Les autres nœuds acquis sont libérés pendant l'attente. Un nouveau contrôle d'admission précède la première mutation après une contention. Une commande distante non résolue nécessite une inspection. Tous les nœuds cibles doivent être joignables pour acquérir leurs baux lors d'un déploiement immuable.

La conception du plan de contrôle décrit les limites de propriété et les scénarios de panne pour les hôtes partagés. [Audit et conception du déploiement multi-projets](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecter la provenance des migrations {#inspect-migration-provenance}

Un artefact d'application enregistre son paquet Git propriétaire dans `artifacts[].packageSource`. La table de correspondance `migrations` identifie les fichiers de migration suivis ; `migrationPrograms` identifie les modules d'entrée explicitement déclarés, y compris les registres dont le nom de fichier ne contient pas `migrations`.

Chaque entrée déclarée enregistre le chemin source, le blob Git et le SHA-256, ainsi que le chemin compilé et le SHA-256 issus de la fermeture empaquetée réelle. Le constructeur utilise la même propriété de base de données et les mêmes surcharges de pile que le déploiement. Avec `--for <stack>`, il enregistre les déclarations de cette pile. Sans pile sélectionnée, il combine les piles configurées et refuse les liaisons conflictuelles. Il vérifie les fichiers physiques et les octets sources validés dans Git sans évaluer le code de l'application ni celui des migrations.

La provenance d'un programme ne prouve pas quelles migrations ont été exécutées dans une base de données et ne dresse pas non plus l'inventaire de chaque fichier source importé. Un registre peut évoluer lors de l'ajout d'une migration ; son empreinte est distincte de la table immuable des fichiers de migration. Le moteur d'exécution partagé Kysera reste chargé de comparer les corps des migrations appliquées avec l'historique de la base de données. Les applications importées conservent les enregistrements du producteur. Des enregistrements manquants dans un artefact plus ancien signifient **inconnu**, et une table de fichiers de migration vide ne prouve pas l'absence de programmes de migration.

### Inspecter une archive sans l'exécuter {#inspect-an-archive-without-running-it}

Utilisez le point d'entrée public `@omnitron-dev/omnitron/release-archive` lorsque vos outils doivent inspecter hors ligne des modules compilés, des binaires natifs ou des ressources statiques :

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

Obtenez `trustedManifestSha256` à partir de la sélection de release examinée, indépendamment du dépôt inspecté. Le résultat inclut l'artefact consommateur, son producteur et sa cible d'origine, la fermeture vérifiée, ainsi que la taille et le SHA-256 de chaque fichier demandé. Le dépôt par défaut peut être remplacé avec `releasesRoot`.

L'inspection réutilise le chargement de la release, l'extraction bornée et la vérification complète de la fermeture. Elle accepte une cible différente de la machine d'inspection et n'importe jamais de code applicatif, ne démarre aucun propriétaire d'exécution et n'enregistre aucune installation. Les fichiers demandés doivent être des membres réguliers physiques. Le hachage est effectué en flux continu ; `includeContents` active l'inclusion du contenu dans la limite de 4 Mio par fichier et 16 Mio par requête. Jusqu'à 64 fichiers peuvent être demandés, en plus du point d'entrée de lancement. Les copies temporaires privées sont supprimées en cas de succès comme d'échec. Les limites de ressources existantes du vérificateur d'arborescence complète restent applicables.

Cela prouve l'intégrité par rapport au manifeste de confiance, mais pas l'autorisation de déploiement, le passage des jalons de release, le comportement de l'application ni la sûreté des migrations. Une archive héritée dépourvue de point de lancement compilé, de fermeture ou de cible enregistrés est refusée. Le chargeur partagé vérifie toutes les archives de la release sélectionnée, de sorte qu'un artefact frère absent ou corrompu entraîne également le refus de l'inspection.

### Faire correspondre la cible d'exécution {#match-the-execution-target}

Une archive d'application vérifiée contient son code compilé, ses dépendances de production, les paquets optionnels installés et les dépendances paires (*peers*) résolues. Compilez-la avec le système d'exploitation, l'architecture, le binaire Node et la libc cibles. `omnitron release show <release>` et **Releases → Built with** affichent la cible. Les manifestes plus anciens affichent *Target not recorded*. La sortie JSON inclut également l'empreinte de l'exécutable Node.

L'application possède son SDK complet et son adaptateur d'amorçage (*bootstrap*). L'installation locale et l'installation distante préservent le même graphe de dépendances archivé : les octets des paquets, les dépendances paires, les dépendances optionnelles et les identités de modules restent ceux admis lors de la compilation. Un propriétaire mis à jour indépendamment fournit la supervision des processus et l'exécutable Node exact ; il ne remplace pas les paquets Titan ou Omnitron de l'application. Le commit du SDK de l'application et le commit du propriétaire sont des identités distinctes et peuvent différer.

Les deux chemins utilisent la même extraction d'archive bornée et la même vérification de fermeture. Avant l'exécution, ils vérifient l'empreinte et la taille de l'archive, le point d'entrée de lancement compilé, le graphe de paquets privés, la charge utile complète, la cible et les options Node autorisées. La livraison vérifiée s'exécute hors ligne, sans installer de dépendances ni relier le graphe. Toute discordance refuse l'opération en indiquant sa cause ; recompilez pour la cible requise ou réparez l'entrée déclarée plutôt que de modifier une archive installée.

L'admission distante et la livraison vérifiée utilisent la même sonde native authentifiée du propriétaire. Elle vérifie le superviseur enregistré, le processus actif, le runtime scellé et le protocole d'exécution résident privé Netron 1. La sonde mesure la cible avec l'exécutable Node réel du propriétaire, indépendamment du contrôleur et du shell de connexion SSH. L'admission compare la plateforme, l'architecture, la version de Node, l'ABI native, le SHA-256 de l'exécutable et la libc par rapport au producteur de chaque artefact. Un commit de framework correspondant ne peut pas remplacer cette preuve ; des commits de framework différents sont valides.

Le backend récepteur fournit l'extracteur à partir de son runtime attesté ; le propriétaire fournit la liaison d'exécution. L'identifiant du propriétaire, le PID et l'époque du contrôleur sont vérifiés avant la livraison, l'enregistrement et le démarrage. Un protocole inconnu, un démon couplé ou une autorisation modifiée refuse l'opération. Ces vérifications préservent les exigences existantes en matière de rôle et d'isolement (*fencing*) des destinataires ; elles ne constituent pas une transaction entre nœuds. Un propriétaire plus ancien peut exécuter le propre SDK compatible de son application sans revendiquer les capacités plus récentes de reçu de lancement.

Le paramètre optionnel `NODE_OPTIONS=--max-old-space-size=<MiB>` doit correspondre à la valeur enregistrée dans l'archive. Les chemins de modules, chargeurs et préchargements supplémentaires ne peuvent pas être attestés. Après le démarrage, le propriétaire vérifie le point d'entrée de l'application, le runtime et l'arborescence de fichiers installée. Le reçu de lancement permet à la CLI et à la Console de distinguer l'historique de livraison de la release qu'un processus exécute réellement.

### Interpréter un démarrage distant après une réponse perdue {#remote-start-evidence}

Une connexion interrompue laisse deux questions distinctes. Le nœud récepteur a-t-il démarré l'application ? Le contrôleur peut-il confirmer quelle release est en cours d'exécution ? Vérifiez le reçu de lancement du récepteur, le nombre d'applications en ligne et la santé des applications avant de répéter un démarrage.

Le contrôleur peut lire le diagnostic délimité du récepteur après la perte d'une réponse SSH. Il distingue un résultat en attente, un délai d'expiration, une connexion au démon perdue et une configuration modifiée. Un démarrage partiel peut inclure le nombre d'applications en ligne. La sortie brute de la CLI reste sur le nœud récepteur.

Le provisionnement peut attendre jusqu'à deux minutes lorsque les seules vérifications inachevées sont les premières sondes de santé Docker. Il vérifie les mêmes identités de conteneurs et le résultat complet du provisionnement avant l'installation de l'application.

### Épingler une pile locale {#pin-a-local-stack}

Une pile locale peut garder son code applicatif séparé de la copie de travail du développeur. Sa release sélectionnée identifie l'archive et le manifeste utilisés pour les futurs démarrages. La configuration du projet enregistré continue de fournir ses répertoires de travail, son environnement, les emplacements de données et l'infrastructure. Une pile qui n'a jamais sélectionné de release continue de démarrer à partir de son arbre de travail.

L'admission compare les entrées sources de la configuration avec le commit de la release. Les imports relatifs peuvent atteindre des configurations sœurs ou des fichiers partagés n'importe où dans le même dépôt ; ces fichiers et les répertoires de configuration livrés participent à la vérification. Un lien symbolique utilisé et sa cible résolue y participent tous les deux : modifier uniquement le lien ne peut pas sélectionner silencieusement une autre configuration dont les octets actuels sont identiques. Chaque lien utilisé doit être suivi, y compris les liens dans les chemins de répertoires ; sa cible résolue doit rester à l'intérieur du même dépôt et ne peut pas être une entrée source ignorée. Les mêmes règles s'appliquent aux liens utilisés par les fichiers de configuration livrés. Les liens non suivis ou s'échappant du dépôt, les cibles ignorées, le code importé hors du dépôt et les sources à l'intérieur d'un sous-module Git dépourvu de sa propre liaison vérifiée entraînent le refus de l'admission.

Une erreur d'inventaire des entrées arrête la préparation ; elle ne réduit pas silencieusement l'ensemble des fichiers vérifiés. Les fichiers d'exécution ordinaires ignorés, tels que les secrets locaux à la machine lus explicitement par la configuration, restent des entrées d'exécution dont les octets ne sont pas vérifiés par rapport au commit de la release. Cette exception ne rend admissibles ni le code importé ignoré ni la cible ignorée d'un lien symbolique utilisé. Un reçu de source n'atteste pas chaque fichier ou service externe qu'un code de configuration de confiance peut lire.

1. Compilez la release du projet pour la cible d'exécution locale. Chaque application nécessite un point d'entrée empaqueté et un graphe complet de dépendances de production. Les applications d'amorçage doivent résoudre leur propre adaptateur Titan et Omnitron compatible. Par défaut, l'amorçage empaqueté est `dist/bootstrap.js`. Définissez `releaseEntry` sur l'application pour sélectionner un autre fichier JavaScript compilé à l'intérieur de son paquet.
2. Exécutez `omnitron --json stack prepare-release <project> <stack> <release>`. La préparation vérifie les archives et les dépose dans un répertoire privé. Elle peut s'exécuter pendant que la pile sert du trafic. Une préparation réussie peut signaler `prepared: true`, `ok: false`, `state: "requires-stop"`. Les fichiers sont prêts, mais les applications actives utilisent encore l'ancien code. Pour une pile locale à propriétaire indépendant, `declarations: "refresh-required"` signifie que le contrôleur a besoin des déclarations de ce candidat spécifique avant de pouvoir examiner la préservation. Un administrateur exécute `omnitron topology refresh <project> <stack> --release <release>` pendant que le déploiement actuel sert le trafic. Inspectez tout échec de capture par application. Vérifiez de nouveau l'admission et exécutez `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` pour passer en revue les ressources réelles avant de planifier l'arrêt. Un placement nécessitant un arrêt continue de signaler cet état.
3. Enregistrez la sélection actuelle à partir de `omnitron --json stack status <project> <stack>` et convenez d'une fenêtre de maintenance applicative. Pour maintenir en marche les bases de données et autres conteneurs de la pile, examinez `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, puis exécutez le même mode avec `--review <digest>`. Cela arrête les applications, désactive la reprise automatique et préserve la propriété de l'infrastructure ainsi que la release sélectionnée. Confirmez chaque reçu d'arrêt avant de continuer. N'omettez `--keep-infrastructure` que lorsque le plan examiné inclut la suppression de conteneurs. Conservez la release précédente ou l'arbre de travail disponible pour la récupération.
4. Exécutez `omnitron stack start <project> <stack> --release <release>`. Vérifiez la disponibilité des applications et les contrôles de santé spécifiques aux sources. Un démarrage ultérieur simple, y compris la récupération du contrôleur, sélectionne le même manifeste. Les rechargements de projet préservent l'entrée de release physique.

Le contrôleur stocke l'identifiant sélectionné et le SHA-256 du manifeste dans SQLite. Le propriétaire maintient les applications isolées (*fenced*) pendant que leurs définitions changent. Si le propriétaire perd un accusé de réception pendant le basculement, inspectez la pile avant d'émettre un démarrage explicite pour terminer l'opération. Un contenu de release modifié ou manquant bloque le lancement.

Avant de tester la récupération après un plantage du contrôleur, vérifiez que `execution.recovery.status` vaut `ready` pour la nouvelle génération. Arrêter ou démarrer une application invalide le certificat précédent. Un plantage avant le certificat suivant laisse le propriétaire résident servir ses applications et le superviseur en attente de réconciliation. Consultez [Récupération après un plantage du backend](./backend-handoff.md#recovery-after-a-backend-crash).

Pour revenir en arrière, confirmez que les applications concernées sont arrêtées et exécutez la même commande de démarrage avec l'identifiant de la release précédente. Si la source d'origine était l'arbre de travail, utilisez `omnitron stack start <project> <stack> --working-tree`. Ce choix affecte les redémarrages ultérieurs. Les migrations de base de données, les écritures externes et les événements survenus pendant l'indisponibilité nécessitent leur propre plan de compatibilité et de récupération. Un retour en arrière du code ne restaure pas ces données.

Un épinglage local nécessite un propriétaire d'exécution indépendant connecté sous macOS ou Linux ainsi que l'empreinte de l'exécutable Node enregistrée au moment de la compilation. Une allocation détenue par un autre contrôleur reçoit sa release de ce contrôleur. Une passerelle locale servant un répertoire statique mutable de l'arbre de travail ne peut pas utiliser cette sélection de release. Une application reposant sur un script ou un lien symbolique en dehors de l'archive doit empaqueter cette dépendance avant de pouvoir être épinglée.

### Modifier les applications d'une pile locale {#changing-a-local-stacks-applications}

Appliquez la même préparation de version, le même arrêt vérifié et le même démarrage explicite lorsqu'une pile locale ajoute ou supprime des applications. Une pile de développement non épinglée utilise le même contrat de propriétaire avec sa configuration enregistrée. Le propriétaire doit annoncer `stoppedStackReconciliation@1`. La commande CLI `stack prepare-release` et l'admission de version de la Console indiquent quels enregistrements conservés seront retirés. Un propriétaire plus ancien signale la mise à niveau du propriétaire requise avant que la version sélectionnée ne change.

1. Conservez la configuration, la version et le plan de récupération de données précédents. Préparez la nouvelle configuration et la nouvelle version, y compris les archives productrices complètes pour toutes les applications importées. Le hachage du script d'un worker partagé ne suffit pas à lui seul à épingler le SDK qu'il importe.
2. Vérifiez et menez à terme l'arrêt de **l'ensemble de l'ancienne pile**. Son inventaire conservé inclut les applications déjà supprimées de la configuration cible. Utilisez `--keep-infrastructure` lorsque ses bases de données et autres conteneurs doivent rester en place.
3. Démarrez explicitement la nouvelle version. Le propriétaire vérifie les générations arrêtées exactes, supprime les surveillances de sources obsolètes, met à jour les définitions conservées et retire les enregistrements hors du graphe cible. Il admet ensuite le démarrage normal ordonné par les dépendances. Les journaux, les artefacts et l'infrastructure sont préservés.
4. Vérifiez la version observée et l'état de santé de chaque application. Après une interruption du contrôleur, inspectez l'état réel du propriétaire et relancez explicitement le démarrage sélectionné. La récupération à froid lit la même sélection SQLite. Le démarrage initial et la reprise automatique ne suppriment jamais d'eux-mêmes les applications conservées.

Pour effectuer un retour arrière, arrêtez la pile actuelle, restaurez la configuration précédente et sélectionnez explicitement sa version antérieure. Les enregistrements précédemment retirés sont recréés à partir de ces artefacts scellés d'origine. Un plan obsolète, une sortie de processus non confirmée, une opération inachevée ou un échec d'écriture durable bloque la transition ; cela n'est pas considéré comme une suppression réussie.

Une pile de développement distincte peut alors fournir le HMR tandis qu'une pile de services partagés conserve son graphe producteur scellé. La scission d'une pile mixte existante nécessite toujours un arrêt vérifié de toutes les applications appartenant à cette ancienne pile. Cela ne fournit pas d'arrêt public persistant ni de sélection de source par application, et ne rend pas sûr le basculement de toute une pile sans examiner les services partagés qu'il affecte.

### Mode développement et version sélectionnée {#development-mode-and-a-selected-release}

Une pile locale peut exécuter soit son arborescence de travail enregistrée, soit une version sélectionnée. Un hôte local, un dépôt de projet utilisé comme `cwd` et `watch: true` n'impliquent pas que le code en cours d'exécution provient de ce dépôt local. Inspectez l'identité de version observée et le point d'entrée de chaque application. Un serveur web statique empaqueté n'exécute pas Vite et ne fournit pas de HMR ; modifier le dépôt local ne peut pas mettre à jour ce serveur.

La sélection persistante actuelle s'applique à **toute la pile**. `stack start --working-tree` modifie les lancements ultérieurs pour toutes ses applications et nécessite un arrêt vérifié de cette pile. `project reread` préserve une version sélectionnée. Il n'existe actuellement aucun basculement durable par application entre le code de l'arborescence de travail et celui d'une version. Ne remplacez pas une charge utile installée et ne redéfinissez pas une entrée de propriétaire en privé pour en simuler un : cela contourne la sélection et risque d'être perdu lors d'une récupération.

Une transition fiable par application nécessite la même sélection de source persistée au démarrage, lors de la relecture et dans les diagnostics, ainsi qu'une transition de propriétaire limitée aux applications sélectionnées. Elle doit préserver les identités des autres processus, survivre à une interruption du contrôleur et conserver la source précédente pour un retour arrière. Tant que ce contrat n'est pas implémenté et qualifié, une pile contenant des services scientifiques ou de production partagés ne doit pas être basculée en mode développement pour corriger un problème frontend.

### Utiliser une application d'un autre projet {#use-an-application-from-another-project}

Un consommateur peut épingler une application issue d'une version productrice compilée indépendamment. La version productrice doit déjà exister dans le magasin de versions du contrôleur. Obtenez son identifiant et son `manifestSha256` exact avec `omnitron --json release show <release-id>` ; Console affiche la même empreinte sous **Versions → Compilé avec → Manifeste SHA-256**. Enregistrez ces deux valeurs dans la configuration du consommateur :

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

Compilez le consommateur à l'aide de la commande habituelle `omnitron release build`. Elle vérifie les portes de validation du producteur, la taille et l'empreinte de l'archive, le point d'entrée figé, la source du paquet et la cible d'exécution. Une ancienne archive dépourvue de ces enregistrements ne peut pas être importée. Un alias consommateur modifie le nom de l'application dans sa pile ; il ne recompile pas l'archive et ne remplace pas le SDK du producteur. Le consommateur embarque les octets exacts du manifeste producteur ainsi que son archive, de sorte qu'il reste autonome si la version productrice autonome est ultérieurement supprimée du magasin. Les importations imbriquées préservent chaque référence de producteur et ses résultats de validation indépendants.

Dans **Versions → Artefacts**, dépliez la source d'une application pour consulter son dépôt et son commit producteur, son commit SDK, sa cible et sa chaîne de manifestes. Les sorties texte et JSON de la CLI affichent la même origine par application. Les champs source de premier niveau du consommateur continuent de décrire sa propre compilation. Il s'agit d'entrées de compilation enregistrées ; les observations de lancement actuelles restent dans **État du déploiement**.

Les applications importées utilisent actuellement l'installation de version **locale** vérifiée. Préparez et sélectionnez la version du consommateur comme décrit ci-dessus. L'exécutable Node, l'ABI et la plateforme du producteur doivent correspondre au propriétaire d'exécution local, et son propre adaptateur ainsi que ses dépendances doivent rester à l'intérieur de l'archive. Son répertoire de travail par défaut est le paquet installé. Un `cwd` explicite peut désigner des données mutables externes, mais ne doit pas réintroduire du code d'exécution ou des dépendances issus d'un dépôt de développement local. Une entrée `releaseFrom` ne peut pas non plus surcharger `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ni activer un observateur de fichiers.

La préparation vérifie le code sans exécuter l'amorçage du producteur. Les détails des prérequis et de la topologie restent inconnus tant que sa déclaration n'est pas disponible via le cycle de vie normal de l'application ; une importation non résolue est signalée explicitement. Lors du remplacement d'une version sélectionnée, les vérifications de migration comparent le paquet producteur réel et ses fichiers de migration existants. Une provenance précédente manquante ou des migrations appliquées modifiées bloquent la mise à jour.

Le déploiement à distance d'une application importée est refusé avant toute modification du provisionnement ou de l'enregistrement. Il nécessite des déclarations de déploiement capturées par le producteur et un propriétaire distant compatible ; une importation locale ne confère pas ces capacités. Des propriétaires locaux plus anciens peuvent exécuter le paquet vérifié tout en ne signalant aucun reçu de lancement. La version sélectionnée et les fichiers inspectés restent des preuves utiles, mais aucun des deux n'est présenté comme une identité de processus actuelle confirmée.

### Monter un artefact de version dans un service Docker local {#mount-a-release-artifact-in-a-local-docker-service}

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

Déclarez `web` dans `apps`. Définissez `enabled: false` lorsque la passerelle sert ses fichiers et que la pile ne doit démarrer aucun processus web. Le générateur de versions inclut l'artefact référencé, vérifie la déclaration de montage et enregistre tous les programmes de migration déclarés. La compilation de la première version du consommateur ne nécessite aucune pile en cours d'exécution ni aucune installation de consommateur existante.

Avant de démarrer la pile, préparez et sélectionnez la version du consommateur. Omnitron vérifie la charge utile installée et monte son répertoire en lecture seule dans `target`. Le diagnostic de la pile dans la CLI et dans Console indique le nom de l'application, du service et de la cible toujours en attente de sélection. La topologie peut afficher le service déclaré avant que son artefact ne soit installé.

### Lire l'origine de l'application en cours d'exécution {#read-the-executing-applications-origin}

Une application empaquetée peut utiliser le point d'entrée public `@omnitron-dev/omnitron/runtime` pour associer ses sorties durables aux octets admis pour son lancement. L'amorçage normal d'Omnitron fournit `RUNTIME_CONTEXT` via l'injection de dépendances Titan avant l'initialisation des fournisseurs immédiats. Cela n'ajoute aucune dépendance envers Omnitron dans Titan lui-même.

`InstalledRuntimeContext` possède deux états explicites :

| État | Signification | Comportement de l'application |
| --- | --- | --- |
| `verified` | Le point d'entrée compilé, la charge utile installée, la liaison SDK, l'exécutable Node et les options autorisées correspondent au reçu d'installation privé. | Enregistrez l'identité du producteur et du consommateur avec les nouvelles sorties. |
| `unavailable` | Le développement ou une installation héritée ne dispose d'aucun contrat d'origine compatible. | Signalez une provenance inconnue ou refusez toute opération qui l'exige. |

Des métadonnées malformées, une charge utile modifiée ou un environnement d'exécution incompatible lèvent une exception `RuntimeOriginVerificationError`. Ces échecs ne deviennent jamais un contexte indisponible. Les processus enfants d'amorçage vérifiés doivent charger les modules compilés depuis la même installation contrôlée. Le développement sur l'arborescence de travail conserve son chemin de chargement habituel.

Le contexte vérifié contient `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` et `observedAt`. Les artefacts importés conservent la version, le manifeste, l'archive, le commit de projet et le commit SDK du producteur d'origine. Le consommateur enregistre séparément la version sélectionnée et l'alias de l'application. La préparation locale et la génération de reçu distant utilisent le même mappage d'origine. Lorsqu'un propriétaire compatible vérifie une liaison consommateur, la CLI et Console regroupent ses applications sous cette version sélectionnée et conservent chaque producteur d'origine dans les preuves dépliées. Des producteurs différents au sein d'une même version consommateur ne sont donc pas confondus avec des déploiements conflictuels. Des preuves consommateur manquantes ou malformées ne deviennent jamais une sélection confirmée ; les anciens reçus de lancement conservent leur signification d'origine. Les importations à distance restent soumises aux restrictions de déploiement décrites ci-dessus.

`ownerAttestation` vaut explicitement `null` : la vérification de la charge utile au démarrage ne constitue pas un reçu de lancement du propriétaire de processus ni une vérification continue de la mémoire en cours d'exécution. Un propriétaire plus ancien peut exécuter l'application sans que son identité de lancement soit signalée. Le SDK de l'application ne peut pas ajouter de capacités de propriétaire non prises en charge.

Pour un script compilé autonome, appelez `verifyInstalledRuntime(new URL(import.meta.url))` avant de commencer le travail. Cela vérifie le point d'entrée réel du script ; les variables d'environnement, le HEAD Git d'un dépôt source local et une version de paquet ne peuvent pas s'y substituer. Les DTO côté navigateur peuvent utiliser `ArtifactIdentity`, `assertArtifactIdentity` et `parseArtifactIdentity` depuis `@omnitron-dev/omnitron/runtime/identity` sans importer d'API de système de fichiers ni de processus. L'analyse syntaxique valide les six champs d'identité ; elle n'admet pas un artefact et ne prouve pas qu'un appelant a fourni des métadonnées véridiques.

Pour un collecteur de données, validez une session d'ingestion avec ce contexte avant d'ouvrir un flux externe, et préservez cette identité de session tout au long du traitement en aval. Ne réétiquetez pas des lignes historiques ni les messages d'un autre producteur avec l'environnement d'exécution de l'agrégateur actuel. Laissez explicitement apparaître l'absence de preuves historiques.

### Empaqueter une version spécifique à un projet {#package-a-project-specific-release}

Utilisez le point d'entrée sans interface `@omnitron-dev/omnitron/release-archive` lorsqu'un projet ajoute son propre manifeste signé ou des artefacts natifs. Remplissez un répertoire de préparation vierge avec les fichiers approuvés, puis générez les empreintes avant d'ajouter votre manifeste.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejette les liens symboliques. Le module d'écriture d'archives prend également en charge les liens relatifs internes pour les graphes de dépendances, trie les entrées, préserve les bits d'exécution et supprime les horodatages du système de fichiers. La création exclusive protège une version existante lorsque deux compilateurs se terminent simultanément.

## Construire et inspecter {#build-and-inspect}

Enregistrez le projet et commitez son fichier `pnpm-lock.yaml`. Le commit de projet
sélectionné détermine la façon dont le contrôleur obtient le framework.

- **Registre de paquets.** Déclarez `@omnitron-dev/omnitron` dans un importateur de
  l'espace de travail. Le contrôleur résout la configuration du registre du projet,
  vérifie les archives d'origine par rapport aux empreintes SHA-512 du fichier de
  verrouillage, contrôle leur commit source commun et vérifie les fichiers de
  paquets installés. Un checkout Omnitron voisin n'est pas nécessaire. Les archives
  doivent contenir un `gitHead` complet ; les paquets plus anciens dépourvus de
  cette preuve ne peuvent pas établir leur commit de framework. Les identifiants
  de registre relèvent de la configuration du gestionnaire de paquets, et non du
  manifeste de version.
- **Archives de framework commitées.** Un espace de travail peut épingler des
  archives tar locales du framework dans Git. Fournissez le commit source exact
  avec `--omni-commit <sha>`. Le générateur de versions compile indépendamment ce
  commit à partir de la source sélectionnée, compare le contenu des paquets avec
  les archives, contrôle leurs empreintes SHA-512 dans le fichier de verrouillage
  et vérifie les fichiers de paquets installés. Aucun fournisseur d'hébergement ni
  nom de branche n'est obligatoire. Un manifeste rédigé par le projet consommateur
  ne peut pas établir l'origine d'un paquet à lui seul.
- **Checkout lié.** Pour le développement du framework, pointez les liens de
  l'espace de travail vers un unique checkout Omnitron. Le contrôleur compile les
  paquets liés à partir de son clone propre. Le mélange de paquets du framework
  liés et issus d'un registre fait échouer le build.

### Lire le résultat du build {#read-the-build-result}

Un manifeste conservé signifie que l'empaquetage est terminé ; cela ne signifie
pas que la version a passé ses vérifications. La CLI et la Console interprètent
les mêmes résultats enregistrés pour les jalons et les artefacts. `release build`
retourne **0** uniquement lorsque toutes les vérifications enregistrées ont réussi
et qu'aucun artefact n'a échoué, **1** en cas d'échec d'une vérification ou d'un
artefact, et **2** lorsque des vérifications sont absentes ou inachevées (y compris
avec `--skip-gates`, en cas d'expiration de délai ou de vérification interrompue).
Un échec prévaut sur les vérifications inachevées. Les signaux et les exceptions
de build antérieures conservent leurs codes de sortie non nuls habituels.

La Console marque un build infructueux comme étant en échec, affiche le motif
précis lié au jalon ou à l'artefact, et conserve son identifiant de version, son
manifeste, ses journaux et ses résultats individuels à des fins de diagnostic. La
réussite des vérifications du build n'autorise pas le déploiement : l'admission de
la destination, de la source, de l'environnement d'exécution, du rôle et du cycle
de vie s'exécute toujours lors de la sélection de la version.

### Choisir une source SDK {#choose-an-sdk-source}

L'emplacement du dépôt et la confiance sont deux aspects distincts. Omnitron
utilise Git plutôt que l'API d'un fournisseur d'hébergement pour inspecter
l'historique des sources. GitHub, GitLab, les serveurs privés, les miroirs et les
dépôts locaux utilisent le même contrat. Le dépôt du paquet officiel est une
valeur par défaut fournie par ses métadonnées, et non une exigence de la plateforme.

Conservez les paramètres par défaut du projet aux côtés de ses jalons de version
existants dans le `package.json` de l'espace de travail :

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

`repository` sélectionne la source SDK effective. `ref` est facultatif : une
référence complète `refs/heads/...` exige que le commit exact appartienne à cette
branche ; une référence complète `refs/tags/...` exige qu'il corresponde à ce tag.
L'omettre n'implique pas `main`. La configuration est lue depuis le commit de projet
sélectionné. La sélection suit un ordre unique : une surcharge de build,
`omnitron.framework` commité, puis les métadonnées de dépôt du paquet du framework
verrouillé. Les paquets hérités sans métadonnées de dépôt utilisent le dépôt
déclaré par le paquet du générateur. Le développement lié utilise son checkout lié,
sauf si une source explicite est sélectionnée. Une configuration explicite invalide
provoque un échec au lieu de sélectionner silencieusement une autre source.

Une surcharge délibérée par build remplace cette sélection :

Via la Console ou via RPC, la sélection d'un autre dépôt SDK ou la fourniture de
toute surcharge d'environnement non vide exige une session administrateur active
et une intention d'audit durable avant le démarrage du build. Les scripts sources
et les paramètres d'environnement pour Git, les gestionnaires de paquets ou les
interpréteurs peuvent exécuter du code en tant qu'utilisateur système du contrôleur.
L'audit enregistre les noms des variables d'environnement, jamais leurs valeurs. Un
objet d'environnement vide ne constitue pas une surcharge. Les opérateurs peuvent
toujours compiler des projets enregistrés à l'aide des paramètres sources commités
et de l'environnement existant du contrôleur. La CLI locale fonctionne avec les
accès existants de l'utilisateur système appelant ; la validation de l'environnement
s'applique néanmoins.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Les intégrations et les formulaires de navigateur peuvent valider la même requête
avec la fonction pure `parseFrameworkSource` issue de
`@omnitron-dev/omnitron/release-source`. Elle retourne le contrat `FrameworkSource`
et rejette les champs inconnus, les références ambiguës et les identifiants ; elle
ne récupère pas de code et n'accorde pas l'autorisation de compiler.

La boîte de dialogue de build de la Console expose les mêmes options sous
**SDK source**. Les builds ordinaires ne nécessitent aucun champ supplémentaire.
La CLI et la Console indiquent le dépôt sélectionné, la référence et le commit
exact dans la progression du build. Les surcharges sont enregistrées avec la
requête de build, et le manifeste résultant conserve le dépôt résolu, le commit
exact ainsi que toute référence requise. La Console désactive les surcharges sans
accès administrateur actif ou lorsqu'un contrôleur plus ancien ne signale pas leur
prise en charge ; ces contrôleurs conservent leur comportement précédent de
sélection de source. Les identifiants doivent rester dans l'agent SSH ou
l'assistant d'identification de Git ; les URL contenant des mots de passe ou des
jetons HTTP sont rejetées avant la journalisation de la requête.

Les téléchargements depuis le registre utilisent la configuration,
l'authentification et le client HTTP propres à pnpm. L'espace de travail propre
sélectionné fournit `pnpm-workspace.yaml` et `.npmrc` ; la configuration utilisateur
fournit les identifiants, y compris les commandes `tokenHelper` réservées à
l'utilisateur. Les registres de portée, les options TLS et les options de proxy
suivent le même ordre de priorité que l'installation figée. La vérification des
téléchargements n'exécute jamais les hooks de cycle de vie des paquets ni ceux de
`.pnpmfile`. Les octets compressés d'origine doivent correspondre au SHA-512 commité
avant que leur contenu ne puisse établir l'identité du paquet.

Exécutez le contrôleur dans un environnement ordinaire sans redirection de dépôt ou
d'objets Git telle que `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. La vérification des
sources refuse ces surcharges car elles peuvent modifier le dépôt inspecté.
L'exécuteur de versions hérite des clés de l'environnement ambiant. Une requête de
registre interne nécessitant la suppression d'une clé est refusée avant le
démarrage d'un worker ; un environnement partiel n'est pas traité comme un
environnement de processus isolé. Les assistants d'identification Git et la
configuration SSH restent disponibles.

### Construire à partir de sources locales {#build-from-local-sources}

Le checkout Git local du projet enregistré fournit son commit sélectionné ; un
service d'hébergement de projet joignable n'est pas requis pour cloner ces entrées
locales. Utilisez explicitement un dépôt SDK local lorsque son commit n'est
disponible que sur la machine de build :

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Le générateur crée toujours des clones propres, effectue l'installation figée et
les jalons déclarés, et vérifie le contenu des archives. Des dépendances
préparées ou un registre accessible sont nécessaires ; le choix de Git local ne
rend pas disponibles des paquets manquants. Pour un build entièrement hors ligne,
préparez d'abord ces dépendances ainsi que toutes les fixtures des jalons.

La publication des sources est une observation distincte effectuée au moment du
build. Un dépôt local peut constituer une entrée de build valide sans être publié
à distance. Une panne réseau ou une ascendance indisponible est **non vérifiée**,
et ne constitue pas la preuve qu'un commit n'est pas publié. Les branches de suivi
distantes en cache ne suffisent pas à elles seules à établir la publication. La
politique `release.requireOnRemote` de la stack détermine si une publication
distante confirmée est requise pour le déploiement. Lorsqu'elle est omise ou
définie à `false`, la publication n'est pas un prérequis ; une version doit
toutefois satisfaire à toutes les autres exigences. Une valeur explicite `true`
reste appliquée, y compris pour les producteurs importés. Les surcharges de source
ne contournent ni les jalons, ni les contrôles de somme de contrôle, ni cette
politique. Ces états n'indiquent jamais où une application est en cours
d'exécution. L'utilisation hors ligne exige également que les sources
sélectionnées, les dépendances et les jalons déclarés soient disponibles dans cet
environnement.

Dans la Console, **Releases → Built with** et la commande CLI
`omnitron release show` identifient la source du framework et le nombre de paquets.
Utilisez `--json` dans la CLI pour inspecter les versions npm enregistrées et les
empreintes d'intégrité. Sur une stack distante, une version issue d'un registre
requiert un propriétaire d'exécution vérifié et une cible Node compatible. Son
SDK applicatif reste le graphe empaqueté exact identifié par le producteur ; il n'a
pas à partager le commit SDK du propriétaire. Une mise à niveau du backend seule
peut laisser un propriétaire plus ancien en charge des applications.

L'admission de version obtient les preuves natives via les mêmes identifiants SSH
enregistrés, la même vérification d'hôte et le même point de terminaison Netron
privé que l'installation. Elle ne déduit pas la compatibilité à partir de la
version publique du démon et n'exige pas qu'une application utilise le SDK du
contrôleur. La sonde actuelle de propriétaire géré à distance prend en charge les
installations Linux systemd ; l'installation locale vérifie son propriétaire
résident et son exécutable natif sur l'hôte local. Un changement de propriétaire ou
d'autorisation du contrôleur invalide la preuve. Un propriétaire indisponible, une
cible incomplète ou un démon couplé entraîne un refus avant toute migration ou tout
redémarrage d'application. Corrigez la condition indiquée et répétez la
vérification de version ; la modification d'une estampille de build n'établit pas
la compatibilité.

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
cette stack. Le déploiement conserve les répertoires de build montés par les
passerelles en cours d'exécution et arrêtées, y compris les passerelles plus
anciennes qui montent un build directement. Un lien `current-<project>-<stack>`
manquant n'identifie pas un autre build : le montage d'origine reste protégé
contre le nettoyage par rétention. Les onglets de navigateur existants conservent
l'accès à leurs ressources hachées par contenu lorsqu'un nouveau build est publié.

`--keep-source` conserve les clones de build après réussite. `--skip-gates`
enregistre les jalons comme non exécutés ; il ne produit pas une version vérifiée
adaptée à une stack qui exige ces jalons.

Pour exécuter les vérifications existantes de l'espace de travail en tant que
jalons de version, déclarez leurs noms de script dans le `package.json` de
l'espace de travail. Par exemple, définissez
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` lorsque les deux
scripts existent. Chacun est exécuté via `pnpm run` dans l'ordre. Un script en
échec ou interrompu laisse chaque jalon ultérieur marqué comme `not-run`.
N'utilisez qu'une seule définition de jalons par espace de travail. Un projet qui
fournit à la fois cette liste et `scripts/gates.mjs` échoue à la validation.

Consultez les résultats des jalons et la liste des artefacts avant le déploiement.
Le manifeste décrit ce qui a été compilé ; la piste d'audit du démon décrit
quelle version une stack a adoptée.

## Comprendre ce qui est construit et ce qui est en cours d'exécution {#understand-what-is-built-and-what-is-running}

Un projet possède plusieurs stacks. Une release est un build stocké qui peut être déployé sur plusieurs stacks ; sa construction ou son téléchargement ne démarre aucune application. Gardez ces observations distinctes :

| Preuve | Ce qu'elle établit |
| --- | --- |
| Manifeste de release | Commits sources, portes de validation du build et artefacts empaquetés |
| Inventaire actuel de la stack | État observé des processus, nombre d'applications et joignabilité des nœuds |
| Dernier déploiement enregistré | Le dernier enregistrement d'audit `stack.start` pour cette stack |
| Attestation | Ce que les sondes ont mesuré, sur quelle stack et à quel moment |
| Instantané de publication Git | Le résultat enregistré de la publication des sources au moment du build ; les nouveaux builds interrogent l'origine déclarée |

Dans Console, sélectionnez le projet et ouvrez **Releases**. **État du déploiement** liste ses stacks, leur placement, le nombre d'applications en cours d'exécution par rapport au nombre d'applications configurées, ainsi que le dernier déploiement enregistré. La même vue apparaît dans les détails de la release et de la stack. Des liens entre stacks et releases relient ces vues. La liste des artefacts comptabilise le stockage sur le contrôleur, dans les limites du filtre de projet sélectionné. Il ne s'agit pas d'un décompte des déploiements actifs. **Charge hôte élevée** indique qu'un hôte de build présentait une charge moyenne sur cinq minutes supérieure à son nombre de cœurs CPU à la fin des vérifications ; les résultats des portes de validation restent distincts.

Par exemple, `dev: stopped, Apps 0/6` et `test: running, Apps 6/6` décrivent deux stacks configurées dont seule la stack distante est en cours d'exécution. Une release historique affichée à côté de `test` ne prouve pas que ces processus utilisent toujours ce build après des mises à jour ultérieures. Les propriétaires de processus mis à jour signalent des reçus de lancement vérifiés : l'identifiant de release, le SHA-256 du manifeste d'origine, le SHA-256 de l'artefact, l'identifiant de lancement et l'heure de vérification accompagnent chaque observation de processus. Console n'affiche **Release de lancement vérifiée** que lorsque chaque application observée en cours d'exécution dispose de preuves de lancement complètes et cohérentes. Les pairs manquants, les anciens propriétaires, les manifestes contradictoires et les releases mixtes restent explicites. Un reçu identifie l'artefact admis au lancement ; il n'inspecte pas en continu le code déjà chargé en mémoire. Ne déduisez jamais l'identité de lancement à partir du dernier enregistrement d'audit, d'un nom de répertoire ou d'un marqueur de cache de build. Un nœud inaccessible ou une requête d'inventaire en échec reste à l'état inconnu, et non arrêté ou vide. Les reçus de lancement font confiance au nœud, à son propriétaire de processus et au système de fichiers local ; il ne s'agit pas d'attestations distantes signées protégeant contre un hôte compromis ou un autre processus disposant des mêmes privilèges utilisateur du système d'exploitation.

Le propriétaire signale également la `generation` actuelle de l'application, indépendamment du `launchId` de son reçu. Le lecteur partagé exige leur concordance lorsque le propriétaire fournit une génération. Cela couvre les workers en threads, les pools de processus et les applications composées uniquement de workers qui n'ont pas de PID principal unique ; `pid: null` ne signifie pas qu'une telle application s'est arrêtée. Le remplacement d'un processus enfant invalide le reçu actuel. Pour les applications installées, le remplacement automatique répète la vérification d'origine de l'exécutable et de l'environnement du chargeur avant le démarrage du nouveau processus. Une fois la composition stabilisée, le propriétaire vérifie de nouveau la release installée et ne confirme que les enfants exacts et actifs du superviseur ainsi que les workers du pool observés tout au long de cette vérification. Un fichier modifié, un échec d'admission, un worker manquant ou un arrêt concurrent maintient explicitement la raison à **non signalée**. Un recyclage normal de workers peut donc retrouver un reçu vérifié sans redémarrer l'ensemble de l'application. Un redimensionnement partiellement terminé peut confirmer les membres réels ; la disponibilité et le nombre de workers demandé restent des observations distinctes.

Une génération obsolète ou malformée ne peut pas être rattrapée par un PID positif. Les anciens propriétaires sans génération conservent leur lecture basée sur le PID ; les applications sans PID principal restent **non signalées** jusqu'à ce qu'un propriétaire mis à jour puisse observer leur lancement. Une mise à jour du backend seule ne peut pas inventer cette preuve manquante. Pour les stacks distribuées, chaque réplique physique porte sa propre génération et son propre reçu ; une ligne agrégée ne remplace jamais une réplique indisponible.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Cette commande en lecture seule utilise le même modèle que Console. Un code de sortie `0` signifie que les observations disponibles permettent de résoudre le rapport ; `2` signifie des preuves incomplètes, notamment une release en cours non signalée ou un historique/inventaire indisponible ; `1` signifie un échec de la commande. La sortie JSON sépare `inventory`, `history` et `runningRelease` par stack. L'ancien format JSON de `list` et `show` conserve `deployedOn` pour la compatibilité et précise sa signification avec `deploymentEvidence: "audit-history"`.

Lorsque les preuves de lancement sont manquantes ou qu'une installation a pu changer, utilisez **Inspecter les fichiers installés** sur la ligne État du déploiement de la stack, ou `--inspect-installed` dans la CLI. Il s'agit d'une opération explicite en lecture seule accessible aux observateurs ; elle ne s'exécute jamais pendant l'interrogation de statut et ne redémarre jamais les applications. Le nœud lie sa lecture à des observations fraîches du propriétaire concernant le processus, l'heure de démarrage et le point d'entrée, puis calcule le hachage des archives conservées et du bootstrap actuel. Le contrôleur compare le SHA-256 **et la taille en octets** de l'archive avec chaque manifeste de projet correspondant.

Le résultat distingue une release de base conservée des modifications installées. Un bootstrap modifié ou un build de framework signalé différent est marqué **modifié**. Les artefacts réutilisés peuvent correspondre à plusieurs releases : tous les candidats restent visibles comme ambigus. Un bootstrap concordant ne constitue qu'une vérification partielle de l'installation ; les autres fichiers et la mémoire chargée n'ont pas été prouvés. Les observations sur disque ne créent jamais de reçus de lancement. Les archives manquantes, les backends de nœud non pris en charge, les horodatages de build indisponibles, les erreurs de catalogue et les changements survenant pendant l'inspection restent explicites, plutôt que de produire une fausse correspondance. La sortie JSON ajoute une collection `installed` distincte sans modifier `runningRelease` ; les modifications, l'ambiguïté ou une inspection incomplète renvoient également un code de sortie `2`.

L'inspection est bornée : une analyse par nœud, au maximum 32 descripteurs d'application, huit archives par installation, 512 Mio par archive et 2 Gio de données d'archives en entrée par nœud. Les sous-processus d'archivage disposent d'un délai limite de dix secondes et d'une sortie bornée ; le travail disque du nœud dispose d'un délai limite de 45 secondes. Une stack inspecte au maximum 16 nœuds avec quatre requêtes simultanées et signale tout nœud exclu par le budget temps. Les installations plus volumineuses ou les sources manquantes nécessitent une enquête d'intégrité distincte. Aucun chemin de fichier, variable d'environnement ou contenu d'archive n'est accepté de la part de l'observateur.

L'étiquette neutre **Historique : test** signifie un déploiement enregistré. **Git : publication enregistrée** signifie que le manifeste a consigné un résultat positif de publication des sources. **Git : source non publiée** signifie qu'il a consigné un résultat négatif, y compris une source explicitement locale. **Git : non vérifié** signifie que le constructeur n'a pas pu établir la publication. Ces étiquettes décrivent des preuves relatives aux sources, et non une exécution sur localhost, l'état d'envoi vers le dépôt d'artefacts ou la disponibilité actuelle d'un serveur Git.

Les nouveaux builds interrogent les branches et tags actuels de l'origine déclarée. Les références distantes en cache ne peuvent pas à elles seules établir la publication. Les manifestes plus anciens conservent l'observation plus faible du suivi distant effectuée par leur constructeur ; la mise à niveau de Console ne renforce ni ne réécrit ces reçus. Reconstruisez pour obtenir la nouvelle observation. La politique de stack existante `requireOnRemote` continue d'évaluer le résultat enregistré afin qu'une mise à niveau n'invalide pas silencieusement les releases épinglées ni le rollback.

Les configurations importées conservent leur espace de noms d'exécution. L'état de déploiement associe cet espace de noms au couple projet/stack canonique et retient l'enregistrement le plus récent. Les enregistrements contradictoires ou les horodatages invalides restent une incertitude explicite ; aucun enregistrement supplémentaire du projet n'est nécessaire.

Le point d'entrée compatible navigateur `@omnitron-dev/omnitron/release-reading` exporte `readReleaseDeploymentState`, `stackDeploymentHistory` et `readSourcePublication` pour d'autres clients. Il compose les API de stack et d'audit existantes sans rien provisionner, démarrer, arrêter ni déployer.

## Identité des dépendances {#dependency-identity}

Pour le développement local du SDK, exécutez `omnitron sdk init` afin d'installer ou de mettre à niveau le hook pnpm géré. Les surcharges relatives `file:` et `link:` sont résolues à partir de l'espace de travail consommateur dans le profil de développement, y compris pour les dépendances transitives. Utilisez `omnitron sdk registry` pour les paquets publiés ou `omnitron sdk vendored` pour les archives commitées.

Le bundle local embarque les paquets de l'espace de travail et les surcharges d'archives locales `file:`. Il demande à pnpm les surcharges effectives, valide le nom de paquet de chaque archive et enregistre sa version ainsi que son SHA-256 dans `BUNDLE.json`. La destination installe exactement ces mêmes octets. Une archive manquante ou située en dehors de son espace de travail source fait échouer le build au lieu de sélectionner silencieusement le paquet publié. La copie est de nouveau vérifiée avant que le bundle ne soit finalisé ; la modification d'une archive pendant l'empaquetage fait échouer le build. Le contenu des archives, la configuration de résolution et les lockfiles participent également au cache de build de l'application, y compris lors des remplacements à version identique.

Les dépendances directes et les dépendances optionnelles utilisent la même surcharge que les consommateurs transitifs. Les surcharges de version du registre sont également conservées. Les binaires spécifiques à la plateforme sont installés sur la destination ; une arborescence `node_modules` macOS n'est jamais copiée vers Linux. Après avoir publié une dépendance sur npm, mettez à jour sa version et son lockfile, supprimez sa surcharge d'archive locale et vérifiez une installation propre avant le déploiement.

### Vérifier une dépendance depuis le registre {#promoting-a-dependency-from-npm}

Pour une release coordonnée de Xec ou Kysera, comparez chaque version exacte avec le SHA-512 enregistré par l'éditeur. Un envoi accepté, un tag de distribution et une archive tarball téléchargeable peuvent devenir visibles à des moments différents. Téléchargez par nom de paquet et version exacte à partir d'un cache neuf afin d'exercer le même index que lors d'une installation. Si cette lecture renvoie `ETARGET` après que npm a accepté l'envoi, conservez le reçu d'origine et réessayez la lecture à mesure que l'index du registre se met à jour.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Comparez le SHA-512 des octets téléchargés avec à la fois l'intégrité du registre et le reçu de préparation. Une fois que l'ensemble du lot concorde, mettez à jour ensemble les manifestes et le lockfile. Limitez toute exception d'âge minimal de release à une version exacte et vérifiée du paquet. Exécutez deux builds depuis des checkouts propres distincts avec le même exécutable Node, la même version de pnpm et la même cible. Comparez le runtime, les archives applicatives et les ressources statiques, puis testez l'admission des archives obtenues sur le runtime cible. Les enregistrements de releases en production continuent de faire référence à leurs condensats d'origine.

### Suivre un transfert distant {#following-a-remote-transfer}

Ouvrez **Déploiements** dans l'espace de travail du projet ou exécutez `omnitron --json stack progress <project> [stack]`. Chaque démarrage de stack distante attribue un identifiant d'opération unique au provisionnement et à la livraison sur l'ensemble de ses nœuds. Développez **Détails du transfert** pour copier cet identifiant, l'horodatage ou la release sélectionnée. Deux stacks partageant un hôte et un nom d'application disposent d'observations distinctes. Le dernier rapport pour chaque stack, nœud et application est conservé dans la mémoire du contrôleur. Un contrôleur plus ancien peut fournir des rapports sans identité d'espace de travail. Console les place derrière un contrôle explicite. Utilisez **Audit** pour les démarrages enregistrés et **Releases** pour vérifier quel artefact un processus a chargé.

## Valider les checkouts sources liés {#validate-linked-source-checkouts}

Les applications de développement peuvent partager un checkout Omnitron voisin. Le constructeur de releases reproduit cette disposition relative avec des clones propres de commits épinglés. L'outillage applicatif peut utiliser la même validation via le point d'entrée réservé à Node `@omnitron-dev/omnitron/source-layout` :

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Le planificateur rejette les racines sources externes multiples, les cibles hors espace de travail et les dispositions sortant du répertoire de build isolé. L'outillage doit également vérifier que les liens installés et les manifestes de paquets existent. Les dépendances publiées ne nécessitent aucune disposition de checkout voisin. Ne remplacez pas cette validation par un nombre maximal autorisé de liens : l'ajout d'un module du framework ne change pas la reproductibilité d'une disposition.

## Vérifier le système déployé {#verify-the-deployed-system}

Une attestation enregistre ce que les sondes ont mesuré à propos d'une release sur une stack nommée.
Le succès d'un build ne suffit pas à établir que l'application déployée fonctionne.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` déploie temporairement les propres sondes de la release sur le nœud de la stack et les exécute
sous son bail de déploiement. Le projet fournit son implémentation de sonde.
Le démon enregistre les résultats ainsi que la provenance des sources des sondes.

Pour soumettre plutôt un résultat déjà collecté :

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Utilisez un seul mode d'entrée : `--on-node` ou `--from`. Le démon vérifie la fraîcheur de
l'attestation par rapport à l'historique de déploiement. Un échec de sonde enregistré reste un
échec ; le stockage du résultat ne le transforme pas en jalon validé.

## Déplacer une release entre machines {#move-a-release-between-machines}

Configurez `releaseStore` dans la configuration du démon et conservez ses identifiants
dans le coffre-fort. Les commandes de transfert utilisent le dépôt d'artefacts :

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Une opération pull vérifie la release reçue avant de la rendre disponible localement.
`--root <dir>` modifie la racine locale des releases. `push --repair` réécrit les objets
lorsqu'un dépôt a été détecté comme endommagé ; il s'agit d'une opération de réparation explicite.

### S3 privé sur un nœud de build {#private-s3-on-a-build-node}

Un même bucket S3 peut desservir des builders sur différentes machines. Utilisez son point de terminaison HTTPS lorsque les builders peuvent l'atteindre directement. Pour un service MinIO lié à l'interface loopback, configurez le builder sur l'hôte de stockage avec son point de terminaison local. Sur les autres builders, ajoutez une route SSH vers le même bucket dans la configuration du démon. Omnitron utilise Xec pour ouvrir un socket de transfert privé pour chaque transfert. La CLI, les tâches de build et la Console utilisent la même configuration.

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

Le compte de service SSH n'a besoin que du transfert local vers l'adresse loopback numérique et le port déclarés. Restreignez sa clé à cette destination. Gardez les sessions shell, le transfert d'agent, les PTY et le transfert distant désactivés. Une clé privée chiffrée peut désigner une entrée du coffre-fort dans `ssh.passphrase`. Avant d'activer la route, vérifiez l'empreinte du serveur SSH via l'enregistrement du nœud ou un autre canal de confiance. La clé S3 contrôle l'accès indépendamment. Limitez un compte en écriture aux objets de son projet et n'accordez aux comptes en lecture que l'accès nécessaire pour récupérer des releases vérifiées.

Exécutez `omnitron release preflight` ou ouvrez **Releases → Build a release** pour voir la destination configurée. Cette inspection lit la configuration. Confirmez la livraison effective en publiant une release vérifiée, en la récupérant sur un autre hôte et en comparant le SHA-256 de l'index. Une route SSH fermée interrompt le transfert. Répéter l'opération vérifie l'index S3. Les points de terminaison loopback sur différentes machines s'adressent à des services distincts, sauf si la route est configurée. Mettez à niveau tous les clients participants avant d'introduire la configuration SSH optionnelle ou d'écrire des index au format 2 dans un bucket partagé.

Pour un dépôt partagé, délivrez des identifiants en écriture indépendants pour le préfixe de chaque projet et des identifiants en lecture seule à ses consommateurs. Accordez aux comptes en écriture les droits PUT conditionnel et GET sur les objets de leur projet. Conservez l'identité d'administration sur l'hôte de stockage. Validez l'accès avec une release synthétique avant d'attribuer un profil opérationnel. Un compte en lecture doit échouer à écrire, un builder doit échouer à écrire dans le préfixe d'un autre projet, et un GET anonyme d'un index connu doit échouer. Comparez le condensat réel de l'index et les octets de l'archive après un pull sur chaque hôte participant ainsi qu'après un transfert interrompu.

Un compte OpenSSH réservé au transfert peut utiliser `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` et `MaxSessions 0`. Désactivez le transfert de sockets Unix et le transfert inverse, le transfert d'agent, X11 et l'allocation de PTY pour ce compte. Délivrez une clé distincte par nœud et rendez les clés publiques autorisées lisibles par le compte. Confirmez la politique effective avec `sshd -T -C` et testez une destination autorisée ainsi qu'une destination refusée. Conservez les identifiants SSH et les identifiants S3 dans leurs coffres-forts de nœud respectifs.

Vérifiez le support de sécurité du serveur S3 ainsi que sa compatibilité avec les écritures conditionnelles. L'image archivée MinIO Community de septembre 2025 accepte des écritures à suffixe non signé falsifiées dans les conditions documentées dans l'avis du fournisseur. Un bucket isolé et un réseau privé ne vérifient pas la signature d'une requête. [Avis de sécurité MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conserver les artefacts récupérables {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sans `--yes`, la commande prune indique ce qu'elle supprimerait. L'élagage appliqué protège
les releases désignées par les derniers enregistrements de déploiement. Si cet historique est indisponible
ou si une release enregistrée n'a pas d'identité, l'élagage appliqué normal refuse de s'exécuter. Cette
protection n'atteste pas l'identité actuelle du processus ; conservez explicitement les artefacts de
récupération et examinez les déploiements hors bande avant toute suppression.

La conservation d'un artefact n'est qu'un aspect de la récupération. Une application précédente
doit toujours être compatible avec le schéma actuel. Voir
[Préparation à la production](../deployment/production-readiness.md).

## Intégration des outils du projet {#project-tool-integration}

Les sondes spécifiques à l'application et les outils de compte appartiennent au dépôt de
l'application. Omnitron fournit le transport vers les nœuds, la coordination du déploiement et les
adresses des conteneurs.

L'environnement du conteneur utilise `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` et `<PROJECT>_GATEWAY_CONTAINER`. L'espace de noms
provient du nom du projet enregistré, mis en majuscules avec la ponctuation remplacée
par des tirets bas. Les valeurs utilisent le préfixe de conteneur réel de la stack. Un projet
nommé `sample` reçoit donc `SAMPLE_PG_CONTAINER`, même si ses
conteneurs utilisent un préfixe personnalisé.

Ce contrat permet à une application privée de rester un banc d'essai d'intégration
sans intégrer son identité dans le framework.

Les outils TypeScript côté opérateur peuvent importer `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` et
`StackInfrastructureManager` depuis `@omnitron-dev/omnitron/operations`.
Il s'agit d'un point d'entrée serveur/CLI : tenez-le à l'écart des bundles navigateur et laissez le
démon conserver les identifiants de transport dans son coffre-fort. La CLI habituelle et les
pipelines de la Console restent l'interface pour exécuter et suivre les déploiements.

### Vérifier un reçu de déploiement {#deployment-target}

Un Pipeline peut se terminer avec succès après avoir préparé un build. Pour savoir s'il a
également activé l'application voulue, vérifiez séparément la cible enregistrée et le
reçu d'exécution. Les assistants de
`@omnitron-dev/omnitron/deployment-target` répondent à trois questions.

| Question | Vérification |
| --- | --- |
| Est-ce la route prévue ? | `registeredDeploymentTarget` lit `OMNITRON_DEPLOYMENT_TARGET` depuis une étape Xec inconditionnelle sans nouvelles tentatives ni dépendances. La cible lie le projet, la stack, l'identifiant du nœud, le commit de l'opérateur, la révision et le condensat de l'artefact. Le nœud doit correspondre à l'étape. |
| S'agissait-il de la requête examinée ? | `matchesDeploymentRequest` compare les identifiants d'exécution et de Pipeline, la révision de définition attendue, la cible et le condensat de révision optionnel. Une exécution paramétrée ne peut pas être qualifiée. |
| A-t-il signalé l'activation ? | `deploymentConfirmed` exige le succès de l'exécution et de l'unique étape Xec, un code de sortie zéro et une dernière ligne JSON contenant uniquement `status: "confirmed"` et le `deployment` correspondant. |

Utilisez `checkedDeploymentCatalog` sur les deux premiers résultats de la découverte délimitée.
Elle rejette les lignes sans rapport provenant de contrôleurs plus anciens qui ignorent la portée.
Une route enregistrée ne confère aucune autorité. Pour connaître l'état actuel du processus, suivez
[la release en cours d'exécution](#understand-what-is-built-and-what-is-running).

## Référence des commandes {#command-reference}

| Commande | Rôle |
| --- | --- |
| `omnitron release build <project>` | Construire les commits épinglés du projet et du runtime |
| `omnitron release list` | Lister les artefacts du contrôleur et l'historique des déploiements enregistrés |
| `omnitron release status <project>` | Observer le placement de la stack, l'état des processus et l'historique distinct des déploiements |
| `omnitron release show <id>` | Inspecter les commits, les jalons et les artefacts |
| `omnitron release attest <id>` | Enregistrer les résultats des sondes pour une stack |
| `omnitron release push <id>` | Envoyer vers le dépôt d'artefacts configuré |
| `omnitron release pull <id>` | Récupérer et vérifier une release stockée |
| `omnitron release prune` | Prévisualiser ou appliquer la rétention |

Utilisez `--help` sur une commande pour obtenir l'ensemble complet de ses options.

## Préparer sans endommager la version en cours d'exécution {#prepare-without-damaging-the-running-release}

L'installation distante d'applications utilise un répertoire distinct identifié par la version du paquet et le condensé de l'artefact. La réinstallation d'une version de paquet n'efface pas le répertoire en cours d'exécution. Un échec de transfert, de validation d'archive ou de vérification de cible laisse les fichiers applicatifs existants en place. Les versions vérifiées n'installent jamais de paquets à l'arrivée. Le chemin explicite de l'ancien bundle de développement dispose de vérifications d'installation et de moteur distinctes ; il ne constitue pas un repli pour une version vérifiée rejetée.

Le reçu d'installation enregistre le SDK applicatif et la charge utile inchangés, les identités du producteur et du consommateur, la cible d'exécution exacte et la liaison au propriétaire physique. La réutilisation du reçu d'un autre propriétaire est refusée même lorsque les octets de son SDK correspondent. La préparation n'évalue aucun module applicatif. Une entrée installée doit réussir la vérification de son reçu avant l'introspection d'amorçage ou l'exécution de scripts ; un reçu manquant ou modifié ne peut pas la transformer silencieusement en application de développement.

Pour chaque nœud, tous les artefacts sélectionnés doivent s'installer et migrer avec succès avant de publier de nouvelles définitions de démarrage. Si une préparation échoue, aucun candidat n'est activé sur ce nœud. Des migrations précédentes réussies peuvent déjà avoir été validées : il ne s'agit pas d'une transaction couvrant l'ensemble des bases de données applicatives. Utilisez des modifications de schéma rétrocompatibles et des sauvegardes de base de données vérifiées.

La publication préserve les définitions des applications hors du déploiement sélectionné, met à jour les chemins de version du contrat explicite de mise à niveau de l'hôte tout en conservant ses hooks, et écrit les fichiers de démarrage privés par remplacement atomique de fichiers. Un instantané privé d'enregistrement sur le nœud permet de restaurer la configuration précédente après un échec de publication ou d'enregistrement. Une publication multifichier peut être interrompue ; la vérification préalable à la mise à niveau de l'hôte refuse toute configuration incohérente. La restauration de la configuration ne prouve pas à elle seule que les processus en cours d'exécution ont été rétablis ; inspectez l'état de santé des applications et le résultat du déploiement.

### Construire en avance par rapport au checkout en cours d'exécution {#published-source}

Supposons qu'un checkout enregistré propre doive rester à la révision A tandis que sa branche publiée est prête pour la révision B. Pour une opération `xec update stack-auto`, placez un objet `publishedSource` sous `builder` dans une politique privée distincte. Il accepte exactement trois champs.

| Champ | Preuve requise |
| --- | --- |
| `localCommit` | SHA complet de A. La branche extraite, sa référence de branche locale et HEAD doivent concorder. |
| `commit` | SHA complet de B, un commit différent descendant de A. La référence de suivi distante locale et la branche annoncée par le dépôt distant doivent toutes deux pointer vers B. |
| `remoteSha256` | SHA-256 en minuscules de l'URL de récupération approuvée, sans saut de ligne final. Le dépôt distant doit posséder une seule URL de récupération et une seule URL de poussée identique. |

L'émetteur construit un instantané propre à partir de la référence de suivi vérifiée, en laissant en place le checkout enregistré et ses dépendances. Toute modification de l'une ou l'autre révision ou du dépôt distant avant l'envoi bloque la mise à jour. Conservez la même politique pour l'examen, la préparation, l'activation et la réconciliation après une réponse perdue. Un changement ultérieur de branche ne peut pas vous indiquer si une opération envoyée a été exécutée. Inspectez son reçu avant de prendre une autre décision.

Ce mode exclut `--watch`. Omettez `publishedSource` pour suivre la branche locale. Pour un transfert backend, vérifiez séparément tous les [reçus de montage historiques](./backend-handoff.md#historical-mounts).

### Préparer une passerelle pendant que l'ancien site sert le trafic {#prepare-gateway}

Pour une passerelle directe, demandez une mise en attente lors de la **première** livraison Files. Depuis un checkout contrôleur compilé avec une politique applicative examinée, arrêtez-vous à la préparation pour inspecter le résultat avant de basculer.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La préparation vérifie l'arborescence candidate pendant que le site d'origine reste en production. Une préparation existante conserve ses entrées d'origine. Lors de l'activation, la transition `preserve` vérifie l'infrastructure en cours d'exécution ainsi que les arborescences source et cible examinées. Un retour vérifie également la génération sélectionnée.

Si la version modifie un module OpenResty existant, les deux pairs doivent prendre en charge `--stage-gateway-lua`. Incluez-le avec `--stage-direct-gateway` lors de la première préparation. Un seul fichier régulier `lua/<name>.lua` avec le mode `0644` peut changer dans l'arborescence montée. Le répertoire doit rester monté en lecture seule dans le même conteneur de passerelle.

Pendant l'arrêt conservé, le destinataire vérifie les octets montés, teste la configuration et autorise un seul rechargement après validation. Il doit observer des workers de remplacement stables sous le même processus maître. Si une réponse manque ou si les workers dérivent, conservez les deux builds, l'enregistrement d'arrêt et le journal du destinataire. Réconciliez l'opération avant toute autre action. Ne répétez pas le rechargement.

Si un téléversement vers une passerelle directe est refusé avant publication, la CLI réceptrice se termine avec `GATEWAY_UPLOAD_REFUSED` et préserve le journal du destinataire sans modifier le sélecteur actif ni les applications en cours d'exécution. Le contrôleur comme la CLI réceptrice peuvent examiner une seule nouvelle tentative statique uniquement :

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omettez `--stage-direct-gateway` et `--stage-gateway-lua` lors de l'examen et de la nouvelle tentative ; Xec récupère les entrées de mise en attente d'origine depuis le journal de préparation. L'examen vérifie la requête d'origine, les deux arborescences applicatives installées sur le destinataire, le sélecteur actif et la preuve de refus (le protocole 1 vérifie l'unique téléversement rejeté intact correspondant à la taille de l'archive et au SHA-256 ; le protocole 2 vérifie le sceau de refus typé). La nouvelle tentative ne met en attente que l'arborescence statique sans réinstaller les applications, sans basculer le sélecteur ni recharger la passerelle.

Pour une pile locale sur arbre de travail avec des conteneurs préservés, consultez [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) afin d'examiner et d'attester une modification locale de `lua/*.lua` par rapport aux commits Git et aux fichiers montés en direct.

`omnitron fleet publish-assets` conserve séparément les ressources publiques immuables. Choisissez un identifiant de nœud ou `--local` et fournissez `--request` avec le propriétaire et les inventaires sources épinglés. Le reçu indique les fichiers ajoutés et réutilisés. Cela permet de maintenir les anciens fragments hachés disponibles pour les navigateurs lors d'un basculement.

Le protocole de déploiement utilise des commandes réceptrices cachées exécutées sous le compte de service enrôlé avec des descripteurs d'archive privés `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 Mio) et des vérifications d'identité de descripteur avant publication : `omnitron fleet verify-published` vérifie les deux arborescences applicatives installées et la preuve du propriétaire, `omnitron fleet probe-static` contrôle le compte de service et le répertoire de verrou privé, `omnitron fleet receive-static` lit en flux continu et valide l'archive sur stdin, `omnitron fleet review-static` inspecte la preuve de refus en lecture seule, `omnitron fleet select-static` vérifie ou bascule le sélecteur direct, et `omnitron fleet gateway-operation` gère une publication approuvée. Exécutez le workflow de déploiement examiné plutôt que d'appeler ces workers manuellement. Consultez le [guide de mise à niveau de l'hôte](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md).

Pour les migrations PostgreSQL additives qui nécessitent de mettre en attente une version de retour compatible de même SDK (`xec recovery-handlers`), de vérifier les programmes de migration de registre historiques (`reviewRegistryCliRelease`) et de coordonner un propriétaire de données PostgreSQL enrôlé (`xec migrate-release`), consultez [Migrations PostgreSQL additives examinées](./migrations.md#reviewed-additive-postgres-migrations).

### Vérifier le prochain démarrage du démon {#verify-daemon-startup}

Avant une mise à niveau contrôlée du démon, Omnitron compare l'inventaire en service avec la configuration qu'un nouveau démon chargerait depuis le disque. Des applications manquantes ou des chemins de version obsolètes font échouer la vérification préalable avant l'arrêt du démon. L'exécutable Node réel d'un démon forké est capturé et réutilisé pour le redémarrage contrôlé, sans modifier le lien Node global de l'hôte. Les mises à niveau systemd préservent la liaison d'exécution capturée de l'unité. Les contrôles de santé propres à chaque application doivent réussir après la restauration.

Les nouveaux nœuds sans environnement d'exécution utilisent par défaut Node 22.23.4. Les environnements d'exécution existants ne sont pas remplacés globalement par un déploiement. Vérifiez la compatibilité moteur des applications et utilisez une configuration d'exécution ou de superviseur explicitement délimitée lors de la mise à niveau d'un hôte qui exécute d'autres logiciels.
