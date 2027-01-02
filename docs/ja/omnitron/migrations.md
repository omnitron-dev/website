---
id: "ja/omnitron/migrations"
slug: "/ja/docs/omnitron/migrations"
title: "データベースマイグレーション"
description: "共有の Omnitron API と CLI を通じて、データベースマイグレーションを定義、検査、および実行します。"
locale: "ja"
canonicalId: "omnitron/migrations"
canonicalSha256: "edef310be0c79c85"
---

# データベースマイグレーション {#database-migrations}

マイグレーションの定義、実行、および検査には `@omnitron-dev/omnitron/migration` を使用します。`omnitron migrate` も同じ API を使用します。アプリケーション側で別途 Kysera への依存関係や 2 つ目のマイグレーション CLI を用意する必要はありません。

## 1 つの設定から始める {#start-with-one-configuration}

Omnitron と、アプリケーションが使用するドライバーをインストールします。この PostgreSQL の例では、限定的なアダプターを通じてプールを借用します。Titan DI の初期化やデーモンの起動は行いません。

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

`--config path/to/config.ts` で別の設定を選択します。デフォルトのコマンドは `status` であり、検査によってマイグレーションが適用されることはありません。`--daemon` はデーモンのレジストリとデータベースを明示的に選択します。`--config` と併用することはできません。`--to NAME` は指定した名前までを含むプレフィックスを適用します。`--steps N` は `down` でのみ有効です。無効な引数や競合する引数は、データベースを開く前に失敗します。

`verify` は、定義の変更、ファイルの欠落、**または不明なチェックサム**に対して終了コード 2 で終了します。成功した操作は 0 で終了し、その他の失敗では 0 以外の終了コードを使用し、原因と復旧ガイダンスを含めます。JSON 出力では通常の Omnitron の `{ ok, data }` / `{ ok: false, error, diagnostic }` コントラクトが使用されます。

CLI から直接マイグレーションの書き込みを実行するには、スタンドアロンのライフサイクル権限が必要です。登録済みのコントローラーでデーモンのスキーマを変更する場合は、[バックエンドスキーマプラン](./cli.md#backend-replacement)を使用してください。パッケージのマイグレーションスクリプトを提供するスタンドアロンエコシステムでは、`omnitron infra migrate --dry-run` により、解決されたパッケージが依存関係順に一覧表示されます。

## 保証と制限 {#guarantees-and-limits}

| メカニズム | 動作 |
| --- | --- |
| 実行 | CLI と Titan 互換 API を含め、Kysera が単一のエンジンを所有します |
| PostgreSQL ロック | 1 つの固定された接続がアドバイザリロックを保持してマイグレーションを実行します。1 接続のプールでも動作します |
| デフォルトの原子性 | 各マイグレーション本体、履歴行、およびチェックサムがまとめてコミットされます |
| バッチの原子性 | `transactionMode: 'batch'` は操作全体をまとめてコミットします。トランザクションとエラー時の停止が必要です |
| 検査 | `status`、`inspect`、およびドライランはテーブルの作成や履歴の取り込みを行いません |
| 整合性 | SQL 定義にはコンテンツダイジェストがあります。任意のコールバックには安定した `checksum` を指定する必要があります |
| ロールバック | 定義の欠落や `down` ハンドラーの欠落がある場合、ロールバック前にプラン全体が拒否されます |
| 再試行 | あいまいな接続失敗の後に盲目的な再試行は行いません。まず永続化された履歴を検査してください |
| クリーンアップ | コマンドは自身が所有する接続を閉じ、操作の失敗とクリーンアップの失敗の両方を保持します |

新しいデーモンの PostgreSQL およびローカル SQLite のマイグレーション実行では、同じエンジンを通じてチェックサムが記録されます。古い手続き型のデーモン定義には宣言された SHA-256 ソースダイジェストが含まれており、CI で不変のソースファイルと照合されます。トランスパイルやインストールパスによってこれらが変化することはありません。新しい SQL 定義では `defineSqlMigration` を使用して、SQL から直接ダイジェストを導出します。

新しいデータベースでは、`omnitron --json migrate up --daemon` に続いて `omnitron --json migrate verify --daemon` に合格する必要があります。チェックサムのない古いジャーナル行は `unverified` のまま残ります。検査や再度の `up` によって過去の整合性が捏造されたり、記録された実行時刻が置き換えられたりすることはありません。チェックサム宣言を追加しても、既存のマイグレーション本体や履歴が書き換えられることはありません。これらの宣言を含むデーモンを更新するには、[既存マイグレーションでのチェックサムメタデータ移行](./backend-handoff.md#checksum-metadata-on-existing-migrations)をサポートする guardian が必要です。候補 CLI は、ライフサイクル状態を変更する前に古い guardian を報告します。これはスキーママイグレーションの適用や過去のハッシュの取り込みとは別の処理です。

PostgreSQL と SQLite はトランザクションを伴うスキーマ変更をサポートしています。MySQL の DDL は暗黙的にコミットされる可能性があるため、バッチモードでは MySQL が拒否されます。SQLite にはプロセス間のアドバイザリロックがないため、同時書き込みがビジーエラーで失敗する可能性があります。デプロイを直列化し、その失敗を明示的に処理してください。ドライバープールを所有するプロセスは、拒否されたクエリ Promise だけでなく、非同期のエラーイベントも監視する必要があります。

バッチモードは呼び出し元が所有するトランザクションではなく、ルートのデータベースハンドルを受け取ります。プラグインの完了フックはバッチのコミット後に実行されます。`MigrationHookError.applied` は、オブザーバーが失敗してもデータベースの変更自体はコミットされたことを意味します。オブザーバーを修復するためにマイグレーション本体を再実行しないでください。

## 既存のアプリケーションを取り込む {#adopt-an-existing-application}

デプロイ済みのジャーナル、バージョン名、チェックサムエンコーディング、およびロック ID を保持してください。2 つ目のジャーナルを作成したり、テーブルの存在から実行済みと推測したりしないでください。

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

テキストのロック ID には PostgreSQL の `hashtext` が使用されており、以前に `pg_advisory_xact_lock(hashtext(...))` を使用していたアプリケーションと互換性があります。ローリングデプロイ中はロック ID を変更しないでください。新しいアプリケーションではインラインのチェックサムと単調増加の `execution_order` が使用されますが、既存のジャーナルでは実際のレイアウトをオプトインする必要があります。存在しない順序付けカラムが指定された場合、アダプターは拒否します。PostgreSQL の履歴検索は接続の `search_path` に従います。明示的な `schema` を指定すると、ジャーナルはそのスキーマに固定されます。設定されたチェックサムのサイドカーは書き込み時にのみ作成され、検査時には作成されません。カスタムの `MigrationHistory` メソッドにより、実行、トランザクション、ロックを再実装することなく既存のストレージ制約に対応できます。

チェックサムのない履歴行は **unverified（未検証）** であり、ソースが変更されていないことの証明にはなりません。適用済みのアーティファクトを確認した後、ランナーの明示的な `adoptChecksums()` または `baseline(names)` API を使用してください。どちらもマイグレーションロックを取得し、既存のダイジェストを上書きすることはありません。ベースラインはマイグレーション本体を実行せずに実行記録のみを登録するため、スキーマがすでに一致しているという根拠が必要です。

`createHardenedRunner` と `runMigrationCli` は、既存のデプロイ向けに以前の Titan のジャーナル、ロック、および関数ソースチェックサム形式を保持します。初回使用時信頼（trust-on-first-use）およびロールバックドリフトの動作は互換性ポリシーとして残っています。新しいアプリケーションでは `createMigrationRunner` を使用してください。レガシーエラーコンストラクターは `LegacyMigrationLockError` および `LegacyMigrationChecksumError` としてエクスポートされています。

## スタックが所有するマイグレーション {#stack-owned-migrations}

データベースへの依存関係だけではスキーマ変更は認可されません。アプリケーションエイリアスによって 1 つのマイグレーション所有者を宣言してください。データベース名とパッケージディレクトリは異なっていてもかまいません：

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

単一のバインディングは配列ではなくオブジェクトにすることができます。`MigrationBinding` 型は `@omnitron-dev/omnitron` からエクスポートされています。各モジュールは上記の既存の `defineMigrationConfig` をエクスポートします。その履歴アダプター、チェックサムエンコーディング、およびロックは独立したまま維持されます。配列は実行順序を指定するものであり、統合されたジャーナルを作成するものではありません。

`config` は、アプリケーションの宣言された `cwd` からの相対パスです。通常のパッケージビルドでは、コンパイル済みペイロード内に `releaseConfig` を出力する必要があります。選択されたローカルリリースおよびリモートデプロイでは、検証済みアーティファクト内のまさにそのメンバーが使用されます。メンバーが欠落している、変更されている、またはディレクトリ外へエスケープしている場合は実行が拒否されます。インポートされたエイリアスは、そのプロデューサーのパッケージを保持します。ソースチェックアウトや別のマイグレーターへのフォールバックはありません。

同じ正規化プランが、ローカル起動、リモートデプロイ、および診断を制御します。プロビジョニングの前に、ローカルスタックは所有権、パス、および解決された接続先を検証します。最初のマイグレーション接続の前に、すべての設定がインポートされ、分離された子プロセス内で定義が解決されます。定義ファクトリは定義のロードのみを行い、`connect()` が接続の作成を担う必要があります。その後、アプリケーション自身の SDK の `executeMigrationOperation` を使用して実行されます。SQL および接続コールバックは実行時に依然として失敗する可能性があり、事前チェック（preflight）はマイグレーションが成功することの証明にはなりません。

設定は、TLS およびセッションオプションを含む完全に解決された `DATABASE_URL` を受け取ります。データベースパスは宣言されたデータベースと一致する必要があります。クエリオプションで URL のホスト、ポート、データベース、または認証情報を置き換えることはできません。解決された同一の宛先に対して所有者が競合する場合、プランは拒否されます。マネージドボールトの解決は引き続きスタックの既存の環境コントラクトの一部であり、シークレットがコマンド引数として渡されることはありません。

マイグレーションの準備では、マイグレーション所有者を選択する前に、スタック内のすべてのアプリケーションに対して `settings.appEnv` を検証します。マイグレーションを行わないアプリケーションが独自の環境オーバーライドを持つことはできますが、不明なアプリケーション名が含まれている場合はプランが拒否されます。選択された各マイグレーターは、他のスタックメンバーの環境ではなく、マネージドシークレットを含む、解決された自身のアプリケーション環境のみを受け取ります。

要求されたすべてのプログラムは、いずれかを実行する前に準備されます。失敗したマイグレーションは候補アプリケーションの有効化をブロックし、中断されたマイグレーションが自動的に再試行されることはありません。以前にコミットされたレジストリはコミットされたままになり、レジストリやデータベースをまたぐグローバルなトランザクションはありません。再開方法を決定する前に、互換性のあるスキーマ変更、バックアップ、および `status`/`verify` を使用してください。

リモートスタック上の明示的なマイグレーション所有者は、1 つの明確なノード上に配置され、コンシューマーよりも先に処理される必要があります。異なるノードに分散した複数の所有者は、プロビジョニングの前に拒否されます。現在のデプロイパスにはグローバルなマイグレーションバリアがないためです。レプリケートされたアプリケーションが、任意のマイグレーション所有者に暗黙的に縮小されることはありません。

### 既存のスクリプト {#existing-scripts}

`migrate: true` は、データベース名をアプリケーションエイリアスとして、従来の `src/database/migrate.ts` → `dist/database/migrate.js` プログラムを保持します。この互換表記では、省略された/ルートの `cwd` は `apps/<database>` を維持し、別の `cwd` が宣言されている場合はそちらが優先されます。スクリプトは `DATABASE_URL` と、元のプロデューサーのアプリプレフィックス付き接続フィールドを受け取ります。このレガシーコントラクトは URL クエリオプションを保持できないため、TLS やルーティング設定を破棄する代わりにそれらを拒否します。実行を制御したことが一度もない `migrationDir` は、明示的なバインディングを宣言するよう促す対処方法とともに拒否されます。

オプトインが存在しない、または `false` の場合はマイグレーションを行いません。リモートノードは、`DATABASE_URL` や従来のスクリプトの存在から権限を推測しなくなりました。レガシーのブール値バインディングは各ノードのローカルデータベースを記述します。共有データベースには明示的な所有者を使用してください。非所有ノードの割り当てが、コントローラーのサービスをプロビジョニングしたりマイグレーションしたりすることはありません。

### プレビューと診断 {#preview-and-diagnosis}

登録済みのスタックでは、マイグレーションはデーモンの `OmnitronProject` レビューおよび実行コントラクト（`reviewStackMigrations`、`migrateStack`、`getStackMigration`）を通じて実行されます：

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

`--release <id> --ledger <file>`（マイグレーションプログラムあたり最大 512 KiB の順序付き JSON 配列）を追加すると、`OmnitronProject.reviewReleaseMigrations` および `migrateRelease` を経由してルーティングされます。これにより、保持されている PostgreSQL バインディングに対して各プログラムの台帳を検証し、最大 1 つの読み取り専用ゲートウェイマウント変更（`gatewayTransition`、`activationAuthorized: false`）をレビューし、アプリケーションのシャットダウン*前*にアクティブなリソース競合を報告（および実行直前に再確認）し、確実に退役した PostgreSQL コンテナー（`retiredBackup`）上でのみ、レビュー済みの未知ダンプバイパスを許可します。

`--dry-run`、`--status`、または `--review <sha256>` と `--request-id <uuid>` の両方のいずれもない単なる `omnitron infra migrate --stack <project>/<stack>` は、データベース接続を開く前に拒否されます。既存の `--request-id` を再利用してもマイグレーションが再実行されることはありません。代わりに `--status <uuid>` で状態を検査してください。省略可能な `[app]` は、レビューまたは実行を 1 つのアプリケーションエイリアスに絞り込みます。`--status` は、レシートの `state` が `succeeded` でない場合、常に 0 以外で終了します。

`--stack` なしで、登録済みスタックマイグレーションポリシーを持たないスタンドアロンエコシステムでは、`omnitron infra migrate [app] [--dry-run]` は `migrate` スクリプトを持つワークスペースパッケージを解決し、依存関係順にパッケージごとに 1 回 `pnpm run migrate` を実行します。明示的な `migrate: false` ポリシーがワークスペーススクリプトにフォールバックすることはありません。

Console および CLI のスタック診断では、設定を実行したりデータベース接続を開いたりすることなく、所有者とプログラムの可用性が表示されます。データベースへのアクセス、スキーマの互換性、およびマイグレーションの完了は、引き続き別個の証跡として扱われます。ランタイムワーカーは、起動時に DDL を適用するのではなく、読み取り専用のランナー API を通じて必要なスキーマを検査する必要があります。

## 最初の書き込み前にリターンリリースを確認する {#post-write-recovery}

新しいリリースでカラムを追加し、そこへの書き込みを開始したと仮定します。以前稼働していたアプリケーションでは、保存された行を正しく解釈できなくなる可能性があります。リハーサルを予定する前に、発行済みの 3 つのリリースを確認してください。

| ロール | 確認事項 |
| --- | --- |
| `incumbent` | 現在トラフィックを処理しているリリースはどれか。 |
| `candidate` | 提案されているリリースでどのマイグレーションファイルが追加されるか。 |
| `recovery` | 書き込み開始後にその履歴を保持できるリターンリリースはどれか。 |

サーバーサイドのエントリポイント `@omnitron-dev/omnitron/recovery-review` は、ローカルの Git ソース、マニフェスト、およびアーカイブを読み取ります。このヘルパーは、QA で確認すべきマイグレーションパスを返します。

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

`registeredRoot` には物理的な設定ディレクトリの絶対パスを指定し、`apps` には静的ペイロードを含むアーティファクトエイリアスの完全な一覧を指定します。各ロールには、それぞれの `release`、`manifestSha256`、`storeRoot`、および `sourceRoot` が必要です。発行済みのマニフェストバイト列と、登録済みプロジェクトと同じ設定プレフィックスを持つクリーンなソースチェックアウトを使用してください。

不一致が検出されると、未記録のファイル、ソースの欠落、またはチェックサムの変更を特定できます。元のインベントリを保持したまま、影響を受けたロールを調査してください。`reviewHistoricalMigrationScope` を使用すると、サポートされているパッカーにおける履歴上のプロデューサー境界を確認できますが、これによってデプロイが許可されるわけではありません。

同じ `@omnitron-dev/omnitron/recovery-review` エントリポイントからは、オフライン検証（qualification）時に使用されるハンドラーリカバリーおよびトランスクリプト検証用のヘルパーもエクスポートされています。

- `prepareHandlerRecovery(request)` および `stageHandlerRecoveryInputs(request, staging)` は、3 つのロールにわたるハンドラー変更入力を検証し、ステージングします。
- `reviewHandlerRecovery(request, proof)` は、ステージングされたリカバリー計画を、取得済みのリプレイ証跡（`HandlerReplayEvidence`）と照合して確認します。
- `reviewEsbuildInputs(request)` は、リリースアーティファクト全体で固定された esbuild プロファイル入力（`EsbuildProfile`、`EsbuildPins`）を検証します。
- `verifyRecoveryTranscript(input)` は、記録されたリカバリートランスクリプトを、期待される検証結果（`RecoveryQualificationExpected`）と照合して検証します。

ソースのレビューが成功しても、データの互換性に関する検証は残ります。隔離された QA 環境でリカバリー検証（qualification）の Pipeline を実行し、新しい書き込みを実際に試したうえで、それらの行に対してリターンリリースが正しく動作することを確認してください。成功した実行 ID とプローブコミットは保存しておいてください。詳細は[リリース証跡の要件](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/README.md#check-three-issued-releases-offline)を参照してください。

## レビュー済みの追加的 PostgreSQL マイグレーションとデータオーナー {#reviewed-additive-postgres-migrations}

通常の `preserve` および `seamless` デプロイチェックでは、マイグレーション履歴への追加は拒否されます。不変なアクティブリリース **A**（incumbent）、準備済みの候補リリース **B**、および独立して準備されたリターンリリース **C**（B のマイグレーション履歴と静的ファイルを共有しつつ、B が書き込んだデータを処理可能）にまたがってレビュー済みの追加的 PostgreSQL マイグレーションを適用するには、`pnpm exec xec migrate-release` と、受信側ホストに独立してインストールされた PostgreSQL データオーナーを併用します。

### 前提条件 {#reviewed-additive-prerequisites}

- すべてのライターを外部から制御できる、分離されたアプリケーション用およびマイグレーション用のデータベースログイン。
- コントローラー上の検証済みリストアポイントおよび監査ストレージ。
- レビュー済みの Pipeline 定義によって生成され、登録（enrollment）前に確認済みの、隔離環境での完全リハーサルおよび中断リハーサルの証跡（リプレイを含む）。
- 既存のデプロイは、明示的に登録されるまで現在のマイグレーションポリシーを維持します。CLI からホスト上のデータオーナーを登録することはできません。

### オペレーターのワークフロー {#reviewed-additive-workflow}

1. **同一 SDK のリターンリリースをステージングする（必要な場合）:** `pnpm exec xec recovery-handlers --dry-run`（続けて `--review <digest>`）を使用して、コミット B に対するレビュー済みの TypeScript ハンドラー差し替えをプライベート Git ref（`refs/omnitron/recovery/handlers-<review>`）にステージングし、`xec recovery-export` でエクスポートして、`xec recovery-issue` で発行します。現行（incumbent）の過去のマイグレーションプログラムは、`@omnitron-dev/omnitron/recovery-review` の `reviewRegistryCliRelease` を使用して独立に検証してください。
2. **リリースセットを検証（qualify）する:** `pnpm exec xec migrate-release plan` は、リリース A、B、C および protocol-3 プローブコミット用の手動 Pipeline 定義を書き出します（ハンドラー差分を使用する場合は、`plan`、`enrollment`、`review`、`apply` のすべてに一貫して `--approval` および `--approval-sha256` を指定してください）。
3. **登録入力をエクスポートして比較する:** QA Pipeline が成功した後、ホストのデータオーナーをバインドする前に、`pnpm exec xec migrate-release enrollment` で検証（qualification）ダイジェストとオーナーフィンガープリント（`deploymentAuthorized: false`）をエクスポートします。
4. **レビューして適用する:** `pnpm exec xec migrate-release review` を実行して返された `digest` を確認し、その後 `--review <digest>` と新しい小文字の `--operation-id <uuid>` を指定して `pnpm exec xec migrate-release apply` を実行します。

| 結果ステータス | 意味 |
| --- | --- |
| `accepted` | 候補リリース B が検証および安定したレディネス（`3` 回連続の正常ウィンドウ）に合格しました。 |
| `returned` | 現行リリース A が元の検証済みスキーマで再開されたか、またはリターンリリース C が進行後のスキーマで検証に合格しました。 |
| `cancelled` | 初期のライターフェンスが、変更なしの証明とともに拒否されました。 |
| `held` | 証明済みの次のアクションが存在しません。予約を保持したまま、`xec migrate-release status --operation-id <uuid>` で状態を確認してください。 |

### データオーナー API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` は、登録済みの受信側ホストで使用されるホスト側の PostgreSQL データオーナープリミティブ（`$OMNITRON_HOME/migration-owner/owner.sock` 配下のプライベートな `0600` Unix ソケット上で動作する `OmnitronPreservedDataOwner`）をエクスポートします。

| エクスポート | 責務 |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | 承認済みの `MigrationContext`（`qualification`、`layout`）、操作 UUID、`MigrationDataHost`、および `PostgresMigrationStore` をローカルの認証済み Netron オーナーソケットにバインドします |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | データベース全体で PostgreSQL のライターロールをフェンスし、バリア状態を読み取ります |
| `PostgresMigrationStore` / `observePostgresMigration` | 永続的なコマンドレシートを保存し、月次パーティションを検証し、物理スキーマおよび履歴の状態を観測します |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | レビュー済みの保持マイグレーション遷移を実行し、正規化された SHA-256 レビューダイジェストを計算します |
| `reviewRegistryCliRelease` | レジストリ発行の過去のマイグレーションプログラムを、ソース、SDK、およびロックファイルの固定情報（`RegistryCliReleaseRequest`）と照合して検証します |

障害モード、整合性調整ルール、およびリカバリー境界については、[インストール済みデータオーナーのコントラクト](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/PRESERVED-MIGRATIONS.md)を参照してください。

## プログラムからの利用と責務の境界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` は、CLI の再利用可能な操作レイヤーです。接続のクリーンアップを担当し、整合性情報を返します。ダイレクトランナーは `up`、`upTo`、`down`、`reset`、`inspect`、`baseline`、および `adoptChecksums` を公開しています。`createMigrationRunnerWithPlugins` は、実行エンジンを変更することなくライフサイクルフックを追加します。ランナーの現在の接続でパラメータ化 SQL を実行するには `migrationSqlClient(db)` を使用します。`loadMigrationFiles(directory)` は互換 CLI と Node ファイルローダーを共有し、明示的にエクスポートされたチェックサムを保持します。`migrationLockKey(databaseName)` は、起動フック向けにその CLI の従来のロック識別子を再現します。すべてのエントリポイントで同じ識別子を維持してください。

Kysera は引き続き独立してインストール可能であり、永続化メカニズムを担当します。Titan は DI、接続ライフサイクル、およびアンビエントトランザクションコンテキストを追加します。Omnitron は運用のデフォルト設定、コマンド、および診断機能を追加します。スキーマ変更とドメイン固有のデータ変換はアプリケーション側が担当します。Console は RPC の結果を利用するだけで、マイグレーションエンジンを持たず、データベースの認証情報を所有することもありません。

リカバリーおよび通知配信については、[運用診断](diagnostics.md)を参照してください。
