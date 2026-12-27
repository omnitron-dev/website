---
id: "fr/omnitron/migrations"
slug: "/fr/docs/omnitron/migrations"
title: "Migrations de base de données"
description: "Définissez, inspectez et exécutez vos migrations de base de données via l'API et la CLI partagées d'Omnitron."
locale: "fr"
canonicalId: "omnitron/migrations"
canonicalSha256: "33568be0a7751c7b"
---

# Migrations de base de données {#database-migrations}

Utilisez `@omnitron-dev/omnitron/migration` pour définir, exécuter et inspecter vos
migrations. `omnitron migrate` repose sur cette même API. Les applications n'ont
besoin ni d'une dépendance Kysera distincte, ni d'une seconde CLI de migration.

## Démarrer avec une configuration unique {#start-with-one-configuration}

Installez Omnitron et le pilote utilisé par votre application. Cet exemple
PostgreSQL emprunte un pool via un adaptateur minimal ; il n'initialise pas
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
défaut est `status` ; l'inspection n'applique jamais de migrations. `--daemon`
sélectionne explicitement le registre et la base de données du démon. Cette option
ne peut pas être combinée avec `--config`. `--to NAME` applique un préfixe inclusif ;
`--steps N` n'est valide que pour `down`. Des arguments invalides ou conflictuels
échouent avant même d'ouvrir une base de données.

`verify` se termine avec le code de sortie 2 en cas de définitions modifiées, de
fichiers manquants **ou de sommes de contrôle inconnues**. Une opération réussie
se termine avec le code 0 ; les autres échecs utilisent un code de sortie non nul
et incluent la cause ainsi que les instructions de récupération. La sortie JSON
utilise le contrat Omnitron habituel `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Les écritures directes de migration via la CLI nécessitent une autorité de cycle de vie autonome. Sur un contrôleur enrôlé, utilisez le [plan de schéma du backend](./cli.md#backend-replacement) pour les modifications de schéma du démon. Pour un écosystème autonome fournissant des scripts de migration de paquets, `omnitron infra migrate --dry-run` liste les paquets résolus dans l'ordre des dépendances.

## Garanties et limites {#guarantees-and-limits}

| Mécanisme | Comportement |
| --- | --- |
| Exécution | Kysera gère le moteur unique, y compris les API CLI et de compatibilité Titan |
| Verrouillage PostgreSQL | Une connexion dédiée détient le verrou consultatif et exécute les migrations ; un pool à une seule connexion fonctionne |
| Atomicité par défaut | Chaque corps de migration, ligne d'historique et somme de contrôle sont validés ensemble |
| Atomicité par lot | `transactionMode: 'batch'` valide l'ensemble de l'opération d'un bloc ; nécessite des transactions et l'arrêt en cas d'erreur |
| Inspection | `status`, `inspect` et les exécutions à blanc ne créent pas de tables et n'adoptent pas d'historique |
| Intégrité | Les définitions SQL disposent d'empreintes de contenu ; les rappels arbitraires doivent fournir un `checksum` stable |
| Retour arrière | Les définitions manquantes ou les gestionnaires `down` manquants rejettent l'intégralité du plan avant tout retour arrière |
| Nouvelle tentative | Aucune nouvelle tentative aveugle après un échec de connexion ambigu ; inspectez d'abord l'historique durable |
| Nettoyage | Les commandes ferment les connexions qu'elles détiennent et conservent à la fois les erreurs d'opération et de nettoyage |

Les nouvelles exécutions de migration du démon PostgreSQL et de SQLite local
enregistrent les sommes de contrôle via ce même moteur. Les anciennes définitions
procédurales du démon portent des empreintes source SHA-256 déclarées, vérifiées
par rapport à leurs fichiers source immuables en CI ; la transpilation et les
chemins d'installation ne les modifient pas. Les nouvelles définitions SQL utilisent
`defineSqlMigration` pour dériver directement leur empreinte du code SQL.

Une base de données vierge doit réussir `omnitron --json migrate up --daemon` suivi
de `omnitron --json migrate verify --daemon`. Les anciennes lignes du journal sans
somme de contrôle restent `unverified` : ni l'inspection ni un nouvel `up` n'inventent
d'intégrité historique ni ne remplacent les horodatages d'exécution enregistrés.
Les corps de migration et l'historique existants ne sont pas réécrits lors de l'ajout
d'une déclaration de somme de contrôle. La mise à jour d'un démon avec ces déclarations
nécessite un gardien prenant en charge la
[transition vérifiée des métadonnées](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidate signale un gardien plus ancien avant de modifier l'état du cycle de vie ;
cela est distinct de l'application d'une migration de schéma ou de l'adoption des hachages historiques.

PostgreSQL et SQLite prennent en charge les modifications de schéma transactionnelles.
Le DDL de MySQL pouvant valider implicitement, le mode par lot refuse MySQL. SQLite ne
dispose pas de verrou consultatif inter-processus : des écritures concurrentes peuvent
échouer avec une erreur d'occupation. Sérialisez les déploiements et gérez cet échec
explicitement. Un processus qui détient un pool de pilotes doit observer ses événements
d'erreur asynchrones ainsi que les promesses de requête rejetées.

Le mode par lot prend un descripteur de base de données racine, et non une transaction
détenue par l'appelant. Les hooks de fin d'exécution des plugins s'exécutent après la
validation du lot. `MigrationHookError.applied` signifie que la modification de la base
de données a été validée même si son observateur a échoué : ne réexécutez pas le corps
de la migration pour réparer un observateur.

## Adopter une application existante {#adopt-an-existing-application}

Préservez le journal déployé, les noms de version, l'encodage des sommes de contrôle
et l'identité de verrou. Ne créez pas un second journal et ne déduisez pas l'exécution
à partir de l'existence des tables.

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

Les identités de verrou textuelles utilisent `hashtext` de PostgreSQL, compatible avec
les applications qui utilisaient auparavant `pg_advisory_xact_lock(hashtext(...))`.
Conservez l'identité inchangée lors d'un déploiement continu. Les nouvelles applications
utilisent une somme de contrôle en ligne et un `execution_order` monotone ; les journaux
existants doivent adopter explicitement leur structure réelle. L'adaptateur refuse une
colonne d'ordonnancement demandée qui n'existe pas. La recherche d'historique PostgreSQL
suit le `search_path` de la connexion ; un `schema` explicite épingle le journal à ce
schéma. Une table annexe de sommes de contrôle configurée n'est créée que lors des
écritures ; l'inspection ne la crée jamais. Des méthodes `MigrationHistory` personnalisées
permettent de respecter les contraintes de stockage existantes sans réimplémenter
l'exécution, les transactions ou le verrouillage.

Une ligne historique sans somme de contrôle est **non vérifiée**, et ne constitue pas
la preuve d'une source inchangée. Après avoir examiné les artefacts appliqués, utilisez
les API explicites `adoptChecksums()` ou `baseline(names)` du runner. Les deux acquièrent
le verrou de migration ; aucune n'écrase une empreinte existante. Une ligne de référence
enregistre l'exécution sans exécuter le corps de la migration ; elle nécessite donc la
preuve que le schéma correspond déjà.

`createHardenedRunner` et `runMigrationCli` préservent l'ancien journal Titan, le verrou
et le format de somme de contrôle basé sur le source des fonctions pour les déploiements
existants. Leur comportement de confiance à la première utilisation et de dérive au
retour arrière reste une politique de compatibilité ; les nouvelles applications doivent
utiliser `createMigrationRunner`. Les constructeurs d'erreur hérités sont exportés sous
les noms `LegacyMigrationLockError` et `LegacyMigrationChecksumError`.

## Migrations gérées par la pile {#stack-owned-migrations}

Une dépendance de base de données n'autorise pas les modifications de schéma. Déclarez
un propriétaire de migration par son alias d'application ; le nom de la base de données
et le répertoire du paquet peuvent différer :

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

Une liaison unique peut être un objet au lieu d'un tableau. Le type `MigrationBinding`
est exporté depuis `@omnitron-dev/omnitron`. Chaque module exporte le
`defineMigrationConfig` existant présenté ci-dessus. Son adaptateur d'historique, son
encodage de somme de contrôle et son verrou restent indépendants ; le tableau précise
l'ordre d'exécution, et non un journal fusionné.

`config` est relatif au `cwd` déclaré de l'application. La construction normale du paquet
doit émettre `releaseConfig` dans sa charge utile compilée. Les versions locales sélectionnées
et les déploiements distants utilisent exactement ce membre de l'artefact vérifié. Les
membres manquants, modifiés ou sortant du périmètre refusent l'exécution ; un alias importé
conserve le paquet de son producteur. Il n'y a aucun repli vers un checkout source ou un
autre migrateur.

Le même plan normalisé pilote le démarrage local, le déploiement distant et le diagnostic.
Avant le provisionnement, la pile locale valide la propriété, les chemins et les
destinations de connexion résolues. Avant la première connexion de migration, chaque
configuration est importée et ses définitions sont résolues dans un processus enfant isolé.
Les fabriques de définitions ne doivent charger que les définitions ; `connect()` gère la
création de la connexion. L'exécution utilise ensuite `executeMigrationOperation` issu du
propre SDK de l'application. Les rappels SQL et de connexion peuvent toujours échouer à
l'exécution ; le contrôle préalable ne garantit pas la réussite d'une migration.

Une configuration reçoit l'intégralité de `DATABASE_URL` résolue, y compris les options
TLS et de session. Le chemin de la base de données doit correspondre à la base déclarée.
Les options de requête ne peuvent pas remplacer l'hôte, le port, la base de données ou les
identifiants de l'URL. Des propriétaires en conflit pour une même destination résolue
refusent le plan. La résolution du coffre géré reste soumise au contrat d'environnement
existant de la pile ; les secrets ne transitent jamais comme arguments de commande.

La préparation de la migration valide `settings.appEnv` par rapport à chaque application
de la pile avant de sélectionner les propriétaires de migration. Les applications qui ne
migrent pas peuvent avoir leurs propres surcharges d'environnement ; un nom d'application
inconnu refuse tout de même le plan. Chaque migrateur sélectionné ne reçoit que son propre
environnement applicatif résolu, y compris les secrets gérés, plutôt que l'environnement
des autres membres de la pile.

Tous les programmes demandés sont préparés avant d'en exécuter un seul. Une migration en
échec bloque l'activation de l'application candidate, et une migration interrompue n'est
jamais relancée automatiquement. Les registres précédemment validés restent validés : il
n'existe pas de transaction globale entre registres ou bases de données. Utilisez des
modifications de schéma compatibles, des sauvegardes ainsi que `status`/`verify` avant de
décider comment reprendre.

Les propriétaires de migration explicites sur des piles distantes doivent occuper un nœud
unique et sans ambiguïté, traité avant les consommateurs. Plusieurs propriétaires répartis
sur différents nœuds sont refusés avant le provisionnement : le chemin de déploiement
actuel ne comporte pas de barrière de migration globale. Une application répliquée n'est
pas réduite silencieusement à un propriétaire de migration arbitraire.

### Scripts existants {#existing-scripts}

`migrate: true` préserve le programme conventionnel `src/database/migrate.ts` →
`dist/database/migrate.js`, avec le nom de la base de données comme alias d'application.
Pour cette syntaxe de compatibilité, un `cwd` omis ou racine conserve `apps/<database>` ;
un autre `cwd` déclaré prévaut. Le script reçoit `DATABASE_URL` et les champs de connexion
préfixés par l'application du producteur d'origine. Ce contrat hérité ne peut pas préserver
les options de requête de l'URL et les refuse plutôt que d'ignorer les paramètres TLS ou
de routage. `migrationDir`, qui n'a jamais contrôlé l'exécution, est refusé avec comme
remède de déclarer une liaison explicite.

Un consentement absent ou défini à `false` signifie aucune migration. Les nœuds distants ne
déduisent plus l'autorisation à partir de `DATABASE_URL` ou de la présence d'un script
conventionnel. Les liaisons booléennes héritées décrivent la base de données locale de
chaque nœud ; utilisez un propriétaire explicite pour une base de données partagée. Les
allocations de nœuds non propriétaires ne provisionnent ni ne migrent jamais les services
de leur contrôleur.

### Aperçu et diagnostic {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

La commande autonome utilise les mêmes cibles déclarées et les mêmes configurations
ordonnées. Elle lit l'environnement explicite de l'application et de la pile, ou
l'environnement appelant ; elle n'invente pas de valeurs de connexion par défaut et ne
récupère pas un coffre géré. Une pile enrôlée ou distante nécessite le contrôleur élu.
S'il n'existe aucune politique de migration de base de données, l'ancien chemin
`infra migrate` invoqué explicitement exécute toujours les scripts `migrate` des paquets
de l'espace de travail dans l'ordre des dépendances. Une politique explicitement définie à
`false` ne se rabat jamais sur ces scripts.

Dans Omnitron 0.4.12 et 0.4.13, sélectionner une pile déclarée ne met pas l'environnement
applicatif résolu du propriétaire à la disposition de cette commande autonome. Si l'URL
de la base de données n'existe que dans cet environnement géré, la planification échoue
avant qu'aucun SQL de migration ne s'exécute. Le propriétaire de migration déclaré et la
capacité de la CLI à résoudre sa connexion sont deux vérifications distinctes.

Le diagnostic de pile dans la Console et via la CLI affiche les propriétaires et la
disponibilité des programmes sans exécuter les configurations ni ouvrir de connexion à la
base de données. L'accès à la base de données, la compatibilité du schéma et l'achèvement
des migrations restent des preuves distinctes. Les workers d'exécution doivent inspecter
leur schéma requis via l'API de runner en lecture seule au lieu d'appliquer du DDL au
démarrage.

## Vérifier une version de retour avant la première écriture {#post-write-recovery}

Supposons qu'une nouvelle version ajoute une colonne et commence à y écrire. L'application précédemment exécutée risque de ne plus comprendre les lignes stockées. Passez en revue trois versions publiées avant de planifier une répétition.

| Rôle | Question |
| --- | --- |
| `incumbent` | Quelle version traite actuellement le trafic ? |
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

Fournissez `registeredRoot` comme répertoire physique absolu de configuration et `apps` comme liste complète des alias d'artefacts, y compris les charges utiles statiques. Chaque rôle nécessite ses propres `release`, `manifestSha256`, `storeRoot` et `sourceRoot`. Utilisez les octets du manifeste publié et un clone source propre doté du même préfixe de configuration que le projet enregistré.

Une non-concordance peut révéler des fichiers non enregistrés, des sources absentes ou des sommes de contrôle modifiées. Conservez les inventaires d'origine et analysez le rôle concerné. `reviewHistoricalMigrationScope` peut expliquer la limite historique du producteur pour un outil d'empaquetage pris en charge. Cela n'accorde aucune autorisation de déploiement.

Une revue des sources réussie laisse tout de même ouverte la question de la compatibilité des données. Exécutez le pipeline de qualification de reprise dans un environnement QA isolé, exercez les nouvelles écritures et vérifiez la version de retour par rapport à ces lignes. Conservez l'identifiant de l'exécution réussie et le commit de sonde. Consultez les [exigences relatives aux preuves de version](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/README.md#check-three-issued-releases-offline).

## Utilisation programmatique et limites de responsabilité {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` constitue la couche d'opérations réutilisable de la CLI. Elle prend en charge le nettoyage des connexions et renvoie les informations d'intégrité. Les exécuteurs directs exposent `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` et `adoptChecksums`. `createMigrationRunnerWithPlugins` ajoute des hooks de cycle de vie sans modifier le moteur d'exécution. Utilisez `migrationSqlClient(db)` pour exécuter du SQL paramétré sur la connexion courante de l'exécuteur. `loadMigrationFiles(directory)` partage le chargeur de fichiers Node avec la CLI de compatibilité et préserve les sommes de contrôle exportées explicitement. `migrationLockKey(databaseName)` reproduit l'identité de verrou historique de cette CLI pour les hooks de démarrage ; conservez la même identité sur tous les points d'entrée.

Kysera reste installable de manière indépendante et gère les mécanismes de persistance. Titan ajoute l'injection de dépendances, le cycle de vie des connexions et le contexte transactionnel ambiant. Omnitron ajoute les paramètres opérationnels par défaut, les commandes et les diagnostics. Les applications sont responsables des modifications de schéma et des transformations de données propres à leur domaine. La Console consomme les résultats RPC ; elle ne dispose d'aucun moteur de migration et ne détient jamais d'identifiants de base de données.

Pour la reprise et la remise des notifications, consultez [Diagnostics opérationnels](diagnostics.md).
