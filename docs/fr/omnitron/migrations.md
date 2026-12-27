---
id: "fr/omnitron/migrations"
slug: "/fr/docs/omnitron/migrations"
title: "Migrations de base de données"
description: "Définissez, inspectez et exécutez des migrations de base de données via l'API partagée et la CLI Omnitron."
locale: "fr"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# Migrations de base de données {#database-migrations}

Utilisez `@omnitron-dev/omnitron/migration` pour la définition, l'exécution et
l'inspection des migrations. `omnitron migrate` s'appuie sur cette même API. Les applications n'ont pas besoin d'une
dépendance Kysera distincte ni d'une seconde CLI de migration.

## Commencer avec une seule configuration {#start-with-one-configuration}

Installez Omnitron et le pilote utilisé par votre application. Cet exemple PostgreSQL
emprunte un pool via un adaptateur restreint ; il n'initialise pas Titan DI et ne démarre pas
le démon.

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

`--config path/to/config.ts` sélectionne une autre configuration. La commande par défaut
est `status` ; l'inspection n'applique jamais de migrations. `--daemon` sélectionne explicitement
le registre et la base de données du démon. Cette option ne peut pas être combinée avec `--config`.
`--to NAME` applique un préfixe inclusif ; `--steps N` n'est valide que pour `down`.
Les arguments invalides ou conflictuels échouent avant l'ouverture d'une base de données.

`verify` se termine avec le code 2 en cas de définitions modifiées, de fichiers manquants **ou de sommes de contrôle
inconnues**. Une opération réussie se termine avec le code 0 ; les autres échecs utilisent un code de sortie
non nul et incluent la cause ainsi que des recommandations de récupération. La sortie JSON utilise le
contrat Omnitron habituel `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Les écritures de migration directes via la CLI nécessitent une autorité de cycle de vie autonome. Sur un contrôleur enregistré, utilisez le [plan de schéma du backend](./cli.md#backend-replacement) pour les modifications de schéma du démon. Pour un écosystème autonome fournissant des scripts de migration de paquets, `omnitron infra migrate --dry-run` liste les paquets résolus dans l'ordre des dépendances.

## Garanties et limites {#guarantees-and-limits}

| Mécanisme | Comportement |
| --- | --- |
| Exécution | Kysera gère le moteur unique, y compris la CLI et les API de compatibilité Titan |
| Verrouillage PostgreSQL | Une connexion dédiée détient le verrou consultatif et exécute les migrations ; un pool à une seule connexion fonctionne |
| Atomicité par défaut | Chaque corps de migration, ligne d'historique et somme de contrôle sont validés ensemble |
| Atomicité par lot | `transactionMode: 'batch'` valide l'ensemble de l'opération d'un bloc ; requiert les transactions et l'arrêt sur erreur |
| Inspection | `status`, `inspect` et les exécutions à blanc ne créent pas de tables et n'adoptent pas d'historique |
| Intégrité | Les définitions SQL disposent de condensats de contenu ; les callbacks arbitraires doivent fournir un `checksum` stable |
| Restauration (rollback) | Les définitions manquantes ou l'absence de gestionnaires `down` rejettent l'ensemble du plan avant toute restauration |
| Nouvelle tentative | Aucune nouvelle tentative aveugle après un échec de connexion ambigu ; inspectez d'abord l'historique durable |
| Nettoyage | Les commandes ferment les connexions qu'elles possèdent et préservent à la fois les erreurs d'opération et de nettoyage |

Les nouvelles exécutions de migration PostgreSQL du démon et SQLite locales enregistrent les sommes de contrôle via
ce même moteur. Les anciennes définitions procédurales du démon portent des condensats source SHA-256
déclarés, vérifiés par rapport à leurs fichiers source immuables en CI ; la transpilation
et les chemins d'installation ne les modifient pas. Les nouvelles définitions SQL utilisent
`defineSqlMigration` pour dériver leur condensat directement depuis le SQL.

Une base de données vierge doit réussir `omnitron --json migrate up --daemon` suivi de
`omnitron --json migrate verify --daemon`. Les anciennes lignes du journal sans somme de contrôle
restent `unverified` : ni l'inspection ni un autre `up` n'inventent une intégrité historique
ou ne remplacent les horodatages d'exécution enregistrés. Les corps de migration et l'historique existants
ne sont pas réécrits par l'ajout d'une déclaration de somme de contrôle. La mise à jour d'un démon
avec ces déclarations requiert un guardian prenant en charge la
[transition de métadonnées vérifiée](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidate signale un guardian plus ancien avant de modifier l'état du cycle de vie ;
cela est distinct de l'application d'une migration de schéma ou de l'adoption d'empreintes historiques.

PostgreSQL et SQLite prennent en charge les modifications de schéma transactionnelles. Le DDL MySQL peut valider
implicitement, le mode lot refuse donc MySQL. SQLite ne dispose pas de verrou consultatif inter-processus :
les écrivains concurrents peuvent échouer avec une erreur d'occupation. Sérialisez les déploiements et
gérez cet échec explicitement. Un processus qui possède un pool de pilote doit observer
ses événements d'erreur asynchrones ainsi que les promesses de requête rejetées.

Le mode lot prend un descripteur de base de données racine, et non une transaction appartenant à l'appelant. Les hooks de
complétion de plugin s'exécutent après la validation du lot. `MigrationHookError.applied` signifie
que la modification en base de données a été validée même si son observateur a échoué : ne relancez pas le
corps de la migration pour réparer un observateur.

## Adopter une application existante {#adopt-an-existing-application}

Préservez le journal déployé, les noms de version, l'encodage des sommes de contrôle et l'identité
du verrou. Ne créez pas un second journal et ne déduisez pas l'exécution à partir de l'existence des tables.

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

Les identités de verrou textuelles utilisent `hashtext` de PostgreSQL, compatible avec les applications
qui utilisaient auparavant `pg_advisory_xact_lock(hashtext(...))`. Gardez l'identité
inchangée lors d'un déploiement progressif. Les nouvelles applications utilisent une somme de contrôle en ligne
et un `execution_order` monotone ; les journaux existants doivent opter explicitement pour leur structure
réelle. L'adaptateur refuse une colonne de tri demandée qui n'existe pas.
La recherche d'historique PostgreSQL suit le `search_path` de la connexion ; un `schema` explicite
attache le journal à ce schéma. Une table auxiliaire (sidecar) de somme de contrôle configurée n'est créée
qu'à l'écriture ; l'inspection ne la crée jamais. Des méthodes `MigrationHistory` personnalisées prennent en charge les contraintes de stockage existantes sans
réimplémenter l'exécution, les transactions ou le verrouillage.

Une ligne historique sans somme de contrôle est **unverified** (non vérifiée), et non une preuve d'une source inchangée.
Après avoir examiné les artefacts appliqués, utilisez les API explicites du runner
`adoptChecksums()` ou `baseline(names)`. Les deux prennent le verrou de migration ;
aucune n'écrase un condensat existant. Une ligne de base (baseline) enregistre l'exécution sans
exécuter le corps de la migration ; elle nécessite donc la preuve que le schéma correspond déjà.

`createHardenedRunner` et `runMigrationCli` préservent l'ancien format de journal Titan,
de verrou et de somme de contrôle de source de fonction pour les déploiements existants. Leurs
comportements de confiance à la première utilisation (trust-on-first-use) et de dérive au rollback restent des politiques de compatibilité ;
les nouvelles applications doivent utiliser `createMigrationRunner`. Les constructeurs d'erreurs historiques
sont exportés sous les noms `LegacyMigrationLockError` et `LegacyMigrationChecksumError`.

## Migrations gérées par la stack {#stack-owned-migrations}

Une dépendance à une base de données n'autorise pas les modifications de schéma. Déclarez un propriétaire de migration
par son alias d'application ; le nom de la base de données et le répertoire du paquet peuvent différer :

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

Une liaison unique peut être un objet plutôt qu'un tableau. Le type `MigrationBinding`
est exporté depuis `@omnitron-dev/omnitron`. Chaque module exporte le
`defineMigrationConfig` existant montré ci-dessus. Son adaptateur d'historique, son encodage de somme de contrôle et son
verrou restent indépendants ; le tableau spécifie l'ordre d'exécution, et non un journal fusionné.

`config` est relatif au `cwd` déclaré de l'application. La compilation ordinaire du paquet
doit émettre `releaseConfig` à l'intérieur de son payload compilé. Les versions locales sélectionnées
et les déploiements distants utilisent exactement ce membre de l'artefact vérifié. Les membres manquants,
modifiés ou sortant du périmètre refusent l'exécution ; un alias importé conserve le paquet de son
producteur. Il n'y a aucun repli sur un checkout source ni sur un autre outil de migration.

Le même plan normalisé pilote le démarrage local, le déploiement distant et le diagnostic.
Avant le provisionnement, la stack locale valide la propriété, les chemins et les destinations de
connexion résolues. Avant la première connexion de migration, chaque configuration est
importée et ses définitions sont résolues dans un processus enfant isolé. Les fabriques de définitions
doivent uniquement charger les définitions ; `connect()` gère la création de la connexion. L'exécution utilise ensuite
`executeMigrationOperation` depuis le SDK propre à l'application. Les callbacks SQL et de connexion
peuvent toujours échouer à l'exécution ; la vérification préalable ne prouve pas qu'une migration
réussira.

Une configuration reçoit la `DATABASE_URL` complète résolue, incluant les options TLS et de session.
Le chemin de la base de données doit correspondre à la base déclarée. Les options de requête ne peuvent pas
remplacer l'hôte, le port, la base de données ou les identifiants de l'URL. Des propriétaires en conflit pour la même
destination résolue entraînent le refus du plan. La résolution gérée par coffre-fort reste intégrée au
contrat d'environnement existant de la stack ; les secrets ne transitent jamais en arguments de commande.

La préparation des migrations valide `settings.appEnv` par rapport à chaque application de la
stack avant de sélectionner les propriétaires de migration. Les applications qui ne migrent pas peuvent avoir leurs
propres surcharges d'environnement ; un nom d'application inconnu entraîne tout de même le refus du plan.
Chaque migrateur sélectionné reçoit uniquement son propre environnement d'application résolu,
incluant les secrets gérés, plutôt que l'environnement des autres membres de la stack.

Tous les programmes demandés sont préparés avant d'en exécuter aucun. Une migration échouée bloque
l'activation de l'application candidate, et une migration interrompue n'est jamais relancée
automatiquement. Les registres précédemment validés restent validés : il n'existe pas de transaction
globale entre registres ou bases de données. Utilisez des modifications de schéma compatibles, des sauvegardes
et `status`/`verify` avant de décider comment reprendre.

Les propriétaires de migration explicites sur des stacks distantes doivent occuper un seul nœud sans ambiguïté, traité
avant les consommateurs. Plusieurs propriétaires répartis sur différents nœuds sont refusés avant
le provisionnement : le chemin de déploiement actuel ne comporte pas de barrière de migration globale. Une application
répliquée n'est pas silencieusement réduite à un propriétaire de migration arbitraire.

### Scripts existants {#existing-scripts}

`migrate: true` préserve le programme conventionnel `src/database/migrate.ts` →
`dist/database/migrate.js`, avec le nom de la base de données comme alias d'application.
Pour cette syntaxe de compatibilité, un `cwd` omis ou racine conserve `apps/<database>` ;
un autre `cwd` déclaré prévaut. Le script reçoit `DATABASE_URL` et les champs de connexion
préfixés par l'application du producteur d'origine. Ce contrat historique ne peut pas
préserver les options de requête de l'URL et les refuse plutôt que d'ignorer les paramètres TLS ou de
routage. `migrationDir`, qui n'a jamais contrôlé l'exécution, est refusé avec une recommandation
de déclarer une liaison explicite.

Un opt-in absent ou à `false` signifie aucune migration. Les nœuds distants ne déduisent plus l'autorisation
à partir de `DATABASE_URL` ni de la présence d'un script conventionnel. Les liaisons booléennes historiques
décrivent la base de données locale de chaque nœud ; utilisez un propriétaire explicite pour une base de données partagée.
Les allocations de nœuds non propriétaires ne provisionnent ni ne migrent jamais les services de leur contrôleur.

### Aperçu et diagnostic {#preview-and-diagnosis}

Pour une stack enregistrée, les migrations s'exécutent via le contrat d'examen et d'exécution
`OmnitronProject` du démon (`reviewStackMigrations`, `migrateStack`,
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
```

Un appel nu `omnitron infra migrate --stack <project>/<stack>` sans `--dry-run`,
`--status`, ni les deux options `--review <sha256>` et `--request-id <uuid>` est refusé
avant l'ouverture de toute connexion à la base de données. Réutiliser un `--request-id` existant ne
rejoue jamais une migration ; inspectez plutôt son état avec `--status <uuid>`. L'option facultative
`[app]` restreint l'examen ou l'exécution à un seul alias d'application. `--status`
se termine avec un code non nul chaque fois que le champ `state` du reçu n'est pas `succeeded`.

Sans `--stack`, sur un écosystème autonome sans politique de migration de stack enregistrée,
`omnitron infra migrate [app] [--dry-run]` résout les paquets de l'espace de travail
disposant d'un script `migrate` et exécute `pnpm run migrate` une fois par paquet dans
l'ordre des dépendances. Une politique explicite `migrate: false` ne bascule jamais vers les
scripts de l'espace de travail.

Le diagnostic de stack de la console et de la CLI affiche les propriétaires et la disponibilité des programmes sans exécuter
les configurations ni ouvrir de connexion à la base de données. L'accès à la base de données, la compatibilité du schéma et
l'achèvement des migrations restent des preuves distinctes. Les workers d'exécution doivent inspecter leur
schéma requis via l'API du runner en lecture seule plutôt que d'appliquer du DDL au démarrage.

## Vérifier une version de retour avant la première écriture {#post-write-recovery}

Supposons qu’une nouvelle version ajoute une colonne et commence à y écrire.
L’application qui s’exécutait précédemment risque de ne plus comprendre les
lignes stockées. Passez en revue trois versions publiées avant de planifier
une répétition.

| Rôle | Question |
| --- | --- |
| `incumbent` | Quelle version sert actuellement le trafic ? |
| `candidate` | Quels fichiers de migration la version proposée ajoute-t-elle ? |
| `recovery` | Quelle version de retour peut préserver cet historique une fois les écritures commencées ? |

Le point d’entrée côté serveur `@omnitron-dev/omnitron/recovery-review` lit
les sources Git locales, les manifestes et les archives. Cet utilitaire renvoie
les chemins de migration à examiner en QA.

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

Fournissez `registeredRoot` en tant que répertoire physique absolu de
configuration et `apps` en tant que liste complète des alias d’artefacts,
y compris les charges utiles statiques. Chaque rôle requiert ses propres valeurs
`release`, `manifestSha256`, `storeRoot` et `sourceRoot`. Utilisez les octets
du manifeste publié ainsi qu’une extraction de sources propre avec le même
préfixe de configuration que le projet enregistré.

Une discordance peut révéler des fichiers non enregistrés, des sources
absentes ou des sommes de contrôle modifiées. Conservez les inventaires
d’origine et examinez le rôle concerné. `reviewHistoricalMigrationScope` peut
expliquer la limite historique du producteur pour un empaqueteur pris en charge.
Elle n’accorde aucune autorisation de déploiement.

Le même point d’entrée `@omnitron-dev/omnitron/recovery-review` exporte
également les utilitaires de récupération de gestionnaire et de vérification de
transcription utilisés lors de la qualification hors ligne :

- `prepareHandlerRecovery(request)` et `stageHandlerRecoveryInputs(request, staging)`
  valident et préparent les entrées de changement de gestionnaire sur les trois
  rôles.
- `reviewHandlerRecovery(request, proof)` vérifie le plan de récupération
  préparé par rapport aux preuves de relecture capturées (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valide les entrées de profil esbuild épinglées
  (`EsbuildProfile`, `EsbuildPins`) sur l’ensemble des artefacts de version.
- `verifyRecoveryTranscript(input)` vérifie une transcription de récupération
  enregistrée par rapport aux résultats de qualification attendus
  (`RecoveryQualificationExpected`).

Une revue des sources réussie laisse néanmoins en suspens la question de la
compatibilité des données. Exécutez le Pipeline de qualification de récupération
dans un environnement QA isolé, exercez les nouvelles écritures et vérifiez la
version de retour sur ces lignes. Conservez l’identifiant d’exécution réussie
et le commit de sonde. Consultez les
[exigences en matière de preuves de version](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Utilisation programmatique et limites de responsabilité {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` constitue la couche d’opération
réutilisable de la CLI. Elle assure le nettoyage des connexions et renvoie des
informations d’intégrité. Les exécuteurs directs exposent `up`, `upTo`, `down`,
`reset`, `inspect`, `baseline` et `adoptChecksums`.
`createMigrationRunnerWithPlugins` ajoute des hooks de cycle de vie sans
modifier le moteur d’exécution. Utilisez `migrationSqlClient(db)` pour exécuter
du SQL paramétré sur la connexion courante de l’exécuteur.
`loadMigrationFiles(directory)` partage le chargeur de fichiers Node avec la
CLI de compatibilité et préserve les sommes de contrôle exportées explicites.
`migrationLockKey(databaseName)` reproduit l’identité de verrou historique de
cette CLI pour les hooks de démarrage ; conservez la même identité sur tous les
points d’entrée.

Kysera reste installable de manière indépendante et gère les mécanismes de
persistance. Titan ajoute l’injection de dépendances (DI), le cycle de vie des
connexions et le contexte transactionnel ambiant. Omnitron ajoute les valeurs
par défaut opérationnelles, les commandes et les diagnostics. Les applications
gèrent les modifications de schéma et les transformations de données spécifiques
au domaine. La Console consomme les résultats RPC ; elle ne dispose d’aucun
moteur de migration et ne détient jamais d’identifiants de base de données.

Pour la récupération et la livraison des notifications, consultez [Diagnostics opérationnels](diagnostics.md).
