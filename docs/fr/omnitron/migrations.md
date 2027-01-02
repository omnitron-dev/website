---
id: "fr/omnitron/migrations"
slug: "/fr/docs/omnitron/migrations"
title: "Migrations de base de données"
description: "Définissez, inspectez et exécutez des migrations de base de données via l’API et la CLI partagées d’Omnitron."
locale: "fr"
canonicalId: "omnitron/migrations"
canonicalSha256: "99f600798d795dd6"
---

# Migrations de base de données {#database-migrations}

Utilisez `@omnitron-dev/omnitron/migration` pour la définition, l’exécution et
l’inspection des migrations. La commande `omnitron migrate` s’appuie sur cette
même API. Les applications n’ont besoin ni d’une dépendance Kysera distincte ni
d’une seconde CLI de migration.

## Commencer avec une seule configuration {#start-with-one-configuration}

Installez Omnitron et le pilote utilisé par votre application. Cet exemple
PostgreSQL emprunte un pool via un adaptateur léger ; il n’initialise pas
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
sélectionne explicitement le registre et la base de données du démon. Cette option
ne peut pas être combinée avec `--config`. `--to NAME` applique un préfixe
inclusif ; `--steps N` n’est valide que pour `down`. Les arguments invalides ou
conflictuels échouent avant l’ouverture d’une base de données.

`verify` se termine avec le code de sortie 2 en cas de définitions modifiées, de
fichiers manquants **ou de sommes de contrôle inconnues**. Une opération réussie
se termine avec le code 0 ; les autres échecs renvoient un code de sortie non nul
et incluent la cause ainsi que les instructions de récupération. La sortie JSON
respecte le contrat habituel d’Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Les écritures de migration directes via la CLI exigent une autorité de cycle de
vie autonome. Sur un contrôleur enrôlé, utilisez le [plan de schéma du backend](./cli.md#backend-replacement)
pour les modifications de schéma du démon. Pour un écosystème autonome qui
fournit des scripts de migration de paquets, `omnitron infra migrate --dry-run`
liste les paquets résolus dans l’ordre des dépendances.

## Garanties et limites {#guarantees-and-limits}

| Mécanisme | Comportement |
| --- | --- |
| Exécution | Kysera gère le moteur unique, y compris la CLI et les API de compatibilité Titan |
| Verrouillage PostgreSQL | Une connexion dédiée conserve le verrou consultatif et exécute les migrations ; un pool à une seule connexion suffit |
| Atomicité par défaut | Le corps de chaque migration, la ligne d’historique et la somme de contrôle sont validés ensemble |
| Atomicité par lot | `transactionMode: 'batch'` valide l’ensemble de l’opération en une fois ; nécessite les transactions et l’arrêt en cas d’erreur |
| Inspection | `status`, `inspect` et les simulations (`dry run`) ne créent pas de tables et n’adoptent pas l’historique |
| Intégrité | Les définitions SQL disposent d’empreintes de contenu ; les fonctions de rappel arbitraires doivent fournir un `checksum` stable |
| Retour arrière | Des définitions manquantes ou des gestionnaires `down` absents font rejeter l’ensemble du plan avant tout retour arrière |
| Nouvelle tentative | Aucune nouvelle tentative à l’aveugle après un échec de connexion ambigu ; inspectez d’abord l’historique persistant |
| Nettoyage | Les commandes ferment les connexions qu’elles détiennent et conservent à la fois les erreurs d’opération et de nettoyage |

Les nouvelles exécutions de migration du démon sur PostgreSQL et sur SQLite
local enregistrent les sommes de contrôle via ce même moteur. Les anciennes
définitions procédurales du démon portent des empreintes source SHA-256
déclarées, vérifiées par rapport à leurs fichiers sources immuables en CI ; les
chemins de transpilation et d’installation ne les modifient pas. Les nouvelles
définitions SQL utilisent `defineSqlMigration` pour dériver directement leur
empreinte du code SQL.

Une base de données vierge doit réussir `omnitron --json migrate up --daemon`
suivi de `omnitron --json migrate verify --daemon`. Les anciennes lignes du
journal sans somme de contrôle restent `unverified` : ni l’inspection ni un
autre `up` n’inventent une intégrité historique ni ne remplacent les temps
d’exécution enregistrés. Les corps de migration et l’historique existants ne
sont pas réécrits lors de l’ajout d’une déclaration de somme de contrôle. La
mise à jour d’un démon avec ces déclarations nécessite un gardien prenant en
charge la [transition de métadonnées vérifiée](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidate signale un gardien plus ancien avant de modifier l’état du
cycle de vie ; cela est distinct de l’application d’une migration de schéma ou de
l’adoption des hachages historiques.

PostgreSQL et SQLite prennent en charge les modifications de schéma
transactionnelles. Le DDL de MySQL peut valider implicitement, c’est pourquoi le
mode par lot refuse MySQL. SQLite ne dispose pas de verrou consultatif
inter-processus : des écrivains concurrents peuvent échouer avec une erreur de
ressource occupée. Sérialisez les déploiements et gérez cet échec
explicitement. Un processus qui détient un pool de pilotes doit observer ses
événements d’erreur asynchrones autant que les promesses de requête rejetées.

Le mode par lot prend un descripteur de base de données racine, et non une
transaction appartenant à l’appelant. Les hooks de fin de greffon s’exécutent
après la validation du lot. `MigrationHookError.applied` signifie que la
modification en base de données a été validée même si son observateur a échoué :
ne réexécutez pas le corps de la migration pour réparer un observateur.

## Adopter une application existante {#adopt-an-existing-application}

Conservez le journal déployé, les noms de version, l’encodage des sommes de
contrôle et l’identité du verrou. Ne créez pas un second journal et ne déduisez
pas l’exécution à partir de la présence de tables.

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

Les identités de verrou textuelles utilisent la fonction PostgreSQL `hashtext`,
compatible avec les applications qui utilisaient auparavant
`pg_advisory_xact_lock(hashtext(...))`. Conservez l’identité inchangée lors
d’un déploiement progressif. Les nouvelles applications utilisent une somme de
contrôle en ligne et un champ `execution_order` monotone ; les journaux
existants doivent opter explicitement pour leur structure réelle. L’adaptateur
refuse une colonne de tri demandée qui n’existe pas. La recherche d’historique
PostgreSQL suit le `search_path` de la connexion ; un `schema` explicite épingle
le journal à ce schéma. Une table annexe de sommes de contrôle configurée n’est
créée que lors des écritures ; l’inspection ne la crée jamais. Des méthodes
`MigrationHistory` personnalisées permettent de respecter les contraintes de
stockage existantes sans réimplémenter l’exécution, les transactions ni le
verrouillage.

Une ligne historique sans somme de contrôle est **non vérifiée**, et ne prouve
pas que la source est inchangée. Après avoir examiné les artefacts appliqués,
utilisez les API explicites `adoptChecksums()` ou `baseline(names)` du runner.
Les deux acquièrent le verrou de migration ; aucune n’écrase une empreinte
existante. Une ligne de base enregistre l’exécution sans exécuter le corps de la
migration, et exige donc la preuve que le schéma correspond déjà.

`createHardenedRunner` et `runMigrationCli` conservent le format précédent du
journal, du verrou et de la somme de contrôle sur source de fonction de Titan
pour les déploiements existants. Leur comportement de confiance à la première
utilisation et de dérive au retour arrière reste une politique de compatibilité ;
les nouvelles applications doivent utiliser `createMigrationRunner`. Les anciens
constructeurs d’erreur sont exportés sous les noms `LegacyMigrationLockError` et
`LegacyMigrationChecksumError`.

## Migrations détenues par la pile {#stack-owned-migrations}

Une dépendance de base de données n’autorise pas les modifications de schéma.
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
exporte la fonction `defineMigrationConfig` existante illustrée ci-dessus. Son
adaptateur d’historique, son encodage de somme de contrôle et son verrou restent
indépendants ; le tableau spécifie l’ordre d’exécution, et non un journal
fusionné.

`config` est relatif au `cwd` déclaré de l’application. La compilation ordinaire
du paquet doit émettre `releaseConfig` dans sa charge utile compilée. Les
versions locales sélectionnées et les déploiements distants utilisent ce membre
exact de l’artefact vérifié. Les membres manquants, modifiés ou sortant du
périmètre refusent l’exécution ; un alias importé conserve le paquet de son
producteur. Il n’existe aucun repli vers un checkout source ou un autre
migrateur.

Le même plan normalisé pilote le démarrage local, le déploiement distant et le
diagnostic. Avant le provisionnement, la pile locale valide la propriété, les
chemins et les destinations de connexion résolues. Avant la première connexion
de migration, chaque configuration est importée et ses définitions sont
résolues dans un processus enfant isolé. Les fabriques de définitions doivent
uniquement charger les définitions ; `connect()` détient la création de
connexion. L’exécution utilise ensuite `executeMigrationOperation` depuis le
propre SDK de l’application. Les rappels SQL et de connexion peuvent encore
échouer à l’exécution ; la vérification préalable ne garantit pas qu’une
migration réussira.

Une configuration reçoit la variable `DATABASE_URL` résolue complète, y compris
les options TLS et de session. Le chemin de la base de données doit correspondre
à la base de données déclarée. Les options de requête ne peuvent pas remplacer
l’hôte, le port, la base de données ni les identifiants de l’URL. Des
propriétaires en conflit pour la même destination résolue font rejeter le plan.
La résolution gérée du coffre-fort reste intégrée au contrat d’environnement
existant de la pile ; les secrets ne transitent jamais comme arguments de
commande.

La préparation des migrations valide `settings.appEnv` pour chaque application de
la pile avant de sélectionner les propriétaires de migration. Les applications
qui ne migrent pas peuvent avoir leurs propres surcharges d’environnement ; un
nom d’application inconnu fait tout de même rejeter le plan. Chaque migrateur
sélectionné ne reçoit que son propre environnement d’application résolu, y
compris les secrets gérés, plutôt que l’environnement des autres membres de la
pile.

Tous les programmes demandés sont préparés avant d’en exécuter aucun. Une
migration en échec bloque l’activation de l’application candidate, et une
migration interrompue n’est jamais relancée automatiquement. Les registres
précédemment validés restent validés : il n’existe pas de transaction globale
entre les registres ou les bases de données. Utilisez des modifications de schéma
compatibles, des sauvegardes ainsi que `status`/`verify` avant de décider comment
reprendre.

Les propriétaires de migration explicites sur les piles distantes doivent
occuper un seul nœud sans ambiguïté, traité avant les consommateurs. Plusieurs
propriétaires répartis sur différents nœuds sont refusés avant le
provisionnement : le chemin de déploiement actuel ne dispose pas d’une barrière
de migration globale. Une application répliquée n’est pas silencieusement réduite
à un propriétaire de migration arbitraire.

### Scripts existants {#existing-scripts}

`migrate: true` conserve le programme conventionnel `src/database/migrate.ts` →
`dist/database/migrate.js`, avec le nom de la base de données comme alias
d’application. Pour cette syntaxe de compatibilité, un `cwd` omis ou racine
conserve `apps/<database>` ; un autre `cwd` déclaré prévaut. Le script reçoit
`DATABASE_URL` et les champs de connexion préfixés par l’application du
producteur d’origine. Cet ancien contrat ne peut pas préserver les options de
requête de l’URL et les refuse plutôt que d’ignorer les paramètres TLS ou de
routage. `migrationDir`, qui n’a jamais contrôlé l’exécution, est refusé avec
pour remède de déclarer une liaison explicite.

Une activation absente ou à `false` signifie aucune migration. Les nœuds
distants ne déduisent plus l’autorisation à partir de `DATABASE_URL` ou de la
présence d’un script conventionnel. Les anciennes liaisons booléennes décrivent
la base de données locale de chaque nœud ; utilisez un propriétaire explicite
pour une base de données partagée. Les allocations de nœuds non propriétaires ne
provisionnent ni ne migrent jamais les services de leur contrôleur.

### Prévisualisation et diagnostic {#preview-and-diagnosis}

Pour une pile enregistrée, les migrations s’exécutent via le contrat d’examen et
d’exécution `OmnitronProject` du démon (`reviewStackMigrations`, `migrateStack`,
`getStackMigration`) :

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

L’ajout de `--release <id> --ledger <file>` (tableau JSON ordonné jusqu’à 512 Kio
par programme de migration) passe par `OmnitronProject.reviewReleaseMigrations`
et `migrateRelease`, validant chaque registre de programme par rapport aux
liaisons PostgreSQL conservées, examinant au plus un changement de montage de
passerelle en lecture seule (`gatewayTransition`, `activationAuthorized: false`),
signalant les conflits de ressources actifs *avant* l’arrêt de l’application (et
revérifiant immédiatement avant l’exécution), et n’admettant le contournement
examiné de vidage inconnu que sur un conteneur PostgreSQL manifestement retiré
(`retiredBackup`).

Une commande `omnitron infra migrate --stack <project>/<stack>` nue, sans
`--dry-run`, `--status`, ou la combinaison `--review <sha256>` et
`--request-id <uuid>`, est refusée avant l’ouverture de toute connexion à la
base de données. Réutiliser un `--request-id` existant ne relance jamais une
migration ; inspectez plutôt son état avec `--status <uuid>`. L’argument
optionnel `[app]` restreint l’examen ou l’exécution à un seul alias
d’application. `--status` se termine avec un code non nul chaque fois que le
champ `state` du reçu n’est pas `succeeded`.

Sans `--stack`, sur un écosystème autonome dépourvu de politique de migration de
pile enregistrée, `omnitron infra migrate [app] [--dry-run]` résout les paquets
de l’espace de travail disposant d’un script `migrate` et exécute
`pnpm run migrate` une fois par paquet dans l’ordre des dépendances. Une
politique explicite `migrate: false` ne bascule jamais vers les scripts de
l’espace de travail.

Le diagnostic de pile de la Console et de la CLI affiche les propriétaires et la
disponibilité des programmes sans exécuter les configurations ni ouvrir de
connexion à la base de données. L’accès à la base de données, la compatibilité
du schéma et l’achèvement des migrations restent des preuves distinctes. Les
workers d’exécution doivent inspecter leur schéma requis via l’API en lecture
seule du runner plutôt que d’appliquer du DDL au démarrage.

## Vérifier une version de repli avant la première écriture {#post-write-recovery}

Supposons qu'une nouvelle version ajoute une colonne et commence à y écrire. L'application précédemment en cours d'exécution risque de ne plus comprendre les lignes stockées. Passez en revue trois versions publiées avant de planifier une répétition.

| Rôle | Question |
| --- | --- |
| `incumbent` | Quelle version sert actuellement le trafic ? |
| `candidate` | Quels fichiers de migration la version proposée ajoute-t-elle ? |
| `recovery` | Quelle version de repli peut préserver cet historique après le début des écritures ? |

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

Fournissez `registeredRoot` comme répertoire physique absolu de configuration et `apps` comme liste complète des alias d'artefacts, y compris les charges utiles statiques. Chaque rôle nécessite ses propres valeurs `release`, `manifestSha256`, `storeRoot` et `sourceRoot`. Utilisez les octets du manifeste publié ainsi qu'un extrait de code source propre doté du même préfixe de configuration que le projet enregistré.

Une discordance peut révéler des fichiers non enregistrés, des sources absentes ou des sommes de contrôle modifiées. Conservez les inventaires d'origine et analysez le rôle concerné. `reviewHistoricalMigrationScope` permet d'expliquer la limite historique du producteur pour un outil de packaging pris en charge. Cette fonction n'accorde aucune autorisation de déploiement.

Le même point d'entrée `@omnitron-dev/omnitron/recovery-review` exporte également les utilitaires de récupération de gestionnaires et de vérification des transcriptions utilisés lors de la qualification hors ligne :

- `prepareHandlerRecovery(request)` et `stageHandlerRecoveryInputs(request, staging)` valident et préparent les entrées de modification de gestionnaires entre les trois rôles.
- `reviewHandlerRecovery(request, proof)` vérifie le plan de récupération préparé par rapport aux preuves de rejeu capturées (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valide les entrées épinglées du profil esbuild (`EsbuildProfile`, `EsbuildPins`) à travers les artefacts de version.
- `verifyRecoveryTranscript(input)` vérifie une transcription de récupération enregistrée par rapport aux résultats de qualification attendus (`RecoveryQualificationExpected`).

Même après un examen réussi des sources, la question de la compatibilité des données demeure. Exécutez le Pipeline de qualification de récupération dans un environnement QA isolé, testez les nouvelles écritures et vérifiez la version de repli sur ces lignes. Conservez l'identifiant d'exécution réussi et le commit de sonde (`probeCommit` accepte des OID Git complets en minuscules de 40 caractères SHA-1 ou 64 caractères SHA-256 aussi bien dans la Console que dans `reviewedDeploymentRecovery`). Consultez les [exigences relatives aux preuves de version](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migrations PostgreSQL additives examinées et propriétaire des données {#reviewed-additive-postgres-migrations}

Les vérifications habituelles des déploiements `preserve` et `seamless` rejettent les ajouts à l'historique des migrations. Pour appliquer une migration PostgreSQL additive examinée entre une version active immuable **A** (en place), une version candidate préparée **B** et une version de repli préparée distincte **C** (partageant l'historique des migrations et les fichiers statiques de B tout en étant capable de servir les données écrites par B), utilisez `pnpm exec xec migrate-release` conjointement avec un propriétaire de données PostgreSQL installé indépendamment sur l'hôte destinataire.

### Prérequis {#reviewed-additive-prerequisites}

- Des identifiants de base de données distincts pour l'application et la migration, avec un contrôle externe sur l'ensemble des processus d'écriture.
- Un point de restauration vérifié et un stockage d'audit sur le contrôleur.
- Des preuves de répétition QA isolée, complète et interrompue (rejeu inclus), produites par une définition de Pipeline examinée et vérifiées avant l'enrôlement.
- Les déploiements existants conservent leur politique de migration actuelle jusqu'à leur enrôlement explicite ; la CLI ne peut pas enregistrer un propriétaire de données sur un hôte.

### Flux de travail de l'opérateur {#reviewed-additive-workflow}

1. **Préparer une version de repli sur le même SDK (si nécessaire) :** utilisez `pnpm exec xec recovery-handlers --dry-run` (puis `--review <digest>`) pour préparer les remplacements examinés de gestionnaires TypeScript par rapport au commit B dans une référence Git privée (`refs/omnitron/recovery/handlers-<review>`), exportez avec `xec recovery-export`, puis publiez avec `xec recovery-issue`. Vérifiez indépendamment les programmes de migration historiques de la version en place avec `reviewRegistryCliRelease` depuis `@omnitron-dev/omnitron/recovery-review`.
2. **Qualifier l'ensemble de versions :** `pnpm exec xec migrate-release plan` génère une définition de Pipeline manuelle pour les versions A, B et C ainsi que le commit de sonde du protocole 3 (ajoutez `--approval` et `--approval-sha256` de façon cohérente dans `plan`, `enrollment`, `review` et `apply` lorsque vous utilisez un delta de gestionnaires).
3. **Exporter et comparer les entrées d'enrôlement :** une fois le Pipeline QA réussi, `pnpm exec xec migrate-release enrollment` exporte le condensat de qualification et l'empreinte du propriétaire (`deploymentAuthorized: false`) avant de lier le propriétaire de données de l'hôte.
4. **Examiner et appliquer :** exécutez `pnpm exec xec migrate-release review`, inspectez le `digest` renvoyé, puis lancez `pnpm exec xec migrate-release apply` avec `--review <digest>` et un nouvel identifiant en minuscules `--operation-id <uuid>`.

| Résultat | Signification |
| --- | --- |
| `accepted` | La version candidate B a réussi la vérification et atteint un état de disponibilité stable (`3` fenêtres saines consécutives). |
| `returned` | La version en place A a repris sur le schéma vérifié d'origine, ou la version de repli C a réussi la vérification sur le schéma avancé. |
| `cancelled` | Le blocage initial des processus d'écriture a été refusé avec la preuve qu'aucune modification n'a eu lieu. |
| `held` | Aucune action suivante prouvée n'existe ; conservez la réservation et inspectez l'état via `xec migrate-release status --operation-id <uuid>`. |

### API du propriétaire des données — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` exporte les primitives côté hôte du propriétaire de données PostgreSQL utilisées par les destinataires enrôlés (`OmnitronPreservedDataOwner` sur un socket Unix privé `0600` sous `$OMNITRON_HOME/migration-owner/owner.sock`) :

| Export | Responsabilité |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Lier un `MigrationContext` approuvé (`qualification`, `layout`), un UUID d'opération, `MigrationDataHost` et `PostgresMigrationStore` au socket local authentifié du propriétaire Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Bloquer les rôles d'écriture PostgreSQL entre les bases de données et lire l'état de la barrière |
| `PostgresMigrationStore` / `observePostgresMigration` | Persister les reçus de commandes durables, vérifier les partitions mensuelles et observer l'état physique du schéma et de l'historique |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Exécuter les transitions de migration préservée examinées et calculer les condensats de révision SHA-256 canoniques |
| `reviewRegistryCliRelease` | Vérifier les programmes de migration historiques publiés dans le registre par rapport aux épinglages des sources, du SDK et du fichier de verrouillage (`RegistryCliReleaseRequest`) |

Consultez le [contrat du propriétaire de données installé](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/PRESERVED-MIGRATIONS.md) pour les modes de défaillance, les règles de réconciliation et les limites de récupération.

## Utilisation programmatique et limites de responsabilité {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` constitue la couche opérationnelle réutilisable de la CLI. Elle gère le nettoyage des connexions et renvoie les informations d'intégrité. Les exécuteurs directs exposent `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` et `adoptChecksums`. `createMigrationRunnerWithPlugins` ajoute des points d'extension de cycle de vie sans modifier le moteur d'exécution. Utilisez `migrationSqlClient(db)` pour exécuter du SQL paramétré sur la connexion courante de l'exécuteur. `loadMigrationFiles(directory)` partage le chargeur de fichiers Node avec la CLI de compatibilité et préserve les sommes de contrôle exportées explicitement. `migrationLockKey(databaseName)` reproduit l'identité de verrouillage historique de cette CLI pour les points d'extension de démarrage ; conservez la même identité sur tous les points d'entrée.

Kysera reste installable indépendamment et gère les mécanismes de persistance. Titan ajoute l'injection de dépendances, le cycle de vie des connexions et le contexte transactionnel ambiant. Omnitron ajoute les valeurs par défaut opérationnelles, les commandes et les diagnostics. Les applications sont responsables des modifications de schéma et des transformations de données propres au domaine. La Console consomme les résultats RPC ; elle ne dispose d'aucun moteur de migration et ne détient jamais d'identifiants de base de données.

Pour la récupération et la remise des notifications, consultez [Diagnostics opérationnels](diagnostics.md).
