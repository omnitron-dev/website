---
id: "fr/omnitron/migrations"
slug: "/fr/docs/omnitron/migrations"
title: "Migrations de base de données"
description: "Définissez, inspectez et exécutez des migrations de base de données via l’API et la CLI partagées d’Omnitron."
locale: "fr"
canonicalId: "omnitron/migrations"
canonicalSha256: "13cea7bfdb82a90d"
---

# Migrations de base de données {#database-migrations}

Utilisez `@omnitron-dev/omnitron/migration` pour définir, exécuter et inspecter
les migrations. `omnitron migrate` utilise cette même API. Les applications
n’ont besoin ni d’une dépendance Kysera distincte, ni d’une seconde CLI de
migration.

## Démarrer avec une seule configuration {#start-with-one-configuration}

Installez Omnitron et le pilote utilisé par votre application. Cet exemple
PostgreSQL emprunte un pool via un adaptateur minimal ; il n’initialise pas
Titan DI et ne démarre pas le démon.

```typescript title="omnitron.migrations.ts"
import { Pool } from 'pg';
import {
  defineMigrationConfig, defineSqlMigration, createPostgresMigrationDatabase,
} from '@omnitron-dev/omnitron/migration';
import { describeError } from '@omnitron-dev/omnitron/diagnostics';

export default defineMigrationConfig({
  name: 'application',
  migrations: [
    defineSqlMigration('001_widgets',
      'CREATE TABLE widgets (id integer PRIMARY KEY, label text NOT NULL)',
      'DROP TABLE widgets'),
  ],
  async connect() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1,
      connectionTimeoutMillis: 5_000 });
    pool.on('error', error => console.error(describeError(error)));
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

```bash
omnitron migrate status
omnitron migrate up --dry-run
omnitron migrate up
omnitron --json migrate verify
omnitron migrate down --steps 1
```

`--config path/to/config.ts` sélectionne une autre configuration. La commande par
défaut est `status` ; l’inspection n’applique jamais de migrations. `--daemon`
sélectionne explicitement le registre et la base de données du démon. Cette
option ne peut pas être combinée avec `--config`. `--to NAME` applique un
préfixe inclusif ; `--steps N` n’est valide que pour `down`. Les arguments
invalides ou contradictoires échouent avant même l’ouverture d’une base de
données.

`verify` se termine avec le code de sortie 2 en cas de définitions modifiées, de
fichiers manquants **ou de sommes de contrôle inconnues**. Une opération réussie
renvoie le code 0 ; les autres échecs utilisent un code de sortie non nul et
incluent la cause ainsi que les indications de récupération. La sortie JSON
respecte le contrat habituel d’Omnitron `{ ok, data }` /
`{ ok: false, error, diagnostic }`.

Les écritures directes de migration via la CLI nécessitent une autorité de cycle
de vie autonome. Sur un contrôleur enrôlé, utilisez le
[plan de schéma du backend](./cli.md#backend-replacement) pour les changements de
schéma du démon. Pour un écosystème autonome fournissant des scripts de
migration de paquets, `omnitron infra migrate --dry-run` liste les paquets
résolus dans l’ordre des dépendances.

## Garanties et limites {#guarantees-and-limits}

| Mécanisme | Comportement |
| --- | --- |
| Exécution | Kysera gère le moteur unique, y compris la CLI et les API de compatibilité Titan |
| Verrouillage PostgreSQL | Une connexion dédiée détient le verrou consultatif et exécute les migrations ; un pool d’une seule connexion fonctionne |
| Atomicité par défaut | Chaque corps de migration, ligne d’historique et somme de contrôle sont validés ensemble |
| Atomicité par lot | `transactionMode: 'batch'` valide l’ensemble de l’opération en une fois ; nécessite les transactions et l’arrêt en cas d’erreur |
| Inspection | `status`, `inspect` et les simulations ne créent pas de tables et n’adoptent pas l’historique |
| Intégrité | Les définitions SQL possèdent des empreintes de contenu ; les fonctions de rappel arbitraires doivent fournir un `checksum` stable |
| Restauration | Les définitions manquantes ou les gestionnaires `down` manquants rejettent l’ensemble du plan avant toute restauration |
| Nouvelle tentative | Aucune nouvelle tentative aveugle après une erreur de connexion ambiguë ; inspectez d’abord l’historique durable |
| Nettoyage | Les commandes ferment les connexions qu’elles possèdent et conservent à la fois les erreurs d’opération et de nettoyage |

Les nouvelles exécutions de migration du démon sur PostgreSQL et sur SQLite
local enregistrent les sommes de contrôle via ce même moteur. Les anciennes
définitions procédurales du démon portent des empreintes source SHA-256
déclarées, vérifiées par rapport à leurs fichiers source immuables en CI ; la
transpilation et les chemins d’installation ne les modifient pas. Les nouvelles
définitions SQL utilisent `defineSqlMigration` pour dériver leur empreinte
directement depuis le SQL.

Une base de données vierge doit réussir `omnitron --json migrate up --daemon`
suivi de `omnitron --json migrate verify --daemon`. Les anciennes lignes du
journal sans somme de contrôle restent `unverified` : ni l’inspection ni un
autre `up` n’inventent d’intégrité historique ni ne remplacent les horodatages
d’exécution enregistrés. L’ajout d’une déclaration de somme de contrôle ne
réécrit ni les corps de migration existants ni l’historique. La mise à jour
d’un démon avec ces déclarations nécessite un gardien prenant en charge la
[transition de métadonnées vérifiée](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidate signale un gardien trop ancien avant de modifier l’état du
cycle de vie ; cela est distinct de l’application d’une migration de schéma ou
de l’adoption d’empreintes historiques.

PostgreSQL et SQLite prennent en charge les changements de schéma
transactionnels. Le DDL de MySQL peut valider implicitement, le mode par lot
refuse donc MySQL. SQLite ne dispose pas de verrou consultatif inter-processus :
des écritures concurrentes peuvent échouer avec une erreur d’occupation.
Sérialisez les déploiements et gérez explicitement cet échec. Un processus qui
possède un pool de pilote doit observer ses événements d’erreur asynchrones
autant que les promesses de requête rejetées.

Le mode par lot attend un handle de base de données racine, et non une
transaction appartenant à l’appelant. Les hooks de fin d’exécution des plugins
s’exécutent après la validation du lot. `MigrationHookError.applied` signifie
que le changement en base de données a bien été validé même si son observateur
a échoué : ne relancez pas le corps de la migration pour réparer un observateur.

## Adopter une application existante {#adopt-an-existing-application}

Préservez le journal déployé, les noms de version, l’encodage des sommes de
contrôle et l’identité de verrouillage. Ne créez pas un second journal et ne
déduisez pas l’exécution à partir de l’existence des tables.

```typescript
import { createMigrationRunner, createMigrationHistory } from '@omnitron-dev/omnitron/migration';

const runner = createMigrationRunner(db, migrations, {
  advisoryLockKey: 'application.schema',
  history: createMigrationHistory({
    tableName: 'schema_migrations', keyColumn: 'version', keyType: 'integer',
    executedAtColumn: 'applied_at', checksumTable: 'schema_migration_checksums',
  }),
});
```

Les identités de verrouillage textuelles utilisent `hashtext` de PostgreSQL,
compatible avec les applications qui utilisaient auparavant
`pg_advisory_xact_lock(hashtext(...))`. Conservez cette identité inchangée lors
d’un déploiement progressif. Les nouvelles applications utilisent une somme de
contrôle en ligne et un `execution_order` monotone ; les journaux existants
doivent activer explicitement la prise en charge de leur structure réelle.
L’adaptateur refuse une colonne d’ordonnancement demandée qui n’existe pas. La
recherche de l’historique PostgreSQL suit le `search_path` de la connexion ; un
`schema` explicite attache le journal à ce schéma. Une table annexe de sommes
de contrôle configurée n’est créée qu’en écriture ; l’inspection ne la crée
jamais. Des méthodes `MigrationHistory` personnalisées permettent de respecter
les contraintes de stockage existantes sans réimplémenter l’exécution, les
transactions ni le verrouillage.

Une ligne historique sans somme de contrôle est **unverified** (non vérifiée),
et ne prouve pas que la source est inchangée. Après avoir passé en revue les
artefacts appliqués, utilisez les API explicites `adoptChecksums()` ou
`baseline(names)` du runner. Les deux prennent le verrou de migration ; aucune
n’écrase une empreinte existante. Une baseline enregistre l’exécution sans
exécuter le corps de la migration : elle nécessite donc la preuve que le schéma
correspond déjà.

`createHardenedRunner` et `runMigrationCli` préservent le précédent format Titan
de journal, de verrou et de somme de contrôle basée sur la source des fonctions
pour les déploiements existants. Leurs comportements de confiance à la première
utilisation et de tolérance à la dérive lors d’une restauration restent des
politiques de compatibilité ; les nouvelles applications devraient utiliser
`createMigrationRunner`. Les constructeurs d’erreurs hérités sont exportés
sous les noms `LegacyMigrationLockError` et `LegacyMigrationChecksumError`.

## Migrations gérées par la stack {#stack-owned-migrations}

Une dépendance à une base de données n’autorise pas les changements de schéma.
Déclarez un seul propriétaire de migration par son alias d’application ; le nom
de la base de données et le répertoire du paquet peuvent différer :

```typescript
apps: [{ name: 'api-service', cwd: 'apps/api', bootstrap: 'src/bootstrap.ts' }],
infrastructure: {
  services: {
    postgres: {
      preset: 'postgres',
      config: {
        databases: {
          api: {
            migrate: [
              {
                app: 'api-service',
                config: 'src/database/portal.migrations.ts',
                releaseConfig: 'dist/database/portal.migrations.js',
              },
              {
                app: 'api-service',
                config: 'src/database/market.migrations.ts',
                releaseConfig: 'dist/database/market.migrations.js',
              },
            ],
          },
        },
      },
    },
  },
}
```

Une liaison unique peut être un objet plutôt qu’un tableau. Le type
`MigrationBinding` est exporté depuis `@omnitron-dev/omnitron`. Chaque module
exporte le `defineMigrationConfig` existant présenté ci-dessus. Son adaptateur
d’historique, son encodage de somme de contrôle et son verrou restent
indépendants ; le tableau spécifie l’ordre d’exécution, et non un journal
fusionné.

`config` est relatif au `cwd` déclaré par l’application. Le build normal du
paquet doit émettre `releaseConfig` dans son contenu compilé. Les versions
locales sélectionnées et les déploiements distants utilisent exactement ce membre
de l’artefact vérifié. Les membres manquants, modifiés ou sortant du périmètre
refusent l’exécution ; un alias importé conserve le paquet de son producteur. Il
n’y a aucun repli vers un checkout des sources ni vers un autre migrateur.

Le même plan normalisé pilote le démarrage local, le déploiement distant et le
diagnostic. Avant le provisionnement, la stack locale valide la propriété, les
chemins et les destinations de connexion résolues. Avant la première connexion de
migration, chaque configuration est importée et ses définitions sont résolues
dans un processus enfant isolé. Les fabriques de définitions ne doivent que
charger les définitions ; `connect()` gère la création de la connexion.
L’exécution utilise ensuite `executeMigrationOperation` issu du propre SDK de
l’application. Les rappels SQL et de connexion peuvent toujours échouer à
l’exécution ; la pré-vérification ne prouve pas qu’une migration réussira.

Une configuration reçoit l’URL `DATABASE_URL` résolue complète, incluant les
options TLS et de session. Le chemin de la base de données doit correspondre à
la base déclarée. Les options de requête ne peuvent pas remplacer l’hôte, le
port, la base de données ou les identifiants de l’URL. Des propriétaires en
conflit sur une même destination résolue font rejeter le plan. La résolution
gérée des coffres reste intégrée au contrat d’environnement existant de la
stack ; les secrets ne transitent jamais comme arguments de commande.

La préparation des migrations valide `settings.appEnv` pour chaque application
de la stack avant de sélectionner les propriétaires de migration. Les
applications qui ne migrent pas peuvent avoir leurs propres surcharges
d’environnement ; un nom d’application inconnu fait tout de même rejeter le
plan. Chaque migrateur sélectionné ne reçoit que son propre environnement
d’application résolu, y compris les secrets gérés, et non l’environnement des
autres membres de la stack.

Tous les programmes demandés sont préparés avant d’en exécuter aucun. Une
migration en échec bloque l’activation de l’application candidate, et une
migration interrompue n’est jamais relancée automatiquement. Les registres
précédemment validés restent validés : il n’existe pas de transaction globale
entre les registres ou les bases de données. Utilisez des changements de schéma
compatibles, des sauvegardes, ainsi que `status`/`verify` avant de décider
comment reprendre.

Les propriétaires explicites de migration sur des stacks distantes doivent
occuper un seul nœud sans ambiguïté, traité avant les consommateurs. Plusieurs
propriétaires répartis sur différents nœuds sont refusés avant le
provisionnement : le chemin de déploiement actuel ne dispose pas de barrière de
migration globale. Une application répliquée n’est pas réduite silencieusement à
un propriétaire de migration arbitraire.

### Scripts existants {#existing-scripts}

`migrate: true` préserve le programme conventionnel `src/database/migrate.ts` →
`dist/database/migrate.js`, avec le nom de la base de données comme alias
d’application. Pour cette syntaxe de compatibilité, un `cwd` omis ou racine
conserve `apps/<database>` ; un autre `cwd` déclaré prévaut. Le script reçoit
`DATABASE_URL` et les champs de connexion préfixés par l’application du
producteur d’origine. Ce contrat hérité ne peut pas préserver les options de
requête de l’URL et les refuse plutôt que d’ignorer les paramètres TLS ou de
routage. `migrationDir`, qui n’a jamais contrôlé l’exécution, est refusé avec
une recommandation invitant à déclarer une liaison explicite.

L’absence d’activation explicite ou la valeur `false` signifie aucune migration.
Les nœuds distants ne déduisent plus l’autorisation à partir de `DATABASE_URL`
ni de la présence d’un script conventionnel. Les liaisons booléennes héritées
décrivent la base de données locale de chaque nœud ; utilisez un propriétaire
explicite pour une base de données partagée. Les allocations de nœuds non
propriétaires ne provisionnent ni ne migrent jamais les services de leur
contrôleur.

### Prévisualisation et diagnostic {#preview-and-diagnosis}

Pour une stack enregistrée, les migrations s’exécutent via le contrat de revue
et d’exécution `OmnitronProject` du démon (`reviewStackMigrations`,
`migrateStack`, `getStackMigration`) :

```bash
# 1. Inspect resolved owners, migration bindings and review digest without DB writes:
omnitron --json infra migrate --stack sample/dev --dry-run

# 2. Stop applications while keeping database infrastructure online:
omnitron --json stack stop sample dev --keep-infrastructure --dry-run
omnitron --json stack stop sample dev --keep-infrastructure --review <stop-digest>

# 3. Execute that exact reviewed plan with a fresh operation UUID:
omnitron --json infra migrate --stack sample/dev \
  --review <migration-digest> \
  --request-id <operation-uuid>

# 4. Inspect an existing operation receipt without executing or releasing it:
omnitron --json infra migrate --stack sample/dev --status <operation-uuid>

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

L’ajout de `--release <id> --ledger <file>` (un tableau JSON ordonné jusqu’à
512 Kio par programme de migration) passe par
`OmnitronProject.reviewReleaseMigrations` et `migrateRelease`, validant le
registre de chaque programme par rapport aux liaisons PostgreSQL conservées,
examinant au maximum un changement de montage de passerelle en lecture seule
(`gatewayTransition`, `activationAuthorized: false`), signalant les conflits de
ressources actives *avant* l’arrêt de l’application (avec une nouvelle
vérification immédiatement avant l’exécution), et n’admettant le contournement
examiné d’un dump inconnu que sur un conteneur PostgreSQL dont le retrait est
prouvé (`retiredBackup`).

Une commande nue `omnitron infra migrate --stack <project>/<stack>` sans
`--dry-run`, `--status`, ou à la fois `--review <sha256>` et
`--request-id <uuid>` est refusée avant l’ouverture de toute connexion à la
base de données. Réutiliser un `--request-id` existant ne rejoue jamais une
migration ; inspectez plutôt son état avec `--status <uuid>`. L’argument
optionnel `[app]` restreint l’examen ou l’exécution à un seul alias
d’application. `--status` se termine avec un code non nul dès que le `state` du
reçu n’est pas `succeeded`.

Sans `--stack`, sur un écosystème autonome sans politique de migration de stack
enregistrée, `omnitron infra migrate [app] [--dry-run]` résout les paquets du
workspace disposant d’un script `migrate` et exécute `pnpm run migrate` une fois
par paquet dans l’ordre des dépendances. Une politique explicite
`migrate: false` ne bascule jamais vers les scripts du workspace.

Le diagnostic de stack dans la Console et la CLI affiche les propriétaires et
la disponibilité des programmes sans exécuter les configurations ni ouvrir de
connexion à la base de données. L’accès à la base de données, la compatibilité
du schéma et l’achèvement des migrations restent des preuves distinctes. Les
workers d’exécution doivent inspecter leur schéma requis via l’API en lecture
seule du runner plutôt que d’appliquer du DDL au démarrage.

## Vérifier une version de retour avant la première écriture {#post-write-recovery}

Supposons qu'une nouvelle version ajoute une colonne et commence à y écrire. L'application exécutée précédemment risque de ne plus comprendre les lignes stockées. Passez en revue trois versions publiées avant de planifier une répétition.

| Rôle | Question |
| --- | --- |
| `incumbent` | Quelle version sert actuellement le trafic ? |
| `candidate` | Quels fichiers de migration la version proposée ajoute-t-elle ? |
| `recovery` | Quelle version de retour peut préserver cet historique après le début des écritures ? |

Le point d'entrée côté serveur `@omnitron-dev/omnitron/recovery-review` lit les sources Git locales, les manifestes et les archives. Cet utilitaire renvoie les chemins de migration à examiner en QA.

```typescript
import {
  reviewPostWriteRecovery,
  type RecoveryReviewRequest,
} from '@omnitron-dev/omnitron/recovery-review';

export async function migrationsToRehearse(input: RecoveryReviewRequest) {
  const review = await reviewPostWriteRecovery(input);
  return review.addedMigrations;
}
```

Fournissez `registeredRoot` en tant que répertoire physique absolu de configuration et `apps` en tant que liste complète des alias d'artefacts, y compris les charges utiles statiques. Chaque rôle nécessite ses propres `release`, `manifestSha256`, `storeRoot` et `sourceRoot`. Utilisez les octets du manifeste publié ainsi qu'une extraction propre des sources présentant le même préfixe de configuration que le projet enregistré.

Une divergence peut révéler des fichiers non enregistrés, des sources absentes ou des sommes de contrôle modifiées. Conservez les inventaires d'origine et examinez le rôle concerné. `reviewHistoricalMigrationScope` permet d'expliquer la limite historique du producteur pour un empaqueteur pris en charge. Cette fonction n'accorde aucune autorisation de déploiement.

Ce même point d'entrée `@omnitron-dev/omnitron/recovery-review` exporte également les utilitaires de récupération de gestionnaires et de vérification de transcription utilisés lors de la qualification hors ligne :

- `prepareHandlerRecovery(request)` et `stageHandlerRecoveryInputs(request, staging)` valident et préparent les entrées de modification de gestionnaires sur les trois rôles.
- `reviewHandlerRecovery(request, proof)` vérifie le plan de récupération préparé par rapport aux preuves de relecture capturées (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valide les entrées de profil esbuild épinglées (`EsbuildProfile`, `EsbuildPins`) sur l'ensemble des artefacts de version.
- `verifyRecoveryTranscript(input)` vérifie une transcription de récupération enregistrée par rapport aux résultats de qualification attendus (`RecoveryQualificationExpected`).

Une revue des sources réussie laisse néanmoins subsister une question de compatibilité des données. Exécutez le Pipeline de qualification de la récupération dans un environnement QA isolé, sollicitez les nouvelles écritures et vérifiez la version de retour sur ces lignes. Conservez l'identifiant d'exécution réussie et le commit de sonde. Consultez les [exigences relatives aux preuves de version](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migrations PostgreSQL additives vérifiées et propriétaire de données {#reviewed-additive-postgres-migrations}

Les vérifications de déploiement ordinaires `preserve` et `seamless` rejettent les ajouts à l'historique des migrations. Pour appliquer une migration PostgreSQL additive vérifiée entre une version active immuable **A** (en place), une candidate préparée **B** et une version de retour préparée distincte **C** (partageant l'historique des migrations et les fichiers statiques de B tout en étant capable de servir les données écrites par B), utilisez `pnpm exec xec migrate-release` conjointement avec un propriétaire de données PostgreSQL installé de manière indépendante sur l'hôte destinataire.

### Prérequis {#reviewed-additive-prerequisites}

- Des identifiants de base de données distincts pour l'application et la migration, avec un contrôle externe sur tous les rédacteurs.
- Un point de restauration vérifié et un stockage d'audit sur le contrôleur.
- Des preuves isolées de répétition en QA complète et interrompue (relecture incluse) produites par une définition de Pipeline vérifiée et contrôlées avant l'enrôlement.
- Les déploiements existants conservent leur politique de migration actuelle jusqu'à leur enrôlement explicite ; la CLI ne peut pas enregistrer un propriétaire de données sur un hôte.

### Flux de travail opérateur {#reviewed-additive-workflow}

1. **Préparer une version de retour sur le même SDK (si nécessaire) :** utilisez `pnpm exec xec recovery-handlers --dry-run` (puis `--review <digest>`) pour préparer les remplacements vérifiés de gestionnaires TypeScript par rapport au commit B dans une référence Git privée (`refs/omnitron/recovery/handlers-<review>`), exportez avec `xec recovery-export` et publiez avec `xec recovery-issue`. Vérifiez indépendamment les programmes de migration historiques de la version en place avec `reviewRegistryCliRelease` depuis `@omnitron-dev/omnitron/recovery-review`.
2. **Qualifier l'ensemble de versions :** `pnpm exec xec migrate-release plan` génère une définition manuelle de Pipeline pour les versions A, B et C ainsi que le commit de sonde du protocole 3 (ajoutez `--approval` et `--approval-sha256` de manière cohérente sur `plan`, `enrollment`, `review` et `apply` lors de l'utilisation d'un delta de gestionnaire).
3. **Exporter et comparer les entrées d'enrôlement :** une fois le Pipeline QA réussi, `pnpm exec xec migrate-release enrollment` exporte l'empreinte de qualification et l'empreinte du propriétaire (`deploymentAuthorized: false`) avant de lier le propriétaire de données de l'hôte.
4. **Vérifier et appliquer :** exécutez `pnpm exec xec migrate-release review`, inspectez le `digest` renvoyé, puis lancez `pnpm exec xec migrate-release apply` avec `--review <digest>` et un nouvel identifiant `--operation-id <uuid>` en minuscules.

| Décision | Signification |
| --- | --- |
| `accepted` | La candidate B a passé la vérification et atteint la disponibilité stable (`3` fenêtres saines consécutives). |
| `returned` | La version en place A a repris sur le schéma d'origine vérifié, ou la version de retour C a passé la vérification sur le schéma avancé. |
| `cancelled` | Le verrouillage initial des rédacteurs a été refusé avec preuve d'absence de modification. |
| `held` | Aucune action suivante prouvée n'existe ; préservez la réservation et inspectez-la via `xec migrate-release status --operation-id <uuid>`. |

### API du propriétaire de données — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` exporte les primitives côté hôte du propriétaire de données PostgreSQL utilisées par les destinataires enrôlés (`OmnitronPreservedDataOwner` sur un socket Unix privé `0600` sous `$OMNITRON_HOME/migration-owner/owner.sock`) :

| Export | Responsabilité |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Lier un `MigrationContext` approuvé (`qualification`, `layout`), un UUID d'opération, un `MigrationDataHost` et un `PostgresMigrationStore` au socket local authentifié du propriétaire Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Isoler les rôles rédacteurs PostgreSQL entre les bases de données et lire l'état de la barrière |
| `PostgresMigrationStore` / `observePostgresMigration` | Persister les reçus de commande durables, vérifier les partitions mensuelles et observer l'état physique du schéma et de l'historique |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Exécuter les transitions vérifiées de migration préservée et calculer les empreintes de vérification SHA-256 canoniques |
| `reviewRegistryCliRelease` | Vérifier les programmes de migration historiques publiés dans le registre par rapport aux sources, au SDK et aux épingles du fichier de verrouillage (`RegistryCliReleaseRequest`) |

Consultez le [contrat du propriétaire de données installé](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/PRESERVED-MIGRATIONS.md) pour connaître les modes de défaillance, les règles de réconciliation et les limites de récupération.

## Utilisation programmatique et limites de responsabilité {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` constitue la couche d'opération réutilisable de la CLI. Elle assure le nettoyage des connexions et renvoie les informations d'intégrité. Les exécuteurs directs exposent `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` et `adoptChecksums`. `createMigrationRunnerWithPlugins` ajoute des points d'ancrage de cycle de vie sans modifier le moteur d'exécution. Utilisez `migrationSqlClient(db)` pour exécuter du SQL paramétré sur la connexion active de l'exécuteur. `loadMigrationFiles(directory)` partage le chargeur de fichiers Node avec la CLI de compatibilité et préserve les sommes de contrôle exportées explicitement. `migrationLockKey(databaseName)` reproduit l'identité de verrou historique de cette CLI pour les points d'ancrage au démarrage ; conservez la même identité sur tous les points d'entrée.

Kysera reste installable indépendamment et gère les mécanismes de persistance. Titan ajoute l'injection de dépendances, le cycle de vie des connexions et le contexte transactionnel ambiant. Omnitron ajoute les valeurs par défaut opérationnelles, les commandes et les diagnostics. Les applications sont responsables des modifications de schéma et des transformations de données propres au domaine. La Console consomme les résultats RPC ; elle ne dispose d'aucun moteur de migration et ne détient jamais d'identifiants de base de données.

Pour la récupération et l'envoi des notifications, consultez [Diagnostics opérationnels](diagnostics.md).
