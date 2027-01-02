---
id: "ja/omnitron/migrations"
slug: "/ja/docs/omnitron/migrations"
title: "データベースマイグレーション"
description: "共有の Omnitron API と CLI を通じてデータベースマイグレーションを定義、検査、実行します。"
locale: "ja"
canonicalId: "omnitron/migrations"
canonicalSha256: "99f600798d795dd6"
---

# データベースマイグレーション {#database-migrations}

マイグレーションの定義、実行、および検査には `@omnitron-dev/omnitron/migration` を使用します。`omnitron migrate` も同じ API を使用します。アプリケーション側で別の Kysera 依存関係や第 2 のマイグレーション CLI を用意する必要はありません。

## 1 つの設定から始める {#start-with-one-configuration}

Omnitron と、アプリケーションで使用するドライバーをインストールします。この PostgreSQL の例では、限定的なアダプターを介してプールを借用しており、Titan DI の初期化やデーモンの起動は行いません。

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

`--config path/to/config.ts` で別の設定を選択します。デフォルトのコマンドは `status` であり、検査によってマイグレーションが適用されることはありません。`--daemon` は、デーモンのレジストリとデータベースを明示的に選択します。`--config` と併用することはできません。`--to NAME` は指定した名前までを含めたプレフィックスを適用し、`--steps N` は `down` でのみ有効です。無効な引数や競合する引数は、データベースを開く前に失敗します。

`verify` は、定義の変更、ファイルの欠落、**または不明なチェックサム**がある場合に終了コード 2 で終了します。操作が成功した場合は 0 で終了し、その他の失敗では 0 以外の終了コードを使用し、原因と復旧ガイダンスを含めます。JSON 出力では、通常の Omnitron の `{ ok, data }` / `{ ok: false, error, diagnostic }` コントラクトが使用されます。

CLI による直接のマイグレーション書き込みには、スタンドアロンのライフサイクル権限が必要です。登録済みのコントローラーでは、デーモンのスキーマ変更に[バックエンドスキーマプラン](./cli.md#backend-replacement)を使用してください。パッケージのマイグレーションスクリプトを提供するスタンドアロンエコシステムの場合、`omnitron infra migrate --dry-run` は解決されたパッケージを依存関係の順序で一覧表示します。

## 保証と制限 {#guarantees-and-limits}

| メカニズム | 動作 |
| --- | --- |
| 実行 | CLI と Titan 互換 API を含む単一エンジンを Kysera が所有します |
| PostgreSQL のロック | 1 つの固定された接続がアドバイザリロックを保持してマイグレーションを実行するため、1 接続のプールでも動作します |
| デフォルトの原子性 | 各マイグレーション本体、履歴行、およびチェックサムが一緒にコミットされます |
| バッチの原子性 | `transactionMode: 'batch'` は操作全体をまとめてコミットします。トランザクションのサポートとエラー時の停止が必要です |
| 検査 | `status`、`inspect`、およびドライランはテーブルの作成や履歴の取り込みを行いません |
| 整合性 | SQL 定義にはコンテンツダイジェストが付与されます。任意のコールバックには安定した `checksum` を指定する必要があります |
| ロールバック | 定義の欠落または `down` ハンドラーの欠落がある場合、ロールバックを実行する前にプラン全体が拒否されます |
| リトライ | あいまいな接続障害の後に盲目的なリトライは行いません。まず永続化された履歴を検査してください |
| クリーンアップ | コマンドは自身が所有する接続を閉じ、操作エラーとクリーンアップエラーの両方を保持します |

新しいデーモンの PostgreSQL およびローカル SQLite のマイグレーション実行では、同じエンジンを通じてチェックサムが記録されます。従来の手続き型デーモン定義には宣言された SHA-256 ソースダイジェストが含まれており、CI でイミュータブルなソースファイルと照合されます。トランスパイルやインストールパスによってこれらが変化することはありません。新しい SQL 定義では `defineSqlMigration` を使用して、SQL から直接ダイジェストを導出します。

新しいデータベースでは、`omnitron --json migrate up --daemon` に続いて `omnitron --json migrate verify --daemon` をパスする必要があります。チェックサムを持たない古いジャーナル行は `unverified` のまま残ります。検査を行っても、再度 `up` を実行しても、過去の整合性が新たに捏造されたり、記録済みの実行時刻が置き換えられたりすることはありません。チェックサム宣言を追加しても、既存のマイグレーション本体や履歴は書き換えられません。これらの宣言を含むデーモンを更新するには、[チェック済みメタデータ移行](./backend-handoff.md#checksum-metadata-on-existing-migrations)をサポートする guardian が必要です。候補 CLI は、ライフサイクル状態を変更する前に古い guardian を報告します。これはスキーママイグレーションの適用や過去のハッシュの取り込みとは別個に行われます。

PostgreSQL と SQLite はトランザクションを伴うスキーマ変更をサポートしています。MySQL の DDL は暗黙的にコミットされる場合があるため、バッチモードでは MySQL が拒否されます。SQLite にはプロセス間のアドバイザリロックがないため、同時書き込みがビジーエラーで失敗することがあります。デプロイを直列化し、その失敗を明示的に処理してください。ドライバープールを所有するプロセスは、拒否されたクエリの Promise だけでなく、非同期のエラーイベントも監視する必要があります。

バッチモードは呼び出し元が所有するトランザクションではなく、ルートのデータベースハンドルを受け取ります。プラグインの完了フックはバッチのコミット後に実行されます。`MigrationHookError.applied` は、オブザーバーが失敗したにもかかわらずデータベース変更がコミットされたことを意味します。オブザーバーを修復するためにマイグレーション本体を再実行しないでください。

## 既存アプリケーションの採用 {#adopt-an-existing-application}

デプロイ済みのジャーナル、バージョン名、チェックサムエンコーディング、およびロック ID を保持してください。第 2 のジャーナルを作成したり、テーブルの存在から実行済みかどうかを推測したりしないでください。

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

テキストのロック ID には PostgreSQL の `hashtext` が使用されており、以前に `pg_advisory_xact_lock(hashtext(...))` を使用していたアプリケーションと互換性があります。ローリングデプロイ中はロック ID を変更せずに維持してください。新しいアプリケーションではインラインチェックサムと単調増加する `execution_order` を使用しますが、既存のジャーナルでは実際のレイアウトをオプトインで指定する必要があります。アダプターは、存在しない順序付けカラムの指定を拒否します。PostgreSQL の履歴検索は接続の `search_path` に従いますが、明示的な `schema` を指定するとジャーナルをそのスキーマに固定します。設定されたチェックサムサイドカーは書き込み時にのみ作成され、検査時には決して作成されません。カスタムの `MigrationHistory` メソッドにより、実行、トランザクション、ロックを再実装することなく既存のストレージ制約に対応できます。

チェックサムのない履歴行は **unverified**（未検証）であり、ソースが変更されていないことの証明にはなりません。適用済みのアーティファクトを確認した後、ランナーの明示的な `adoptChecksums()` または `baseline(names)` API を使用してください。どちらもマイグレーションロックを取得し、既存のダイジェストを上書きすることはありません。ベースラインはマイグレーション本体を実行せずに実行記録のみを追加するため、スキーマがすでに一致している証拠が必要です。

`createHardenedRunner` と `runMigrationCli` は、既存のデプロイ向けに以前の Titan ジャーナル、ロック、および関数ソースのチェックサム形式を保持します。その trust-on-first-use（初回使用時信頼）およびロールバックドリフトの動作は互換性ポリシーとして残されています。新しいアプリケーションでは `createMigrationRunner` を使用してください。レガシーエラーコンストラクタは `LegacyMigrationLockError` および `LegacyMigrationChecksumError` としてエクスポートされています。

## スタック所有のマイグレーション {#stack-owned-migrations}

データベースへの依存関係だけではスキーマ変更の権限は付与されません。アプリケーションエイリアスによって 1 つのマイグレーション所有者を宣言してください。データベース名とパッケージディレクトリは異なっていてもかまいません。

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

単一のバインディングは配列ではなくオブジェクトにすることもできます。`MigrationBinding` 型は `@omnitron-dev/omnitron` からエクスポートされます。各モジュールは上記の既存の `defineMigrationConfig` をエクスポートします。履歴アダプター、チェックサムエンコーディング、ロックは独立したまま維持され、配列は統合されたジャーナルではなく実行順序を指定します。

`config` は、アプリケーションで宣言された `cwd` からの相対パスです。通常のパッケージビルドでは、コンパイル済みペイロード内に `releaseConfig` を出力する必要があります。選択されたローカルリリースおよびリモートデプロイでは、検証済みアーティファクトのその正確なメンバーが使用されます。欠落しているメンバー、変更されたメンバー、または範囲外へエスケープするメンバーは実行が拒否されます。インポートされたエイリアスは、そのプロデューサーのパッケージを保持します。ソースチェックアウトや別のマイグレーターへのフォールバックはありません。

同じ正規化済みプランが、ローカル起動、リモートデプロイ、および診断を駆動します。プロビジョニングの前に、ローカルスタックは所有権、パス、および解決された接続先を検証します。最初のマイグレーション接続の前に、すべての設定がインポートされ、その定義が分離された子プロセスで解決されます。定義ファクトリは定義の読み込みのみを行う必要があり、`connect()` が接続の作成を担います。その後、実行にはアプリケーション自身の SDK の `executeMigrationOperation` が使用されます。SQL や接続のコールバックは実行時に失敗する可能性があるため、プリフライトチェックはマイグレーションが成功することの証明にはなりません。

設定は、TLS やセッションオプションを含む解決済みの完全な `DATABASE_URL` を受け取ります。データベースパスは宣言されたデータベースと一致している必要があります。クエリオプションで URL のホスト、ポート、データベース、または認証情報を置き換えることはできません。同じ解決済み宛先に対して所有者が競合する場合、プランは拒否されます。マネージド Vault の解決は引き続きスタックの既存環境コントラクトの一部であり、シークレットがコマンド引数として渡されることはありません。

マイグレーションの準備処理では、マイグレーション所有者を選択する前に、スタック内のすべてのアプリケーションに対して `settings.appEnv` を検証します。マイグレーションを行わないアプリケーションが独自の環境オーバーライドを持つことは可能ですが、不明なアプリケーション名が含まれている場合はプランが拒否されます。選択された各マイグレーターは、他のスタックメンバーの環境ではなく、マネージドシークレットを含む自身の解決済みアプリケーション環境のみを受け取ります。

要求されたすべてのプログラムは、いずれかを実行する前に準備されます。失敗したマイグレーションは候補アプリケーションの有効化をブロックし、中断されたマイグレーションが自動的にリトライされることはありません。すでにコミットされたレジストリはコミットされたまま残ります。レジストリ間やデータベース間をまたぐグローバルなトランザクションは存在しません。再開方法を決定する前に、互換性のあるスキーマ変更、バックアップ、および `status`/`verify` を使用してください。

リモートスタック上の明示的なマイグレーション所有者は、コンシューマーよりも先に処理される 1 つの明確なノードに配置されている必要があります。異なるノードに分散した複数の所有者は、プロビジョニング前に拒否されます。現在のデプロイパスにはグローバルなマイグレーションバリアがないためです。レプリケートされたアプリケーションが、任意のマイグレーション所有者に暗黙的に縮退されることはありません。

### 既存のスクリプト {#existing-scripts}

`migrate: true` は、データベース名をアプリケーションエイリアスとして、従来の `src/database/migrate.ts` → `dist/database/migrate.js` プログラムを保持します。この互換性表記では、省略された、またはルートの `cwd` は `apps/<database>` を保持し、別の宣言された `cwd` が指定されている場合はそちらが優先されます。スクリプトは `DATABASE_URL` と元のプロデューサーのアプリプレフィックス付き接続フィールドを受け取ります。このレガシーコントラクトは URL クエリオプションを保持できないため、TLS やルーティング設定を破棄するのではなく、それらを拒否します。実行を制御したことがない `migrationDir` は、明示的なバインディングを宣言するよう修正案内とともに拒否されます。

オプトインが未指定または `false` の場合は、マイグレーションを行わないことを意味します。リモートノードは、`DATABASE_URL` や従来のスクリプトの存在から権限を推測しなくなりました。レガシーのブール値バインディングは各ノードのローカルデータベースを記述するため、共有データベースには明示的な所有者を使用してください。所有権を持たないノードの割り当てによって、コントローラーのサービスがプロビジョニングまたはマイグレーションされることはありません。

### プレビューと診断 {#preview-and-diagnosis}

登録済みスタックの場合、マイグレーションはデーモンの `OmnitronProject` レビューおよび実行コントラクト（`reviewStackMigrations`、`migrateStack`、`getStackMigration`）を通じて実行されます。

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

`--release <id> --ledger <file>`（マイグレーションプログラムあたり最大 512 KiB の順序付き JSON 配列）を追加すると、`OmnitronProject.reviewReleaseMigrations` および `migrateRelease` を経由するようになり、保持されている PostgreSQL バインディングに対して各プログラムの台帳を検証し、最大 1 つの読み取り専用ゲートウェイマウント変更（`gatewayTransition`、`activationAuthorized: false`）をレビューし、アプリケーションのシャットダウン*前*にアクティブなリソース競合を報告して（実行直前にも再チェックし）、確実に退役済みの PostgreSQL コンテナ（`retiredBackup`）でのみレビュー済みの未知ダンプのバイパスを許可します。

`--dry-run`、`--status`、または `--review <sha256>` と `--request-id <uuid>` の両方のいずれも指定しない裸の `omnitron infra migrate --stack <project>/<stack>` は、データベース接続を開く前に拒否されます。既存の `--request-id` を再利用してもマイグレーションが再実行されることはありません。代わりに `--status <uuid>` で状態を確認してください。オプションの `[app]` を指定すると、レビューまたは実行の対象を 1 つのアプリケーションエイリアスに絞り込めます。`--status` は、レシートの `state` が `succeeded` でない場合に 0 以外の終了コードで終了します。

`--stack` を指定せず、登録済みのスタックマイグレーションポリシーがないスタンドアロンエコシステムでは、`omnitron infra migrate [app] [--dry-run]` が `migrate` スクリプトを持つワークスペースパッケージを解決し、依存関係の順序でパッケージごとに 1 回 `pnpm run migrate` を実行します。明示的な `migrate: false` ポリシーがワークスペーススクリプトにフォールバックすることはありません。

Console および CLI のスタック診断では、設定を実行したりデータベース接続を開いたりせずに、所有者とプログラムの可用性を表示します。データベースアクセス、スキーマ互換性、およびマイグレーション完了は、それぞれ別個の証跡として扱われます。ランタイムワーカーは、起動時に DDL を適用するのではなく、読み取り専用のランナー API を通じて必要なスキーマを検査する必要があります。

## 最初の書き込み前にリターンリリースを確認する {#post-write-recovery}

新しいリリースで列が追加され、その列への書き込みが始まったとします。以前稼働していたアプリケーションは、保存された行を解釈できなくなる可能性があります。リハーサルを予定する前に、発行済みの 3 つのリリースを確認してください。

| ロール | 確認事項 |
| --- | --- |
| `incumbent` | 現在トラフィックを処理しているリリースはどれか？ |
| `candidate` | 提案されたリリースはどのマイグレーションファイルを追加するか？ |
| `recovery` | 書き込み開始後にその履歴を維持できるリターンリリースはどれか？ |

サーバー側のエントリーポイント `@omnitron-dev/omnitron/recovery-review` は、ローカルの Git ソース、マニフェスト、およびアーカイブを読み取ります。このヘルパーは、QA で確認すべきマイグレーションパスを返します。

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

`registeredRoot` には物理的な絶対構成ディレクトリを指定し、`apps` には静的ペイロードを含むアーティファクトエイリアスの完全な一覧を指定します。各ロールにはそれぞれ `release`、`manifestSha256`、`storeRoot`、および `sourceRoot` が必要です。登録済みプロジェクトと同じ構成プレフィックスを持つ、発行済みマニフェストのバイトデータとクリーンなソースチェックアウトを使用してください。

不一致が生じた場合は、未記録のファイル、欠落したソース、または変更されたチェックサムを特定できる場合があります。元のインベントリを保持したまま、影響を受けたロールを調査してください。`reviewHistoricalMigrationScope` は、サポートされているパッカーの過去のプロデューサー境界を説明できますが、デプロイ権限を付与するものではありません。

同じ `@omnitron-dev/omnitron/recovery-review` エントリーポイントでは、オフライン適格性確認で使用されるハンドラーリカバリおよびトランスクリプト検証ヘルパーもエクスポートしています：

- `prepareHandlerRecovery(request)` および `stageHandlerRecoveryInputs(request, staging)` は、3 つのロールにわたるハンドラー変更入力を検証してステージングします。
- `reviewHandlerRecovery(request, proof)` は、ステージングされたリカバリ計画を取得済みのリプレイ証跡（`HandlerReplayEvidence`）と照合して確認します。
- `reviewEsbuildInputs(request)` は、リリースアーティファクト全体で固定された esbuild プロファイル入力（`EsbuildProfile`、`EsbuildPins`）を検証します。
- `verifyRecoveryTranscript(input)` は、記録されたリカバリトランスクリプトを期待される適格性確認結果（`RecoveryQualificationExpected`）と照合して検証します。

ソースレビューが成功しても、データ互換性の問題は残ります。隔離された QA 環境でリカバリ適格性確認 Pipeline を実行し、新しい書き込みを実施して、それらの行に対してリターンリリースが問題なく動作することを確認してください。成功した実行 ID とプローブコミットを保管してください（`probeCommit` は Console と `reviewedDeploymentRecovery` の両方で、小文字の 40 文字 SHA-1 または 64 文字 SHA-256 の完全な Git OID を受け付けます）。詳細は[リリース証跡の要件](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/README.md#check-three-issued-releases-offline)を参照してください。

## レビュー済みの追加型 PostgreSQL マイグレーションとデータオーナー {#reviewed-additive-postgres-migrations}

通常の `preserve` および `seamless` デプロイチェックでは、マイグレーション履歴への追加は拒否されます。イミュータブルな現行アクティブリリース **A**（incumbent）、準備済み候補 **B**、および独立した準備済みリターンリリース **C**（B のマイグレーション履歴と静的ファイルを共有しつつ、B によって書き込まれたデータを処理可能）にわたってレビュー済みの追加型 PostgreSQL マイグレーションを適用するには、受信側に独立してインストールされた PostgreSQL データオーナーとあわせて `pnpm exec xec migrate-release` を使用してください。

### 前提条件 {#reviewed-additive-prerequisites}

- すべてのライターを外部から制御できる、分離されたアプリケーション用およびマイグレーション用のデータベースログイン。
- コントローラー上の検証済みリストアポイントおよび監査ストレージ。
- レビュー済みの Pipeline 定義によって生成され、登録（enrollment）前に確認された、隔離環境での完全リハーサルおよび中断リハーサルの証跡（リプレイを含む）。
- 既存のデプロイメントは、明示的に登録されるまで現在のマイグレーションポリシーを維持します。CLI からホスト上のデータオーナーを登録することはできません。

### オペレーターのワークフロー {#reviewed-additive-workflow}

1. **同一 SDK のリターンリリースをステージングする（必要な場合）:** `pnpm exec xec recovery-handlers --dry-run`（続けて `--review <digest>`）を使用して、コミット B に対するレビュー済みの TypeScript ハンドラー置換をプライベート Git ref（`refs/omnitron/recovery/handlers-<review>`）にステージングし、`xec recovery-export` でエクスポートして、`xec recovery-issue` で発行します。現行リリース（incumbent）の過去のマイグレーションプログラムは、`@omnitron-dev/omnitron/recovery-review` の `reviewRegistryCliRelease` を用いて独立して検証してください。
2. **リリースセットの適格性を確認する:** `pnpm exec xec migrate-release plan` は、リリース A、B、C および protocol-3 プローブコミット用の手動 Pipeline 定義を書き出します（ハンドラー差分を使用する場合は、`plan`、`enrollment`、`review`、`apply` のすべてに `--approval` と `--approval-sha256` を一貫して追加してください）。
3. **登録入力をエクスポートして比較する:** QA Pipeline の成功後、ホストのデータオーナーをバインドする前に、`pnpm exec xec migrate-release enrollment` で適格性確認ダイジェストとオーナーフィンガープリント（`deploymentAuthorized: false`）をエクスポートします。
4. **レビューして適用する:** `pnpm exec xec migrate-release review` を実行して返された `digest` を確認し、その後 `--review <digest>` と新しい小文字の `--operation-id <uuid>` を指定して `pnpm exec xec migrate-release apply` を実行します。

| 結果区分 | 意味 |
| --- | --- |
| `accepted` | 候補 B が検証および安定準備状態（`3` ウィンドウ連続の正常状態）に合格しました。 |
| `returned` | 現行リリース A が元の検証済みスキーマで再開されたか、リターンリリース C が進行後のスキーマでの検証に合格しました。 |
| `cancelled` | 初期のライターフェンスが変更なしの証明とともに拒否されました。 |
| `held` | 証明された次のアクションが存在しません。予約を保持し、`xec migrate-release status --operation-id <uuid>` で状態を確認してください。 |

### データオーナー API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` は、登録済みの受信側で使用されるホスト側の PostgreSQL データオーナープリミティブ（`$OMNITRON_HOME/migration-owner/owner.sock` 配下のプライベート `0600` Unix ソケットを介した `OmnitronPreservedDataOwner`）をエクスポートします：

| エクスポート | 責務 |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | 承認済みの `MigrationContext`（`qualification`、`layout`）、操作 UUID、`MigrationDataHost`、および `PostgresMigrationStore` をローカルの認証済み Netron オーナーソケットにバインドする |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | データベース全体で PostgreSQL ライターロールをフェンスし、バリア状態を読み取る |
| `PostgresMigrationStore` / `observePostgresMigration` | 永続的なコマンドレシートの保存、月次パーティションの検証、および物理スキーマ／履歴状態の観測を行う |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | レビュー済みの保持マイグレーション遷移を実行し、正規化された SHA-256 レビューダイジェストを計算する |
| `reviewRegistryCliRelease` | レジストリから発行された過去のマイグレーションプログラムをソース、SDK、およびロックファイルの固定値（`RegistryCliReleaseRequest`）と照合して検証する |

障害モード、調整ルール、およびリカバリ境界については、[インストール済みデータオーナーの規約](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/PRESERVED-MIGRATIONS.md)を参照してください。

## プログラムからの利用と責務の境界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` は、CLI の再利用可能な操作レイヤーです。接続のクリーンアップを担い、整合性情報を返します。ダイレクトランナーは `up`、`upTo`、`down`、`reset`、`inspect`、`baseline`、および `adoptChecksums` を公開しています。`createMigrationRunnerWithPlugins` は、実行エンジンを変更することなくライフサイクルフックを追加します。ランナーの現在の接続でパラメータ化 SQL を実行するには `migrationSqlClient(db)` を使用してください。`loadMigrationFiles(directory)` は互換 CLI と Node ファイルローダーを共有し、明示的にエクスポートされたチェックサムを保持します。`migrationLockKey(databaseName)` は、起動フック用にその CLI の従来のロック識別子を再現します。すべてのエントリーポイントで同じ識別子を維持してください。

Kysera は引き続き単独でインストール可能であり、永続化メカニズムを担います。Titan は DI、接続ライフサイクル、およびアンビエントトランザクションコンテキストを追加します。Omnitron は運用上のデフォルト設定、コマンド、および診断機能を追加します。スキーマ変更とドメイン固有のデータ変換はアプリケーションが担います。Console は RPC の結果を消費するだけであり、マイグレーションエンジンを持たず、データベース認証情報を保持することもありません。

リカバリおよび通知配信については、[運用診断](diagnostics.md)を参照してください。
