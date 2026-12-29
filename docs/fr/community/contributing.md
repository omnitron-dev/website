---
sidebar_position: 1
id: "fr/community/contributing"
slug: "/fr/docs/community/contributing"
title: "Contribuer"
description: "Configurer le dépôt source ou de documentation et vérifier une modification ciblée."
locale: "fr"
canonicalId: "community/contributing"
canonicalSha256: "7caf111c4e182054"
---

# Contribuer {#contributing}

Omnitron maintient deux dépôts publics :

| Dépôt | Contenu |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Environnement d'exécution, paquets, superviseur, CLI et console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Ce site de documentation |

Chaque dépôt possède son propre manifeste de paquets et son propre fichier de
verrouillage (lockfile). Choisissez leurs emplacements indépendamment. Les
vérifications des sources de la documentation prennent comme argument explicite
le chemin vers une copie locale d'Omni obtenue séparément ; le site web ne le
détecte pas depuis un répertoire parent. Remplacez les exemples de chemins
absolus ci-dessous par vos propres chemins.

## Travailler sur l'environnement d'exécution {#work-on-the-runtime}

Utilisez les [prérequis de l'environnement d'exécution](../getting-started/installation.md#prerequisites) pour les paquets que vous compilez et la version de pnpm déclarée dans le `package.json` de l'espace de travail.
Docker est nécessaire pour les tests qui utilisent des services externes. [Vérifiez l'accès aux paquets](../getting-started/package-registry.md#access) avant l'installation. Le projet achemine les paquets de la plateforme et les dépendances tierces via le registre Omnitron. Les installations ordinaires ne nécessitent aucun compte.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Exécutez les vérifications des paquets concernés avant les vérifications globales de l'espace de travail :

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

La commande `pnpm -F @omnitron-dev/omnitron typecheck` d'Omnitron vérifie
l'implémentation Node.js et chaque test serveur. `typecheck:tests` exécute cette
dernière vérification seule. Les fixtures serveur conservent les paramètres
stricts du backend, avec la résolution de modules utilisée par Vitest.
`pnpm -F @omnitron/console typecheck` vérifie l'implémentation navigateur et
tous les tests de la Console par rapport aux mêmes contrats Prism et
navigateur. Ces commandes s'exécutent dans le job typecheck de la CI de
l'espace de travail. Un test qui s'exécute avec succès doit également satisfaire
ses types publics actuels ; ne masquez pas des champs de fixture obsolètes ou des
preuves manquantes derrière des transtypages.

Passez les chemins de tests directement aux scripts pnpm, par exemple :

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

La commande `pnpm test` à la racine exécute la suite de l'espace de travail.
`pnpm test:ci` démarre un projet Compose dédié, exécute cette suite et supprime
ses ressources de test en cas de succès ou d'échec. La CI exécute la suite
complète en plus des contrôles ciblés de publication et de sécurité ; la
réussite d'un contrôle ciblé ne remplace pas l'exécution complète. Pour des
tests locaux répétés, utilisez plutôt `pnpm test:up` et `pnpm test:down`. Les
suites s'appuyant sur Redis utilisent également une véritable infrastructure de
test en CI. `USE_MOCK_REDIS=true` est un mode explicite réservé aux tests
unitaires ; un Redis indisponible ne le sélectionne pas silencieusement. Lisez
[Tests](../testing/index.md) pour connaître les distinctions entre les tests
unitaires, d'intégration et multi-environnements.

## Mettre à jour les dépendances ensemble {#update-dependencies-together}

Mettez à jour les manifestes et le fichier de verrouillage dans une copie locale
isolée, puis compilez et testez avant de modifier un déploiement en cours
d'exécution. Utilisez la version du gestionnaire de paquets épinglée dans
`package.json` ; une version plus ancienne de pnpm ne peut pas lire tous les
fichiers de verrouillage produits par pnpm 12. L'espace de travail conserve les
règles de résolution, les correctifs et les autorisations explicites de scripts
de cycle de vie dans `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Examinez les migrations de versions majeures et les plages de dépendances
paires. Une surcharge de sécurité transitive franchissant une version majeure
nécessite des vérifications de compatibilité pour l'API consommatrice réelle ;
modifier sa résolution seule n'établit pas la compatibilité. Conservez les
vérifications de la chaîne d'approvisionnement du gestionnaire de paquets et
examinez les exceptions spécifiques à une version. Exécutez les vérifications
pour les chemins d'exécution, de navigateur et de CLI concernés.

L'espace de travail utilise l'organisation pnpm hissée déclarée dans
`pnpm-workspace.yaml`. Elle active les archives `bundledDependencies` standard
pour la chaîne d'outils d'extraction de la base de connaissances : `ts-morph`
et son arbre de dépendances sont empaquetés à partir du fichier de verrouillage
testé. Cela conserve l'implémentation corrigée de glob dans le paquet publié.
Les consommateurs choisissent leur propre organisation d'installation et n'ont
pas besoin des surcharges de l'espace de travail d'Omnitron. Réinstallez avec
`pnpm install --frozen-lockfile` lors d'un changement d'organisation de
l'espace de travail ; une configuration locale du gestionnaire de paquets ne
doit pas remplacer l'organisation suivie.

L'espace de travail installe le compilateur natif TypeScript 7 sous le nom
`@typescript/native` et l'API Compiler compatible actuelle sous le nom
`typescript` via l'alias npm `@typescript/typescript6`. `tsc` utilise le
compilateur natif ; ESLint et l'outillage basé sur l'API utilisent le paquet de
compatibilité. Les deux sont des outils de développement, pas des prérequis
d'exécution pour les applications.

`pnpm check:packages` empaquette chaque espace de travail public et vérifie que
tous les exports, types et points d'entrée de commande déclarés existent dans
l'archive. La CI l'exécute après la compilation. Ajoutez
`--install-consumer /absolute/new/directory` pour tester les archives dans
trois installations indépendantes. L'environnement d'exécution CLI et Lumen
utilisent chacun un `npm install` ordinaire. Le SDK complet s'installe à partir
d'un fichier de verrouillage neuf avec `npm ci`. Chaque installation vérifie les
archives et audite ses dépendances de production. La préparation d'une
publication exige cet audit et les vérifications publiques de l'environnement
d'exécution, notamment l'extraction TypeScript et une écriture/lecture de journal
SQLite. Un audit indisponible ou une vulnérabilité signalée fait échouer la
préparation ; un audit propre de l'espace de travail ne peut pas se substituer à
cette vérification côté consommateur.

Lorsqu'une bibliothèque embarque une dépendance de développement, listez son
nom exact dans `package.json#tsup.noExternal` et utilisez cette liste dans la
compilation tsup. La vérification des sources accepte cette entrée de
compilation ; la vérification des archives rejette toute importation JavaScript
ou déclaration de type qui nécessiterait encore le paquet sur la machine d'un
consommateur.

Netron React fournit des déclarations ESM et CommonJS. Le paquet de test
utilise la prise en charge native `require(esm)` de Node.js 22.12+ pour ses
conditions d'entrée CommonJS. Validez les applications consommatrices par
rapport aux mêmes artefacts de paquets et assurez-vous que Titan est résolu en
une seule instance par application. Conservez le fichier de verrouillage, les
artefacts et l'instantané d'état précédents pour permettre un retour arrière.
Une expérience immuable qui épingle un environnement d'exécution plus ancien
nécessite un enregistrement distinct pour un environnement mis à niveau ;
remplacer ses empreintes enregistrées modifie l'expérience au lieu de la
reproduire.

L'espace de travail Omnitron épingle Xec dans son manifeste racine. Les
manifestes de paquets et le fichier de verrouillage validé identifient chaque
dépendance et son intégrité. La configuration de l'espace de travail déclare
les surcharges et les correctifs. Vérifiez la version étiquetée lors de la
reproduction d'anciennes compilations, y compris les archives enregistrées sous
`vendor/`. Exécutez les vérifications des dépendances et des consommateurs de
paquets lors de la mise à jour de ces entrées ; n'ajoutez pas de second
transport SSH à Omnitron.

Depuis Omnitron 0.4.13, la restauration de sauvegarde requiert le contrat de
propriété d'exécution de Xec Core 0.13.2. La préparation d'une publication
vérifie à la fois la dépendance applicative déclarée et le paquet installé avant
de modifier les versions ou de démarrer une compilation. Les compilations
locales isolées répètent cette vérification après une installation figée. Lors
de la mise à jour de ce contrat, publiez le paquet Xec requis et mettez à jour
le fichier de verrouillage avant la préparation ; un contrat manquant échoue
explicitement. Les archives scellées existantes peuvent toujours être
inspectées ou publiées sans les recompiler. Le pilote du dépôt reste la CLI
publiée épinglée ; un binaire Xec compilé localement ne remplace pas un contrat
d'exécution publié requis.

Un consommateur qui développe à partir des sources d'Omnitron peut utiliser des
dépendances relatives `link:` vers une copie locale unique. Gardez ses
manifestes et les surcharges de l'espace de travail en cohérence. Le générateur
de publications reproduit cette organisation avec des clones Git propres et
vérifie que chaque lien vers le framework se résout dans le clone sélectionné.
Les fichiers de verrouillage de pnpm 12 contiennent des documents YAML distincts
pour l'outillage et les paquets applicatifs ; l'outillage de publication lit le
graphe d'importateurs applicatifs à travers ces documents.

## Travailler sur la documentation {#work-on-the-documentation}

Clonez le site web dans un répertoire de votre choix. Une copie locale d'Omni
n'est pas nécessaire pour installer, prévisualiser ou compiler le site avec son
moteur de rendu publié :

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Le serveur de développement affiche son URL locale. Exécutez les vérifications
suivantes depuis la racine du dépôt du site web avant de soumettre une
modification :

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

La compilation de production rejette les liens de pages et les ancres cassés.
Testez la recherche sur une compilation de production avec `pnpm serve` ;
l'index de recherche local est généré lors de la compilation.

Les vérifications de l'inventaire des sources nécessitent en plus la révision
source d'Omni enregistrée dans `src/data/api-index.json`. Pour une modification
portant uniquement sur la prose, les commandes suivantes créent une copie
locale séparée des sources à cette révision. Exécutez-les depuis la racine du
site web et choisissez une destination inutilisée pour `OMNI_SOURCE_DIR` ; elle
n'a pas besoin de partager un répertoire parent avec le site web :

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Ces vérifications d'inventaire ne nécessitent pas d'installer ni de compiler
l'environnement d'exécution Omni. Pour une copie locale existante des sources,
définissez `OMNI_SOURCE_DIR` sur son chemin absolu et vérifiez son commit avec
`git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` avant d'exécuter
`pnpm check:source "$OMNI_SOURCE_DIR"` depuis la racine du site web.

Ces vérifications comparent les inventaires, les commandes CLI, les
sous-chemins de paquets, les valeurs par défaut, les noms de services et la
couverture du catalogue avec les sources. Elles vérifient également l'index
d'API généré par rapport au commit exact de cette copie locale. Elles
n'établissent pas que chaque exemple de documentation fonctionne ; exécutez les
exemples que vous modifiez.

Lorsque vous documentez des API publiques plus récentes, définissez
`OMNI_SOURCE_DIR` sur la copie locale propre et validée de la plateforme
contenant ces modifications. Depuis la racine du site web, exécutez
`pnpm docs:api "$OMNI_SOURCE_DIR"` et examinez l'index généré avec les
modifications du guide. Poussez ce commit exact d'Omni avant de pousser le site
web : la CI le récupère avant de vérifier la documentation, et les liens de
déclaration pointent vers lui. Une révision source non publiée échoue lors de la
récupération avec `upload-pack: not our ref` ; poussez les sources révisées et
relancez la vérification sans modifier l'épinglage. Le moteur de rendu du site et
les exemples interactifs continuent d'utiliser les versions publiées de Lumen et
Prism figurant dans le fichier de verrouillage du site web.

## Rédiger une page utile {#write-a-useful-page}

Énoncez d'abord le résultat attendu et les prérequis. Utilisez des noms de
fichiers complets pour les exemples exécutables et identifiez clairement les
extraits comme des extraits. Expliquez les valeurs de configuration par défaut,
les erreurs, le comportement du cycle de vie et l'étape opérationnelle suivante
lorsqu'ils concernent le lecteur.

- Utilisez la casse de phrase, des langages de code explicites et des liens relatifs.
- Limitez les références tierces aux dépendances ou intégrations réelles.
- Utilisez des noms d'exemple neutres et des domaines d'exemple réservés.
- Pointez vers des chemins sources publics qu'une copie locale fraîche peut résoudre.
- Marquez les propositions comme **Design RFC** et distinguez-les des API livrées.
- Ajoutez la page à `src/data/sidebars.json` afin que les lecteurs puissent la découvrir.

## Modifier le code {#change-the-code}

Suivez les conventions existantes du paquet et les instructions du dépôt. Lors
d'un remaniement, supprimez les implémentations remplacées, les alias et leurs
appelants dans la même modification. Mettez à jour ensemble les exports publics,
les tests et la documentation, et documentez la migration lorsque le contrat
public change. Pour une correction de bogue, ajoutez un test de non-régression
qui reproduit le comportement défaillant.

Gardez les importations de types uniquement explicites et utilisez les extensions
`.js` pour les importations ESM relatives. Utilisez la configuration de lint et
de formatage du dépôt.

## Soumettre une modification {#submit-a-change}

Ouvrez une pull request ciblée dans le dépôt que vous avez modifié. Décrivez le
problème, le comportement résultant et les vérifications que vous avez
réellement exécutées. Liez une pull request de documentation associée lorsque
le code et le manuel doivent évoluer ensemble.

Utilisez un titre de commit conventionnel descriptif, tel que
`fix(titan-cache): invalidate tagged entries` ou
`docs(netron): explain HTTP startup`.

## Processus de publication {#release-process}

Le dépôt utilise Xec comme moteur de script. Exécutez les recettes versionnées via
la CLI épinglée installée par `pnpm install --frozen-lockfile` ; `pnpm release` constitue
le même point d'entrée que `pnpm exec xec release`. Aucun environnement temporaire de publication
ni configuration shell personnelle n'est requis.

Les implémentations résident dans `.xec/commands/` : `release`, `release-build`,
`check-packages`, `reproduce` et `update`. Elles enregistrent leurs options, leurs arguments
et les sous-commandes de mise à jour directement auprès de Xec ; il n'existe ni second analyseur d'arguments
ni script de publication alternatif. Utilisez `pnpm exec xec release --help`,
`pnpm exec xec update --help` ou le `--help` d'une sous-commande spécifique. Les options inconnues,
les arguments supplémentaires et les opérations de publication conflictuelles échouent avant l'exécution.

Depuis une branche `main` propre, choisissez une `VERSION` stable inutilisée et consignez
les changements sous `## [Unreleased]` dans `CHANGELOG.md`. Inspectez l'inventaire des paquets et le plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

La simulation vérifie la disponibilité du tag distant et des paquets sans réserver la
version. Pour une publication complète, le responsable désigné exécute la commande suivante
sur l'hôte opérateur. **Cette opération pousse les sources et un tag, publie
les paquets et crée la release GitHub.** Elle laisse intacts les services en cours d'exécution.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` demande une préparation Linux sur GitHub et attend les tâches CI sources
requises sur le commit exact. Xec vérifie le lot scellé et le tag avant que l'outil
de publication local puisse procéder au téléversement. Le reçu final `complete: true`
intervient après les vérifications de l'archive, de la version, de la révision Git et des notes de version.
`--published` compare les métadonnées du registre public avec le tag GitHub et
l'inventaire indépendamment des archives locales.

### Préparation locale {#prepare-a-release-locally}

Pour une préparation locale distincte suivie d'une publication ultérieure, partez du
commit source exact.

```sh
pnpm exec xec release <version> --prepare
```

Cette commande valide les versions publiques synchronisées, compile et vérifie les archives
des paquets dans un export source isolé, puis crée un tag annoté local après acceptation
côté consommateur. La publication utilise ces archives acceptées. La comparaison indépendante
des builds, la CI et la transition/restauration native relèvent de la qualification d'exécution
distincte ci-dessous ; la publication npm n'exige pas cette qualification et n'active aucune installation.

Le producteur compile et fige son environnement d'exécution une seule fois. Xec empaquette chaque paquet
public une seule fois, y ajoute sa provenance source exacte, le valide et conserve le lot immuable
résultant avant l'acceptation côté consommateur. Les vérifications consommateur lisent ces mêmes
octets d'archive ; elles n'empaquettent jamais de substitut. Ce contrat nécessite Xec Ops publié.
Pour Omnitron 0.4.43, l'espace de travail et la CLI épinglent des paquets Xec compatibles
dans `^0.13.10`. Conservez le fichier de verrouillage versionné.

Si l'acceptation échoue, relancez `--prepare` depuis le même commit propre et les mêmes entrées.
Xec vérifie `producer.json` ainsi que chaque archive, puis exécute l'acceptation dans un nouvel
instantané contenant uniquement les sources. Il installe les outils de vérification mais ne recompile
pas le producteur. Le fichier final `release.json` n'est écrit qu'après réussite de l'acceptation
et du nettoyage. Une entrée modifiée ou une archive endommagée entraîne un refus explicite, et non
un défaut de cache qui lancerait silencieusement une autre compilation.

La qualification d'exécution vérifie le premier build accepté et effectue un build supplémentaire
à partir d'un checkout vierge et d'une installation figée. La préparation et la qualification d'exécution
utilisent donc deux builds propres indépendants au total. Tous deux utilisent le même commit, la même version
de Node, la même plateforme, la même architecture, la même version épinglée de pnpm et la même politique
de build, avec les lectures du cache de build désactivées. L'environnement est explicitement remplacé plutôt
que superposé : les paramètres système/outils/cache requis et les entrées publiques Vite sont sélectionnés ;
l'autorité du démon et les identifiants Turbo ambiants sont exclus. Les reçus lient les empreintes
d'environnement et de configuration, le fichier de verrouillage figé et la fermeture des pilotes Xec installés
sans enregistrer de valeurs d'identifiants. `NODE_OPTIONS` peut définir des limites de ressources et de diagnostic,
mais ne doit pas injecter de chargeurs externes dans le producteur. Les deux producteurs exécutent
les builds de dépendances en attente selon la politique pnpm versionnée sans restaurer les caches d'effets de bord natifs.
L'environnement d'exécution scellé, la Console et les archives de paquets normalisées doivent correspondre.
Des preuves de préparation manquantes, modifiées ou incompatibles interrompent la qualification.
Les tâches CI et natives continuent d'effectuer leurs propres builds spécifiques à chaque cible. Le contrôle
autonome `pnpm check:reproducibility` exécute deux nouveaux builds lorsqu'aucune préparation n'est fournie.

Au sein de chaque build d'espace de travail, `pnpm build` déclenche `build` et `build:titan` dans
un seul graphe Turbo, de sorte que les prérequis partagés s'exécutent une seule fois tout en conservant
l'ordre déclaré. La tâche de test complète de l'espace de travail achève ce build avant d'exécuter
`pnpm test:ci --only` avec `TURBO_FORCE=true` : chaque test de paquet normal s'exécute
sans restaurer de résultats en cache, et ses prérequis de build sont déjà présents.
La commande développeur ordinaire `pnpm test:ci` continue de compiler les prérequis. Ces
évolutions suppriment le travail redondant ; la durée totale d'une publication dépend des exécutions
locales et distantes achevées.

La tâche CI de reproductibilité installe ce même espace de travail figé avant d'exécuter
`pnpm check:reproducibility`, qui invoque le moteur Xec épinglé. Un exécuteur vierge
ne dépend ni d'un Xec installé globalement ni des artefacts de build d'une autre tâche.

Exécutez la qualification d'exécution pour la transition d'une installation gérée :

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` ne pousse que la branche source exacte pour la CI ; omettez cette option lorsque la publication
Git est gérée séparément. La comparaison indépendante des builds, la CI et la transition/restauration native
s'exécutent simultanément. `.xec/release-policy.mjs` sélectionne l'exécuteur CI et les versions exactes de Node.
Ce dépôt utilise GitHub Actions ; le déploiement d'applications ne nécessite pas GitHub.

La qualification lie chaque résultat au commit candidat, au backend précédent, à la politique
et à la version de Node utilisée pour le build. Elle exige toutes les tâches CI configurées ainsi que
la transition et la restauration natives sur chaque version de Node configurée. Ces vérifications autorisent
les mises à jour d'exécution ; l'acceptation npm seule ne suffit pas. Une réponse perdue lors du déclenchement
d'un workflow est réconciliée grâce à son intention enregistrée ; répéter la commande ne déclenche pas de doublon.
Une exécution native en échec reste en échec. Inspectez-la avant de relancer explicitement
l'exécution GitHub ; Xec observe sa nouvelle tentative lors de la reprise de la qualification.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Les preuves de préparation sont conservées sous
`.release-artifacts/qualification/<commit>/preparation/` : le fichier `BUILD.json` de l'environnement d'exécution
enregistre la production, tandis que `PREPARATION.json`, `sdk/` et `sdk-inventory.json`
ne sont finalisés qu'une fois le lot accepté scellé par Xec. `BUILD.json` seul
ne constitue ni une acceptation côté consommateur ni une autorité de publication. Le répertoire de qualification conserve
`qualification.json` avec les preuves de chaque étape, ainsi que le fichier `QUALIFICATION.json`,
les archives d'exécution et celles du SDK du build indépendant accepté. Lors d'une reprise, les étapes
terminées sont revérifiées et réutilisées. Un répertoire de build partiel ne constitue pas un reçu
complet. Répéter `--qualify` reprend cette qualification d'exécution ; cela ne publie pas les paquets.

`pnpm exec xec release <version> --status` vérifie les archives npm acceptées et
les reçus de publication sans build, sans déclenchement de workflow et sans modification des reçus. Cette commande
indique l'état de préparation à la publication, et non l'état de préparation à l'activation de l'exécution.

La CI native conserve les environnements d'exécution Linux réellement testés. Xec les télécharge, vérifie
leur source, leur exécution, leur tentative, la somme de contrôle de l'archive et l'empreinte de l'environnement
d'exécution, puis les extrait avec le validateur d'archives d'Omnitron. Pour utiliser un volume de build externe,
placez le checkout de publication, le répertoire temporaire et les caches du gestionnaire de paquets sur ce volume.
Sous Unix, Xec exige que `.release-artifacts` et son répertoire de version soient de véritables
répertoires appartenant à l'opérateur de publication avec les droits `0700`. Terminez depuis ce
checkout avec `origin` pointant vers le dépôt du projet.

La préparation des paquets met à l'épreuve la CLI et Netron React ensemble, le SDK public
complet et Lumen de manière autonome. Les vérifications SSR, MCP et navigateur de Lumen utilisent le
paquet installé et ses dépendances optionnelles. Inspectez `release.json`, les
empreintes SHA-512 et `NOTES.md` sous `.release-artifacts/<version>/<commit>/`.

Publiez le lot scellé :

```sh
pnpm exec xec release <version> --finish --managed-registry
```

La publication vérifie l'inventaire des archives acceptées, les reçus canoniques de production et
d'acceptation, le commit source, la recette, la politique et le fichier de verrouillage des dépendances.
Une acceptation manquante, un nettoyage incomplet ou des preuves modifiées empêchent la publication. Elle ne répète ni les builds,
ni les vérifications consommateur, ni le hachage de l'arborescence d'exécution ; le processus de publication
peut utiliser une version de Node ou un environnement différent du producteur enregistré.

Seul l'outil de publication géré peut téléverser les archives scellées. Le workflow GitHub
télécharge les dépendances de manière anonyme et ne peut pas publier. L'opérateur local
a besoin de la poussée CI source réussie pour la révision exacte sur `main`, même pour un lot préparé séparément.

### Accès au registre et récupération {#browser-approval-for-a-package-batch}

Conservez le commit de version d'origine, le tag annoté et le répertoire
`.release-artifacts/`. Exécutez `pnpm exec xec release "$VERSION" --status` pour
déterminer ce qu'il reste à faire.

| Observation | Étape suivante |
| --- | --- |
| `waiting-for-preparation` | Répétez l'option initiale `--ship --managed-registry` sur le même commit pour localiser la requête GitHub enregistrée. |
| `awaiting-acceptance` | Répétez `--prepare` pour une préparation locale. Xec réutilise les archives scellées. |
| `prepared` | Utilisez `--finish --managed-registry`. Xec vérifie l'ensemble du lot avant de pousser le tag. |
| `partial-publication` | Vérifiez les reçus de téléversement d'origine. Une fois toute incertitude levée, utilisez `--resume --managed-registry` avec le tag distant exact. |
| `registry-receipts-complete` | Vérifiez `--published`. Récupérez séparément la release GitHub si elle est manquante. |

Un téléversement incertain peut déjà avoir réussi. Confirmez la version
enregistrée auprès de l'opérateur du registre avant de continuer. Conservez le
journal intact. Un second téléversement ne doit pas être tenté à titre de test.

Pour récupérer une release GitHub manquante, définissez `CHECKOUT` sur la racine
d'une extraction propre du tag d'origine contenant ses archives, ses notes et
ses reçus d'origine. Le pilote actuel vérifie le tag ainsi que les archives
téléchargées et peut créer la release GitHub. Il ne peut ni téléverser de
paquets ni modifier une release existante.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corriger un brouillon non soumis {#correct-an-unsubmitted-draft}

Si la qualification détecte un défaut après la préparation locale, conservez le
commit préparé dans une extraction propre du même dépôt avec ses archives
d'origine. Committez le correctif sur `main`, puis exécutez
`pnpm exec xec release <version> --supersede <old-checkout>` depuis `main`.
Xec vérifie les anciens artefacts scellés, rejette tout journal de publication
ou tag distant, et préserve l'objet annoté sous `refs/release-attempts/` avant
de supprimer l'ancien tag local via une opération de comparaison et échange
(compare-and-swap). Il ne modifie jamais une version npm ni une référence
distante. Répétez ensuite la préparation sur le nouveau commit. Une release
déjà soumise doit reprendre exactement ses octets d'origine ou utiliser une
nouvelle version.

### Mises à jour gérées par le contrôleur {#managed-controller-updates}

Xec coordonne la mise à jour via l'API de cycle de vie existante d'Omnitron. Le
démon gère les vérifications de rôle, les épinglages d'exécution immuables, les
verrous d'opération, la progression et la restauration (rollback). Xec n'arrête
pas les services via SSH et n'implémente pas un autre propriétaire de processus.

Depuis l'extraction qualifiée, préparez les nœuds distants enregistrés
sélectionnés :

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

La recette importe les environnements d'exécution natifs conservés, prépare les
variantes correspondantes et retourne le plan Omnitron durable. Elle ne les
active pas. Passez en revue ce plan et son impact avant de l'appliquer :

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Une opération bloquée ou incertaine conserve son reçu et retourne un code de
sortie non nul accompagné du motif du contrôleur. Une incompatibilité de
migration nécessite une transition de base de données distincte ; la recette ne
contourne pas ce refus.

Utilisez `--request-id <uuid>` pour réutiliser une requête de planification
connue. Après la perte d'une réponse d'activation, inspectez ou réconciliez cet
identifiant ; ne relancez jamais une activation à l'aveugle. Un environnement
d'exécution déjà qualifié provenant d'un autre environnement de compilation peut
être fourni avec `--runtime <directory>`. `--cli <executable>` sélectionne la
CLI du contrôleur de flotte.

Pour un lot de développement local terminé, utilisez la commande native
local-sync :

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

La préparation retourne un récapitulatif de la supervision, de la Console et des
sélections exactes de piles locales. L'application du condensat (digest) peut
redémarrer ces applications ; examinez d'abord le périmètre et les limites de
récupération. Après une interruption, inspectez le statut. Si le candidat sert
déjà l'état examiné, utilisez `local-sync --review <sha256> --reconcile` ; cela
constate l'acceptation complète sans rien redémarrer. Demandez la restauration
avec `local-sync --review <sha256> --rollback` si nécessaire. Une observation
d'acceptation expirée reste non confirmée et n'autorise pas d'elle-même un
autre redémarrage. Définissez `OMNITRON_DEV_CACHE` ou utilisez `--cache-dir`
pour conserver les builds vérifiés entre les lots. La consultation du statut,
la réconciliation et la récupération réutilisent les preuves conservées et ne
lancent pas de build.

Pour une transition limitée au backend, les commandes distinctes ci-dessous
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

La répétition en CI exécute la release via la véritable CLI Xec sur un registre
en boucle locale (loopback). Elle couvre la publication partielle, la visibilité
différée, les condensats conflictuels et les références Git exactes. Les tests
de qualification couvrent les tâches échouées et ignorées, les réponses de
distribution perdues, les builds repris et les preuves incomplètes. Les tests de
mise à jour vérifient que la planification ne peut pas activer un backend et
qu'une activation incertaine n'est pas répétée.

## Signaler un problème {#report-a-problem}

Indiquez les versions des paquets, la version de Node.js, le système
d'exploitation, le comportement attendu, le comportement observé ainsi qu'une
reproduction minimale dans un
[ticket sur le dépôt source](https://github.com/omnitron-dev/omni/issues/new).
Signalez les problèmes de documentation dans le
[dépôt du site web](https://github.com/omnitron-dev/website/issues/new).
Pour les signalements de sécurité, suivez la
[politique de sécurité](./security.md).

Les contributions sont soumises à la licence MIT du projet.
