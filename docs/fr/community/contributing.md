---
sidebar_position: 1
id: "fr/community/contributing"
slug: "/fr/docs/community/contributing"
title: "Contribuer"
description: "Configurer le dépôt source ou le dépôt de documentation et vérifier une modification ciblée."
locale: "fr"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# Contribuer {#contributing}

Omnitron maintient deux dépôts publics :

| Dépôt | Contenu |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, paquets, superviseur, CLI et console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Ce site de documentation |

Chaque dépôt dispose de son propre manifeste de paquets et de son propre fichier de verrouillage. Choisissez leurs emplacements indépendamment. Les vérifications des sources de la documentation prennent en argument explicite le chemin vers un clone d'Omni obtenu séparément ; le site web ne le découvre pas depuis un répertoire parent. Remplacez les exemples de chemins absolus ci-dessous par vos propres chemins.

## Travailler sur le runtime {#work-on-the-runtime}

Utilisez les [prérequis d'exécution](../getting-started/installation.md#prerequisites) pour les paquets que vous compilez ainsi que la version de pnpm déclarée dans le fichier `package.json` de l'espace de travail.
Docker est nécessaire pour les tests qui utilisent des services externes. [Vérifiez l'accès aux paquets](../getting-started/package-registry.md#access) avant l'installation. Le projet achemine les paquets de la plateforme et les dépendances tierces via le registre Omnitron. Les installations ordinaires ne nécessitent aucun compte.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Exécutez les vérifications pertinentes du paquet avant les vérifications globales de l'espace de travail :

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

La commande `pnpm -F @omnitron-dev/omnitron typecheck` d'Omnitron vérifie l'implémentation Node.js ainsi que chaque test serveur. `typecheck:tests` exécute uniquement cette dernière vérification. Les fixtures serveur conservent les paramètres stricts du backend, avec la résolution de modules utilisée par Vitest. `pnpm -F @omnitron/console typecheck` vérifie l'implémentation navigateur et tous les tests de la Console par rapport aux mêmes contrats Prism et navigateur. Ces commandes s'exécutent dans le job de vérification de type de l'intégration continue de l'espace de travail.
Un test qui s'exécute avec succès doit également satisfaire ses types publics actuels ; ne masquez pas des champs de fixture obsolètes ou des preuves manquantes derrière des transtypages.

Passez directement les chemins des tests aux scripts pnpm, par exemple :

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

La commande racine `pnpm test` exécute la suite de l'espace de travail. `pnpm test:ci` démarre un projet Compose dédié, exécute cette suite puis supprime ses ressources de test en cas de succès ou d'échec. La CI exécute la suite complète en plus des contrôles ciblés de publication et de sécurité ; la réussite d'un contrôle ciblé ne remplace pas l'exécution complète. Pour des tests locaux répétés, utilisez plutôt `pnpm test:up` et `pnpm test:down`. Les suites s'appuyant sur Redis utilisent également une véritable infrastructure de test en CI. `USE_MOCK_REDIS=true` est un mode explicite réservé aux tests unitaires ; une instance Redis indisponible ne le sélectionne pas silencieusement. Lisez [Tests](../testing/index.md) pour connaître les distinctions entre tests unitaires, d'intégration et cross-runtime.

## Mettre à jour les dépendances ensemble {#update-dependencies-together}

Mettez à jour les manifestes et le fichier de verrouillage dans un clone isolé, puis compilez et testez avant de modifier un déploiement en cours d'exécution. Utilisez la version du gestionnaire de paquets figée dans `package.json` ; une version plus ancienne de pnpm ne peut pas lire tous les fichiers de verrouillage produits par pnpm 12.
L'espace de travail conserve les règles de résolution, les correctifs et les autorisations explicites des scripts de cycle de vie dans `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Passez en revue les migrations de versions majeures et les plages de dépendances paires (`peer`). Une substitution de sécurité transitive sur une version majeure nécessite des vérifications de compatibilité pour l'API consommatrice réelle ; modifier sa résolution seule n'établit pas la compatibilité. Conservez les vérifications de la chaîne d'approvisionnement du gestionnaire de paquets et examinez les exceptions propres à chaque version. Exécutez les vérifications pour les chemins runtime, navigateur et CLI concernés.

L'espace de travail utilise la disposition pnpm aplatie (`hoisted`) déclarée dans `pnpm-workspace.yaml` (figeant pnpm `12.31.0` dans `package.json`, avec les champs racine `workspaces` et `overrides` pour la compatibilité optionnelle avec Bun).
Il active des archives `bundledDependencies` standard pour la chaîne d'outils d'extraction de la base de connaissances : `ts-morph` et son arbre de dépendances sont empaquetés depuis le fichier de verrouillage testé. Cela conserve l'implémentation corrigée de glob dans le paquet publié. Les consommateurs choisissent leur propre disposition d'installation et n'ont pas besoin des surcharges de l'espace de travail d'Omnitron. Réinstallez avec `pnpm install --frozen-lockfile` lors d'un changement de disposition de l'espace de travail ; une configuration locale du gestionnaire de paquets ne doit pas outrepasser la disposition suivie.

L'espace de travail installe le compilateur natif TypeScript 7 en tant que `@typescript/native` et l'API du compilateur compatible actuelle en tant que `typescript` via l'alias npm `@typescript/typescript6`. `tsc` utilise le compilateur natif ; ESLint et les outils basés sur l'API utilisent le paquet de compatibilité. Tous deux sont des outils de développement, et non des prérequis d'exécution pour les applications.

`pnpm check:packages` empaquette chaque espace de travail public et vérifie que tous les exports déclarés, types, source maps autonomes et points d'entrée de commande existent dans l'archive (`pnpm exec xec check-packages --archives <inventory.json>` valide un inventaire de version déjà empaqueté sans le réempaqueter). La CI l'exécute après la compilation. Ajoutez `--install-consumer /absolute/new/directory` pour tester les archives dans trois installations indépendantes. Le runtime CLI et Lumen utilisent chacun un `npm install` ordinaire. Le SDK complet s'installe depuis un fichier de verrouillage neuf avec `npm ci`.
Chaque installation vérifie les archives et audite ses dépendances de production.
La préparation d'une version exige cet audit ainsi que les vérifications publiques du runtime, y compris l'extraction TypeScript et une écriture/lecture de journal SQLite. Un audit indisponible ou une vulnérabilité signalée fait échouer la préparation ; un audit propre de l'espace de travail ne peut pas remplacer cette vérification côté consommateur.

Lorsqu'une bibliothèque embarque une dépendance de développement, indiquez son nom exact dans `package.json#tsup.noExternal` et utilisez cette liste dans le build tsup. La vérification des sources accepte cette entrée de build ; la vérification d'archive rejette tout import JavaScript ou toute déclaration de type qui nécessiterait encore le paquet sur la machine d'un consommateur.

Netron React fournit des déclarations ESM et CommonJS. Le paquet de test utilise la prise en charge native `require(esm)` de Node.js 22.12+ pour ses conditions d'entrée CommonJS. Validez les applications consommatrices par rapport aux mêmes artefacts de paquets et assurez-vous que Titan est résolu en une seule instance par application. Conservez le fichier de verrouillage, les artefacts et l'instantané d'état précédents pour permettre un retour arrière. Une expérience immuable qui fige un runtime plus ancien nécessite un enregistrement distinct pour un environnement mis à niveau ; remplacer ses empreintes enregistrées modifie l'expérience au lieu de la reproduire.

L'espace de travail Omnitron fige Xec dans son manifeste racine. Les manifestes des paquets et le fichier de verrouillage commité identifient chaque dépendance et son intégrité. La configuration de l'espace de travail déclare les surcharges et les correctifs. Vérifiez la version étiquetée lors de la reproduction de builds plus anciens, y compris les archives enregistrées sous `vendor/`. Exécutez les vérifications des dépendances et des paquets consommateurs lors de la mise à jour de ces entrées ; n'ajoutez pas un second transport SSH à Omnitron.

Depuis Omnitron 0.4.13, la restauration de sauvegarde nécessite le contrat de propriété d'exécution Xec Core 0.13.2. La préparation d'une version vérifie à la fois la dépendance d'application déclarée et le paquet installé avant de modifier les versions ou de démarrer un build. Les builds locaux isolés répètent cette vérification après une installation figée.
Lors de la mise à jour de ce contrat, publiez le paquet Xec requis et mettez à jour le fichier de verrouillage avant la préparation ; un contrat manquant échoue explicitement. Les archives scellées existantes peuvent toujours être inspectées ou publiées sans les recompiler. Le pilote du dépôt reste le CLI publié et figé ; un binaire Xec compilé localement ne remplace pas un contrat d'exécution publié requis.

Un consommateur qui développe directement sur les sources d'Omnitron peut utiliser des dépendances `link:` relatives vers un même clone. Gardez ses manifestes et les surcharges de l'espace de travail en cohérence. Le générateur de versions reproduit cette disposition avec des clones Git propres et vérifie que chaque lien de framework pointe vers le clone sélectionné. Les fichiers de verrouillage pnpm 12 contiennent des documents YAML distincts pour les paquets d'outillage et d'application ; les outils de publication lisent le graphe des importateurs de l'application à travers ces documents.

## Travailler sur la documentation {#work-on-the-documentation}

Clonez le site web dans un répertoire de votre choix. Un clone d'Omni n'est pas nécessaire pour installer, prévisualiser ou compiler le site avec son moteur de rendu publié :

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Le serveur de développement affiche son URL locale. Exécutez les vérifications suivantes depuis la racine du dépôt du site web avant de soumettre une modification :

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

La compilation de production rejette les liens de pages et les ancres cassés. Testez la recherche sur un build de production avec `pnpm serve` ; l'index de recherche local est généré pendant la compilation.

Les vérifications d'inventaire des sources nécessitent en outre la révision source d'Omni enregistrée dans `src/data/api-index.json`. Pour une modification portant uniquement sur la rédaction, les commandes suivantes créent un clone source distinct à cette révision. Exécutez-les depuis la racine du site web et choisissez une destination inutilisée pour `OMNI_SOURCE_DIR` ; il n'est pas nécessaire qu'elle partage un répertoire parent avec le site web :

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Ces vérifications d'inventaire ne nécessitent ni l'installation ni la compilation du runtime Omni.
Pour un clone source existant, définissez `OMNI_SOURCE_DIR` sur son chemin absolu et vérifiez son commit avec `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` avant d'exécuter `pnpm check:source "$OMNI_SOURCE_DIR"` depuis la racine du site web.

Ces vérifications comparent les inventaires, les commandes CLI, les sous-chemins de paquets, les valeurs par défaut, les noms de services et la couverture du catalogue par rapport aux sources. Elles vérifient également l'index d'API généré par rapport au commit exact de ce clone. Elles n'établissent pas que chaque exemple de documentation s'exécute ; exécutez les exemples que vous modifiez.

Lorsque vous documentez des API publiques plus récentes, définissez `OMNI_SOURCE_DIR` sur le clone propre et commité de la plateforme contenant ces modifications. Depuis la racine du site web, exécutez `pnpm docs:api "$OMNI_SOURCE_DIR"` et passez en revue l'index généré avec les modifications du guide. Poussez ce commit exact d'Omni avant de pousser le site web : la CI le récupère avant de vérifier la documentation, et les liens de déclaration pointent vers lui. Une révision source non publiée échoue lors du checkout avec `upload-pack: not our ref` ; poussez les sources relues et relancez la vérification sans modifier le pin. Le moteur de rendu du site et les exemples en direct utilisent toujours les versions publiées de Lumen et Prism présentes dans le fichier de verrouillage du site web.

## Rédiger une page utile {#write-a-useful-page}

Énoncez d'abord le résultat attendu et les prérequis. Utilisez des noms de fichiers complets pour les exemples exécutables et indiquez clairement les extraits comme tels. Expliquez les valeurs de configuration par défaut, les erreurs, le comportement du cycle de vie et l'étape opérationnelle suivante lorsqu'ils concernent le lecteur.

- Utilisez la casse de phrase, des langages explicites pour les blocs de code et des liens relatifs.
- Gardez les références tierces pertinentes par rapport aux dépendances ou intégrations réelles.
- Utilisez des noms d'exemples neutres et des domaines d'exemple réservés.
- Pointez vers des chemins sources publics qu'un clone neuf peut résoudre.
- Marquez les propositions **Design RFC** et distinguez-les des API déjà livrées.
- Ajoutez la page à `src/data/sidebars.json` afin que les lecteurs puissent la découvrir.

## Modifier le code {#change-the-code}

Suivez les conventions existantes du paquet et les instructions du dépôt. Lors d'une refactorisation, supprimez les implémentations remplacées, les alias et leurs appelants dans la même modification. Mettez à jour ensemble les exports publics, les tests et la documentation, et documentez la migration lorsque le contrat public change. Pour une correction de bogue, ajoutez un test de régression qui exerce le comportement défaillant.

Conservez les imports uniquement de types explicites et utilisez des extensions `.js` pour les imports ESM relatifs. Utilisez la configuration de lint et de formatage du dépôt.

## Soumettre une modification {#submit-a-change}

Ouvrez une pull request ciblée dans le dépôt que vous avez modifié. Décrivez le problème, le comportement résultant et les vérifications que vous avez réellement exécutées. Liez une PR de documentation connexe lorsque le code et le manuel doivent évoluer ensemble.

Utilisez un titre de commit conventionnel descriptif, tel que
`fix(titan-cache): invalidate tagged entries` ou
`docs(netron): explain HTTP startup`.

## Processus de publication {#release-process}

Le dépôt utilise Xec comme moteur de script. Exécutez les recettes versionnées via
la CLI épinglée installée par `pnpm install --frozen-lockfile` ; `pnpm release` correspond au
même point d'entrée que `pnpm exec xec release`. Aucun éditeur temporaire ni aucune
configuration de shell personnelle n'est requis.

Les implémentations se trouvent dans `.xec/commands/` : `release`, `release-build`,
`check-packages`, `reproduce` et `update`. Elles enregistrent directement leurs options, arguments
et sous-commandes de mise à jour auprès de Xec ; il n'existe ni second analyseur d'arguments ni script
de publication alternatif. Utilisez `pnpm exec xec release --help`,
`pnpm exec xec update --help` ou l'option `--help` d'une sous-commande spécifique. Les options inconnues,
les arguments supplémentaires et les opérations de publication conflictuelles échouent avant toute exécution.

À partir d'une branche `main` propre, choisissez une `VERSION` stable inutilisée et consignez les changements
sous `## [Unreleased]` dans `CHANGELOG.md`. Inspectez l'inventaire des paquets ainsi que le plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

La simulation vérifie la disponibilité du tag distant et des paquets sans réserver la
version. Pour une publication complète, le responsable désigné exécute la commande
suivante sur l'hôte opérateur. **Cette opération pousse les sources et un tag, publie
les paquets et crée la release GitHub.** Elle laisse intacts les services en cours d'exécution.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` demande la préparation Linux sur GitHub et attend les tâches CI
sources requises sur le commit exact. Xec vérifie le lot scellé et le
tag avant que l'éditeur local ne puisse effectuer le téléversement. Le reçu final `complete: true`
fait suite aux vérifications de l'archive, de la version, de la révision Git et des notes de version.
`--published` compare les métadonnées du registre public avec le tag GitHub et
l'inventaire, indépendamment des archives locales.

### Préparation locale {#prepare-a-release-locally}

Pour une préparation locale distincte suivie d'une publication ultérieure, partez du commit
source exact.

```sh
pnpm exec xec release <version> --prepare
```

Cette commande valide des versions publiques synchronisées, compile et vérifie les archives
de paquets dans un export source isolé, puis crée un tag local annoté après
l'acceptation côté consommateur. La publication utilise ces archives acceptées. La comparaison
indépendante des builds, la CI et la transition/restauration native relèvent de la qualification
du runtime distincte décrite ci-dessous ; la publication npm ne requiert pas cette qualification
et n'active pas d'installation.

Le producteur compile et fige son runtime en une seule fois. Xec empaquette chaque paquet public
une seule fois, y ajoute sa provenance source exacte, le valide (y compris les source maps autonomes
à l'intérieur des archives empaquetées) et conserve le lot
immuable résultant avant l'acceptation côté consommateur. Les vérifications consommateur lisent ces mêmes
octets d'archive ; elles ne génèrent jamais de paquet de remplacement. Ce contrat requiert les
Xec Ops publiés. Pour Omnitron 0.4.45, l'espace de travail et la CLI épinglent des paquets Xec
compatibles en `^0.13.11`. Conservez le fichier de verrouillage versionné.

Si l'acceptation échoue, relancez `--prepare` à partir du même commit propre et des mêmes entrées.
Xec vérifie `producer.json` ainsi que chaque archive, puis exécute l'acceptation dans un nouvel
instantané contenant uniquement les sources. Il installe les outils de vérification mais ne recompile pas le
producteur. Le fichier final `release.json` n'est écrit qu'une fois l'acceptation et le nettoyage
réussis. Une entrée modifiée ou une archive endommagée entraîne un refus explicite, et non un défaut
de cache qui lancerait silencieusement un autre build.

La qualification du runtime vérifie le premier build accepté et effectue un build supplémentaire
à partir d'un checkout vierge et d'une installation figée. La préparation et la qualification
du runtime utilisent donc au total deux builds propres indépendants. Les deux utilisent le
même commit, la même version de Node,
la même plateforme, la même architecture, la même version épinglée de pnpm et la même politique de build,
avec les lectures du cache de build désactivées. L'environnement est explicitement remplacé plutôt que surchargé : les paramètres
système/outil/cache requis et les entrées Vite publiques sont sélectionnés ; l'autorité du daemon
et les identifiants Turbo ambiants sont exclus. Les reçus lient les condensats d'environnement et
de configuration, le fichier de verrouillage figé et la fermeture du pilote Xec installé
sans enregistrer de valeurs d'identifiants. `NODE_OPTIONS` peut définir des limites de ressources et de diagnostic,
mais ne peut pas injecter de chargeurs externes dans le producteur. Les deux producteurs exécutent
les builds de dépendances en attente selon la politique pnpm versionnée sans restaurer de caches d'effets de bord natifs. Le runtime scellé, Console
et les archives de paquets normalisées doivent correspondre. Des preuves de préparation manquantes, modifiées ou incompatibles
interrompent la qualification.
Les tâches CI et natives continuent d'effectuer leurs propres builds spécifiques à la cible. La porte autonome
`pnpm check:reproducibility` réalise deux builds vierges lorsqu'aucune préparation
n'est fournie.

Dans chaque build de l'espace de travail, `pnpm build` exécute `scripts/ci/workspace-build.mjs`,
qui demande `build` et `build:titan` dans un seul graphe Turbo et vérifie les tâches planifiées
et les hachages d'entrée par rapport à `.turbo/runs/*.json`, afin que les prérequis partagés ne s'exécutent
qu'une seule fois tout en respectant l'ordre déclaré. `pnpm exec xec verify --ci --serial`
exécute la suite de vérification avec `--concurrency=1` et `--workspace-concurrency=1`
lors de l'isolement de builders contraints. La tâche de test complète de l'espace de travail termine ce build avant d'exécuter
`pnpm test:ci --only` avec `TURBO_FORCE=true` : chaque test de paquet normal s'exécute
sans restaurer de résultats en cache, et ses prérequis de build sont déjà présents.
La commande développeur ordinaire `pnpm test:ci` continue de compiler les prérequis. Ces
changements suppriment le travail redondant ; la durée totale de la publication dépend des exécutions
locales et distantes terminées.

La tâche CI de reproductibilité installe ce même espace de travail figé avant d'exécuter
`pnpm check:reproducibility`, qui invoque le moteur Xec épinglé. Un runner vierge
ne dépend ni d'une installation globale de Xec ni de la sortie de build d'une autre tâche.

Exécutez la qualification du runtime pour la transition d'une installation gérée :

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` ne pousse que la branche source exacte pour la CI ; omettez cette option lorsque la publication
Git est gérée séparément. La comparaison indépendante des builds, la CI et la transition/restauration
native s'exécutent simultanément. `.xec/release-policy.mjs` sélectionne l'exécuteur CI
et les versions exactes de Node. Ce dépôt utilise GitHub Actions ; le déploiement
d'applications ne requiert pas GitHub.

La qualification lie chaque résultat au commit candidat, au backend précédent,
à la politique et à la version Node de build. Elle exige toutes les tâches CI configurées ainsi que la transition
et la restauration natives sur chaque version de Node configurée. Ces vérifications autorisent l'admission des mises à jour du runtime ; l'acceptation
npm seule ne suffit pas. Une réponse perdue lors du déclenchement d'un workflow est
réconciliée grâce à son intention enregistrée ; répéter la commande ne déclenche pas de doublon.
Une exécution native en échec reste en échec. Inspectez-la avant de relancer explicitement l'exécution
GitHub ; Xec observe sa nouvelle tentative lorsque la qualification est reprise.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Les preuves de préparation sont conservées sous
`.release-artifacts/qualification/<commit>/preparation/` : le fichier `BUILD.json` du runtime
enregistre la production, tandis que `PREPARATION.json`, `sdk/` et `sdk-inventory.json`
ne sont finalisés qu'après que Xec a scellé le lot accepté. `BUILD.json` seul
ne constitue ni une acceptation côté consommateur ni une autorisation de publication. Le répertoire de qualification conserve
`qualification.json` avec les preuves de chaque étape, ainsi que le fichier `QUALIFICATION.json`,
le runtime et les archives SDK du build indépendant accepté. Lors d'une reprise, les étapes
terminées sont revérifiées et réutilisées. Un répertoire de build partiel ne constitue pas un reçu
complet. Répéter `--qualify` reprend cette qualification du runtime ; cela ne
publie pas les paquets.

`pnpm exec xec release <version> --status` vérifie les archives npm acceptées et
les reçus de publication sans build, sans déclenchement de workflow et sans modification de reçu. Il
indique l'état de préparation à la publication, et non l'état de préparation à l'activation du runtime.

La CI native conserve les runtimes Linux réellement testés. Xec les télécharge, vérifie
leur source, leur exécution, leur tentative, la somme de contrôle de l'archive et le condensat du runtime, puis les extrait
avec le validateur d'archives d'Omnitron. Pour utiliser un volume de build externe, placez le
checkout de publication, le répertoire temporaire et les caches du gestionnaire de paquets sur ce volume.
Sous Unix, Xec exige que `.release-artifacts` et son répertoire de version soient de véritables
répertoires appartenant à l'opérateur de publication avec les droits `0700`. Terminez depuis ce
checkout avec `origin` pointant vers le dépôt du projet.

La préparation des paquets met à l'épreuve la CLI et Netron React ensemble, le SDK public
complet ainsi que Lumen séparément. Les vérifications SSR, MCP et navigateur de Lumen utilisent le
paquet installé et ses dépendances optionnelles. Inspectez `release.json`, les
condensats SHA-512 et `NOTES.md` sous `.release-artifacts/<version>/<commit>/`.

Publiez le lot scellé :

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

La publication vérifie l'inventaire des archives acceptées, les reçus canoniques du producteur et
d'acceptation, le commit source, la recette, la politique et le fichier de verrouillage des dépendances. Une acceptation
manquante, un nettoyage incomplet ou une preuve modifiée empêche la publication. Elle ne
répète ni les builds, ni les vérifications consommateur, ni le hachage de l'arborescence du runtime ; le processus de publication
peut utiliser une version de Node ou un environnement différent de celui du producteur enregistré.

Seul l'éditeur géré peut téléverser les archives scellées. Le workflow GitHub
télécharge les dépendances de manière anonyme et ne peut pas publier. L'opérateur local
a besoin du push CI source réussi pour la révision exacte sur
`main`, même pour un lot préparé séparément.

### Accès au registre et récupération {#browser-approval-for-a-package-batch}

Conservez le commit de version d'origine, le tag annoté et le répertoire
`.release-artifacts/`. Utilisez `pnpm exec xec release "$VERSION" --status` pour
déterminer ce qu'il reste à effectuer.

| Observation | Étape suivante |
| --- | --- |
| `waiting-for-preparation` | Répétez la commande d'origine `--ship --managed-registry` sur le même commit pour retrouver la requête GitHub enregistrée. |
| `awaiting-acceptance` | Répétez `--prepare` pour une préparation locale. Xec réutilise les archives scellées. |
| `prepared` | Utilisez `--finish --managed-registry`. Xec vérifie l'ensemble du lot avant de pousser le tag. |
| `partial-publication` | Vérifiez les reçus de téléversement d'origine. Après avoir levé toute incertitude, utilisez `--resume --managed-registry` avec le tag distant exact. |
| `registry-receipts-complete` | Vérifiez `--published`. Récupérez la release GitHub séparément si elle est manquante. |

Un téléversement incertain peut déjà avoir réussi. Confirmez la version stockée
auprès de l'opérateur du registre avant de poursuivre. Conservez le journal
intact. Un second téléversement n'est pas sûr en guise de test.

Pour récupérer une release GitHub manquante, définissez `CHECKOUT` sur la racine
d'un checkout propre du tag d'origine avec ses archives, ses notes et ses reçus
d'origine. Le pilote actuel vérifie le tag et les archives téléchargées et peut
créer la release GitHub. Il ne peut ni téléverser de paquets ni modifier une
release existante.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corriger un brouillon non soumis {#correct-an-unsubmitted-draft}

Si la qualification détecte un défaut après la préparation locale, préservez le
commit préparé dans un checkout propre du même dépôt avec ses archives
d'origine. Commitez le correctif sur `main`, puis exécutez
`pnpm exec xec release <version> --supersede <old-checkout>` depuis `main`.
Xec vérifie les anciens artefacts scellés, refuse tout journal de publication ou
tag distant, et préserve l'objet annoté sous `refs/release-attempts/` avant de
supprimer l'ancien tag local avec une opération compare-and-swap. Il ne modifie
jamais une version npm ni une référence distante. Répétez ensuite la préparation
sur le nouveau commit. Une release déjà soumise doit reprendre exactement ses
mêmes octets ou utiliser une nouvelle version.

### Mises à jour gérées du contrôleur {#managed-controller-updates}

Xec coordonne la mise à jour via l'API de cycle de vie existante d'Omnitron. Le
démon gère les vérifications de rôle, les épinglages immuables de runtime, les
verrous d'opération, la progression et le retour arrière. Xec n'arrête pas les
services via SSH et n'implémente pas un autre propriétaire de processus.

Depuis le checkout qualifié, préparez les nœuds distants enregistrés sélectionnés
pour une version publiée :

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

La recette importe les runtimes natifs conservés, prépare en attente les
variantes correspondantes et retourne le plan durable Omnitron. Elle ne les
active pas. Examinez ce plan et son impact avant de l'appliquer (en fournissant
`--release <version>` pour correspondre au plan examiné, ainsi que
`--managed-registry` lors de la récupération depuis un registre géré) :

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Pour qualifier une version publiée ou récupérer le runtime d'un commit avant la
planification, utilisez `pnpm exec xec update qualify <version>` ou
`pnpm exec xec update fetch <commit>`.

Une opération bloquée ou incertaine conserve son reçu et retourne un code de
sortie non nul accompagné du motif du contrôleur. Une incompatibilité de
migration nécessite une transition de base de données séparée ; la recette ne
contourne pas ce refus.

Utilisez `--request-id <uuid>` pour réutiliser une requête de planification
connue. Après une réponse d'activation perdue, inspectez ou réconciliez cet
identifiant ; ne rejouez jamais une activation à l'aveugle. Un runtime déjà
qualifié provenant d'un autre environnement de compilation peut être fourni avec
`--runtime <directory>`. `--cli <executable>` sélectionne la CLI du contrôleur
de flotte.

Pour un lot de développement local terminé, utilisez la commande native
local-sync (ou local-auto lorsque le périmètre des stacks locales est
inchangé) :

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

La préparation retourne une revue de la supervision, de la Console et des
sélections exactes de stacks locales. L'application du condensat peut redémarrer
ces applications ; examinez d'abord le périmètre et les limites de récupération.
Après une interruption, inspectez le statut. Si le candidat sert déjà l'état
examiné, utilisez `local-sync --review <sha256> --reconcile` ; cela constate
l'acceptation complète sans rien redémarrer. Demandez une restauration avec
`local-sync --review <sha256> --rollback` si nécessaire. Une observation
d'acceptation expirée reste non confirmée et n'autorise pas d'elle-même un autre
redémarrage. Définissez `OMNITRON_DEV_CACHE` ou utilisez `--cache-dir` pour
conserver les builds vérifiés entre les lots. Le statut, la réconciliation et la
récupération réutilisent les preuves conservées et ne lancent pas de build. Les
commandes locales complémentaires incluent `local-stage` (préparer les artefacts
candidats sans les appliquer), `local-cleanup` (`--status` pour inspecter les
caches de build, ou `--installed --status` et `--installed --review <sha256>`
pour retirer les runtimes installés non référencés sous
`$OMNITRON_HOME/runtime/releases/` tout en protégeant les 5 versions les plus
récentes, les arborescences récemment modifiées et les références actives/de
retour arrière/Docker), `revalidate` (exécuter
`stack revalidate --checkout-restart` via une CLI scellée `--reader-commit`),
`reattest` (confirmer le lancement préservé d'un projet local) et
`local-sync --reserve-console` / `--discard-console` pour gérer les réservations
de conteneurs de la Console. Les commits locaux propres réutilisent une
arborescence `node_modules` figée et vérifiée sous `.runtime-build.lock`, tandis
que les vérifications d'espace de build échantillonnent l'espace libre toutes
les 2 secondes (y compris la détection automatique du volume sous-jacent des
images disque macOS ; augmentez le plancher de capacité de 1/64, borné entre 1 et
8 GiB, avec `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Pour les déploiements Linux sans surveillance et les remplacements directs à
froid A→C de systèmes hôtes, utilisez les commandes de déploiement unifiées et le
générateur de lanceur :

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` gère `kind: 'platform'` (transitions Linux directes A→C),
`kind: 'owner'` (`ownerAdapter` fourni par le projet avec maintenance de
l'ingress hôte) et les politiques de stacks enregistrées (`stackAuto`).
`xec host-client` écrit un lanceur en `0700` qui abandonne les privilèges root
via `runuser` pour exécuter la CLI du compte de service enrôlé.

Pour une transition du backend uniquement, les commandes séparées ci-dessous
préservent le propriétaire d'exécution. Xec exécute le propre Node et la propre
CLI du candidat scellé afin que les vérifications d'admission comprennent ses
exigences ; `--cli` ne peut pas substituer une ancienne CLI pour ces opérations
locales de vérification et d'application :

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Ces commandes conservent le propriétaire d'exécution. Une transition requise du
propriétaire, du gardien ou du schéma est signalée par Omnitron et doit suivre
son propre plan examiné ; elle n'est jamais silencieusement intégrée à une mise
à jour du backend. La mise à jour du conteneur Console constitue également une
opération de service distincte lorsque sa configuration de déploiement l'exige.

La répétition CI exécute la release via la véritable CLI Xec sur un registre en
boucle locale. Elle couvre la publication partielle, la visibilité différée, les
condensats en conflit et les références Git exactes. Les tests de qualification
couvrent les tâches en échec ou ignorées, les réponses de distribution perdues,
les builds repris et les preuves incomplètes. Les tests de mise à jour
vérifient que la planification ne peut pas activer un backend et qu'une
activation incertaine n'est pas répétée.

## Signaler un problème {#report-a-problem}

Incluez les versions des paquets, la version de Node.js, le système
d'exploitation, le comportement attendu, le comportement observé et une
reproduction minimale dans une
[issue sur le code source](https://github.com/omnitron-dev/omni/issues/new).
Signalez les problèmes de documentation dans le
[dépôt du site web](https://github.com/omnitron-dev/website/issues/new).
Pour les signalements de sécurité, suivez la
[politique de sécurité](./security.md).

Les contributions relèvent de la licence MIT du projet.
