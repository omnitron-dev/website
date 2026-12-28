---
id: "ja/omnitron/migrations"
slug: "/ja/docs/omnitron/migrations"
title: "データベースマイグレーション"
description: "共通の Omnitron API と CLI を通じてデータベースマイグレーションを定義、検査、実行します。"
locale: "ja"
canonicalId: "omnitron/migrations"
canonicalSha256: "41c9c274754ecbd0"
---

# データベースマイグレーション {#database-migrations}

マイグレーションの定義、実行、および検査には `@omnitron-dev/omnitron/migration` を使用します。`omnitron migrate` も同じ API を使用します。アプリケーション側で別途 Kysera の依存関係や別のマイグレーション CLI を用意する必要はありません。

## 単一の設定から始める {#start-with-one-configuration}

Omnitron とアプリケーションで使用するドライバーをインストールします。この PostgreSQL の例では、限定的なアダプターを通じてプールを借用します。Titan DI の初期化やデーモンの起動は行いません。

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

`--config path/to/config.ts` で別の設定を選択します。デフォルトのコマンドは `status` であり、検査によってマイグレーションが適用されることはありません。`--daemon` はデーモンのレジストリとデータベースを明示的に選択します。`--config` と併用することはできません。`--to NAME` は指定した名前までを含めて前方一致的に（inclusive prefix として）適用します。`--steps N` は `down` でのみ有効です。無効な引数や競合する引数は、データベースを開く前に失敗します。

`verify` は、定義の変更、ファイルの欠落、**または不明なチェックサム**がある場合に終了コード 2 で終了します。正常な操作は 0 で終了し、その他の失敗ではゼロ以外の終了コードとともに原因と復旧ガイダンスが出力されます。JSON 出力には通常の Omnitron 規約である `{ ok, data }` / `{ ok: false, error, diagnostic }` が使用されます。

CLI から直接マイグレーションの書き込みを行うには、スタンドアロンのライフサイクル権限が必要です。登録済みのコントローラー上でのデーモンスキーマの変更には、[バックエンドのスキーマ計画](./cli.md#backend-replacement)を使用してください。パッケージのマイグレーションスクリプトを提供するスタンドアロンエコシステムでは、`omnitron infra migrate --dry-run` によって解決されたパッケージが依存関係順に表示されます。

## 保証と制約 {#guarantees-and-limits}

| メカニズム | 動作 |
| --- | --- |
| 実行 | CLI および Titan 互換 API を含む単一のエンジンを Kysera が所有します |
| PostgreSQL のロック | 固定された 1 つの接続がアドバイザリロックを保持してマイグレーションを実行します（1 接続のプールでも動作します） |
| デフォルトの原子性 | 各マイグレーション本体、履歴行、およびチェックサムがまとめてコミットされます |
| バッチの原子性 | `transactionMode: 'batch'` は操作全体をまとめてコミットします。トランザクションとエラー時の停止が必要です |
| 検査 | `status`、`inspect`、およびドライランはテーブルを作成せず、履歴の取り込みも行いません |
| 整合性 | SQL 定義はコンテンツダイジェストを持ちます。任意のコールバックでは安定した `checksum` を提供する必要があります |
| ロールバック | 定義の欠落または `down` ハンドラーの欠落がある場合、ロールバックが実行される前に計画全体が拒否されます |
| リトライ | 曖昧な接続失敗の後に盲目的なリトライは行いません。まず永続化された履歴を検査します |
| クリーンアップ | コマンドは自身が所有する接続を閉じ、操作の失敗とクリーンアップの失敗の両方を保持します |

新しいデーモンの PostgreSQL およびローカル SQLite のマイグレーション実行では、同じエンジンを通じてチェックサムが記録されます。従来の手続き型デーモン定義には宣言済みの SHA-256 ソースダイジェストが含まれており、CI で不変のソースファイルと照合されます。トランスパイルやインストールパスによってこれらが変化することはありません。新しい SQL 定義では `defineSqlMigration` を使用して SQL から直接ダイジェストを導出します。

新しいデータベースでは、`omnitron --json migrate up --daemon` に続けて `omnitron --json migrate verify --daemon` を通過する必要があります。チェックサムを持たない古いジャーナル行は `unverified` のままになります。検査や再度の `up` によって過去の整合性が捏造されたり、記録された実行時刻が置き換えられたりすることはありません。チェックサム宣言を追加しても、既存のマイグレーション本体や履歴は書き換えられません。これらの宣言を含むデーモンを更新するには、[検証済みメタデータ移行](./backend-handoff.md#checksum-metadata-on-existing-migrations)をサポートする guardian が必要です。候補 CLI はライフサイクル状態を変更する前に古い guardian を報告します。これはスキーママイグレーションの適用や過去のハッシュの取り込みとは別の処理です。

PostgreSQL と SQLite はトランザクションを伴うスキーマ変更をサポートしています。MySQL の DDL は暗黙的にコミットされる可能性があるため、バッチモードでは MySQL が拒否されます。SQLite にはプロセス間のアドバイザリロックがないため、同時書き込みはビジーエラーで失敗する場合があります。デプロイメントを直列化し、その失敗を明示的に処理してください。ドライバープールを所有するプロセスは、拒否されたクエリ Promise だけでなく、非同期のエラーイベントも監視する必要があります。

バッチモードは呼び出し元が所有するトランザクションではなく、ルートのデータベースハンドルを受け取ります。プラグインの完了フックはバッチのコミット後に実行されます。`MigrationHookError.applied` は、オブザーバーが失敗したにもかかわらずデータベース変更がコミットされたことを意味します。オブザーバーを修復するためにマイグレーション本体を再実行しないでください。

## 既存のアプリケーションを導入する {#adopt-an-existing-application}

デプロイ済みのジャーナル、バージョン名、チェックサムエンコーディング、およびロック ID を保持してください。2 つ目のジャーナルを作成したり、テーブルの存在から実行済みかどうかを推測したりしないでください。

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

テキストのロック ID は PostgreSQL の `hashtext` を使用しており、以前に `pg_advisory_xact_lock(hashtext(...))` を使用していたアプリケーションと互換性があります。ローリングデプロイメント中は ID を変更しないでください。新しいアプリケーションはインラインのチェックサムと単調増加する `execution_order` を使用します。既存のジャーナルは実際のレイアウトをオプトインする必要があります。アダプターは、存在しない順序列の指定を拒否します。PostgreSQL の履歴検索は接続の `search_path` に従います。明示的な `schema` を指定すると、ジャーナルはそのスキーマに固定されます。構成されたチェックサムサイドカーは書き込み時にのみ作成され、検査時には作成されません。カスタムの `MigrationHistory` メソッドは、実行、トランザクション、またはロックを再実装することなく既存のストレージ制約をサポートします。

チェックサムのない履歴行は **unverified（未検証）** であり、ソースが変更されていないことの証明にはなりません。適用済みのアーティファクトを確認した後、ランナーの明示的な `adoptChecksums()` または `baseline(names)` API を使用してください。どちらもマイグレーションロックを取得し、既存のダイジェストを上書きすることはありません。ベースラインはマイグレーション本体を実行せずに実行記録を残すため、スキーマがすでに一致しているという証拠が必要です。

`createHardenedRunner` と `runMigrationCli` は、既存のデプロイメント向けに以前の Titan のジャーナル、ロック、および関数ソースチェックサム形式を保持します。その初回信頼（trust-on-first-use）およびロールバックドリフトの動作は互換性ポリシーとして維持されますが、新しいアプリケーションでは `createMigrationRunner` を使用する必要があります。レガシーなエラーコンストラクタは `LegacyMigrationLockError` および `LegacyMigrationChecksumError` としてエクスポートされます。

## スタック所有のマイグレーション {#stack-owned-migrations}

データベースへの依存関係だけではスキーマ変更の権限は付与されません。アプリケーションのエイリアスによって 1 つのマイグレーション所有者を宣言してください。データベース名とパッケージディレクトリは異なっていても構いません。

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

単一のバインディングでは、配列の代わりにオブジェクトを指定できます。`MigrationBinding` 型は `@omnitron-dev/omnitron` からエクスポートされます。各モジュールは上記の既存の `defineMigrationConfig` をエクスポートします。履歴アダプター、チェックサムエンコーディング、およびロックはそれぞれ独立したまま維持されます。配列は実行順序を指定するものであり、マージされたジャーナルを表すものではありません。

`config` は、アプリケーションで宣言された `cwd` からの相対パスです。通常のパッケージビルドでは、コンパイル済みペイロード内に `releaseConfig` を出力する必要があります。選択されたローカルリリースとリモートデプロイメントでは、検証済みアーティファクトのその正確なメンバーが使用されます。メンバーが欠落、変更、または領域外への逸脱をしている場合は実行が拒否されます。インポートされたエイリアスは、そのプロデューサーのパッケージを保持します。ソースチェックアウトや別のマイグレーターへのフォールバックはありません。

同じ正規化計画がローカル起動、リモートデプロイメント、および診断を駆動します。プロビジョニングの前に、ローカルスタックは所有権、パス、および解決された接続先を検証します。最初のマイグレーション接続の前に、すべての設定がインポートされ、その定義が分離された子プロセスで解決されます。定義ファクトリーは定義の読み込みのみを行う必要があり、接続の作成は `connect()` が担当します。その後、アプリケーション自身の SDK から `executeMigrationOperation` を使用して実行されます。SQL および接続コールバックは実行時に失敗する可能性があるため、プリフライトはマイグレーションが成功することの証明にはなりません。

設定には、TLS やセッションオプションを含む、解決済みの完全な `DATABASE_URL` が渡されます。データベースパスは宣言されたデータベースと一致する必要があります。クエリオプションで URL のホスト、ポート、データベース、または認証情報を置き換えることはできません。同じ解決済み接続先に対して競合する所有者がいる場合、計画は拒否されます。マネージド Vault の解決は引き続きスタックの既存の環境契約の一部であり、シークレットがコマンド引数として渡されることはありません。

マイグレーションの準備では、マイグレーション所有者を選択する前に、スタック内のすべてのアプリケーションに対して `settings.appEnv` を検証します。マイグレーションを行わないアプリケーションが独自の環境オーバーライドを持つことは可能ですが、不明なアプリケーション名がある場合は計画が拒否されます。選択された各マイグレーターは、他のスタックメンバーの環境ではなく、マネージドシークレットを含む自身の解決済みアプリケーション環境のみを受け取ります。

要求されたすべてのプログラムは、いずれかが実行される前に準備されます。マイグレーションが失敗すると候補アプリケーションのアクティベーションがブロックされ、中断されたマイグレーションが自動的にリトライされることはありません。以前にコミットされたレジストリはコミットされたままになり、レジストリやデータベースをまたがるグローバルトランザクションは存在しません。再開方法を決定する前に、互換性のあるスキーマ変更、バックアップ、および `status`/`verify` を使用してください。

リモートスタック上の明示的なマイグレーション所有者は、コンシューマーより前に処理される 1 つの曖昧さのないノードを占有する必要があります。異なるノードに分散した複数の所有者は、プロビジョニング前に拒否されます。現在のデプロイメントパスにはグローバルなマイグレーションバリアがないためです。レプリケーションされたアプリケーションが、暗黙的に任意のマイグレーション所有者へ縮退されることはありません。

### 既存のスクリプト {#existing-scripts}

`migrate: true` は、データベース名をアプリケーションエイリアスとして、従来の `src/database/migrate.ts` → `dist/database/migrate.js` プログラムを保持します。この互換表記では、省略またはルート指定された `cwd` は `apps/<database>` を維持し、別の `cwd` が宣言されている場合はそちらが優先されます。スクリプトは `DATABASE_URL` と、元のプロデューサーのアプリ接頭辞付き接続フィールドを受け取ります。このレガシー契約では URL のクエリオプションを保持できないため、TLS やルーティング設定を破棄する代わりにそれらを拒否します。実行を制御することのなかった `migrationDir` は、明示的なバインディングを宣言するよう促す修正案とともに拒否されます。

オプトインが指定されていない、または `false` の場合はマイグレーションを行いません。リモートノードはもはや `DATABASE_URL` や従来のスクリプトの存在から権限を推測しません。レガシーな真偽値バインディングは各ノードのローカルデータベースを記述します。共有データベースには明示的な所有者を使用してください。所有権を持たないノード割り当てが、コントローラーのサービスをプロビジョニングしたりマイグレーションしたりすることはありません。

### プレビューと診断 {#preview-and-diagnosis}

登録済みのスタックでは、マイグレーションはデーモンの `OmnitronProject` のレビューおよび実行契約（`reviewStackMigrations`、`migrateStack`、`getStackMigration`）を通じて実行されます。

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

`--dry-run`、`--status`、または `--review <sha256>` と `--request-id <uuid>` の両方を指定しない素の `omnitron infra migrate --stack <project>/<stack>` は、データベース接続を開く前に拒否されます。既存の `--request-id` を再利用してもマイグレーションが再実行されることはなく、代わりに `--status <uuid>` でその状態を検査してください。オプションの `[app]` を指定すると、レビューまたは実行の対象を 1 つのアプリケーションエイリアスに絞り込みます。`--status` は、レシートの `state` が `succeeded` でない場合、常にゼロ以外の終了コードで終了します。

`--stack` を指定せず、登録済みのスタックマイグレーションポリシーを持たないスタンドアロンエコシステムでは、`omnitron infra migrate [app] [--dry-run]` が `migrate` スクリプトを持つワークスペースパッケージを解決し、パッケージごとに 1 回ずつ依存関係順で `pnpm run migrate` を実行します。明示的な `migrate: false` ポリシーがワークスペーススクリプトにフォールバックすることはありません。

Console および CLI のスタック診断は、設定を実行したりデータベース接続を開いたりすることなく、所有者とプログラムの可用性を表示します。データベースアクセス、スキーマ互換性、およびマイグレーション完了はそれぞれ独立した証拠として扱われます。ランタイムワーカーは、起動時に DDL を適用するのではなく、読み取り専用のランナー API を通じて必要なスキーマを検査する必要があります。

## 最初の書き込み前に復帰リリースを確認する {#post-write-recovery}

新しいリリースで列を追加し、そこへの書き込みを開始したと仮定します。以前稼働していたアプリケーションは、保存された行を解釈できなくなる可能性があります。リハーサルを予定する前に、発行済みの 3 つのリリースを確認してください。

| 役割 | 確認事項 |
| --- | --- |
| `incumbent` | 現在トラフィックを処理しているリリースはどれですか？ |
| `candidate` | 提案されたリリースはどのマイグレーションファイルを追加しますか？ |
| `recovery` | 書き込み開始後にその履歴を保持できる復帰リリースはどれですか？ |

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

`registeredRoot` には物理的な設定ディレクトリの絶対パスを、`apps` には静的ペイロードを含む成果物エイリアスの完全な一覧を指定してください。各役割には、それぞれ固有の `release`、`manifestSha256`、`storeRoot`、および `sourceRoot` が必要です。登録済みプロジェクトと同じ設定プレフィックスを持つ、発行済みのマニフェストバイト列とクリーンなソースチェックアウトを使用してください。

不一致が検出された場合は、未記録のファイル、存在しないソース、または変更されたチェックサムを特定できます。元のインベントリを保持し、影響を受けた役割を調査してください。`reviewHistoricalMigrationScope` は、サポート対象のパッカーに対する過去のプロデューサー境界を説明できますが、デプロイの権限を付与するものではありません。

同じ `@omnitron-dev/omnitron/recovery-review` エントリーポイントは、オフライン適格性検証中に使用されるハンドラーリカバリーおよびトランスクリプト検証ヘルパーもエクスポートします。

- `prepareHandlerRecovery(request)` と `stageHandlerRecoveryInputs(request, staging)` は、3 つの役割全体でハンドラー変更の入力を検証し、ステージングします。
- `reviewHandlerRecovery(request, proof)` は、ステージングされたリカバリー計画を、取得済みのリプレイ証跡（`HandlerReplayEvidence`）と照合して検証します。
- `reviewEsbuildInputs(request)` は、リリース成果物全体でピン留めされた esbuild プロファイル入力（`EsbuildProfile`、`EsbuildPins`）を検証します。
- `verifyRecoveryTranscript(input)` は、記録されたリカバリートランスクリプトを、期待される適格性検証結果（`RecoveryQualificationExpected`）と照合して検証します。

ソースレビューが成功しても、データ互換性の問題は残ります。隔離された QA 環境でリカバリー適格性検証 Pipeline を実行し、新しい書き込みを実施して、それらの行に対して復帰リリースを確認してください。成功した実行 ID とプローブコミットを保存してください。[リリース証跡の要件](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/README.md#check-three-issued-releases-offline)を参照してください。

## レビュー済みの追加型 PostgreSQL マイグレーションとデータオーナー {#reviewed-additive-postgres-migrations}

通常の `preserve` および `seamless` デプロイチェックは、マイグレーション履歴への追加を拒否します。不変のアクティブリリース **A**（incumbent）、準備済み候補 **B**、および独立して準備された復帰リリース **C**（B のマイグレーション履歴と静的ファイルを共有しつつ、B によって書き込まれたデータを処理可能）にまたがってレビュー済みの追加型 PostgreSQL マイグレーションを適用するには、受信側ホストに独立してインストールされた PostgreSQL データオーナーと併せて `pnpm exec xec migrate-release` を使用します。

### 前提条件 {#reviewed-additive-prerequisites}

- すべてのライターを外部から制御できる、分離されたアプリケーション用およびマイグレーション用のデータベースログイン。
- コントローラー上の検証済みリストアポイントおよび監査ストレージ。
- レビュー済みの Pipeline 定義によって生成され、登録前に確認された、隔離環境での完全リハーサルおよび中断リハーサル（リプレイを含む）の証跡。
- 既存のデプロイメントは、明示的に登録されるまで現在のマイグレーションポリシーを維持します。CLI からホストにデータオーナーを登録することはできません。

### オペレーターワークフロー {#reviewed-additive-workflow}

1. **同一 SDK の復帰リリースをステージングする（必要な場合）：** `pnpm exec xec recovery-handlers --dry-run`（続けて `--review <digest>`）を使用して、コミット B に対するレビュー済み TypeScript ハンドラー置換をプライベート Git ref（`refs/omnitron/recovery/handlers-<review>`）にステージングし、`xec recovery-export` でエクスポートして、`xec recovery-issue` で発行します。現行（incumbent）の過去のマイグレーションプログラムは、`@omnitron-dev/omnitron/recovery-review` の `reviewRegistryCliRelease` を使用して個別に検証してください。
2. **リリースセットの適格性を検証する：** `pnpm exec xec migrate-release plan` は、リリース A、B、C および protocol-3 プローブコミット用の手動 Pipeline 定義を書き込みます（ハンドラー差分を使用する場合は、`plan`、`enrollment`、`review`、および `apply` のすべてに `--approval` と `--approval-sha256` を一貫して指定してください）。
3. **登録入力をエクスポートして比較する：** QA Pipeline が成功した後、ホストのデータオーナーをバインドする前に `pnpm exec xec migrate-release enrollment` を実行して適格性検証ダイジェストとオーナーフィンガープリント（`deploymentAuthorized: false`）をエクスポートします。
4. **レビューして適用する：** `pnpm exec xec migrate-release review` を実行して返された `digest` を確認し、次に `--review <digest>` と新しい小文字の `--operation-id <uuid>` を指定して `pnpm exec xec migrate-release apply` を実行します。

| 処理結果 | 意味 |
| --- | --- |
| `accepted` | 候補 B が検証および安定したレディネス（連続 `3` 回の正常ウィンドウ）に合格しました。 |
| `returned` | 現行リリース A が元の検証済みスキーマで再開したか、復帰リリース C が進行後のスキーマで検証に合格しました。 |
| `cancelled` | 初期のライターフェンスが、変更なしの証明とともに拒否されました。 |
| `held` | 証明された次のアクションが存在しません。予約を保持し、`xec migrate-release status --operation-id <uuid>` で状態を確認してください。 |

### データオーナー API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` は、登録済みの受信側ホストで使用されるホスト側 PostgreSQL データオーナーのプリミティブ（`$OMNITRON_HOME/migration-owner/owner.sock` 配下のプライベート `0600` Unix ソケットを介した `OmnitronPreservedDataOwner`）をエクスポートします。

| エクスポート | 責務 |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | 承認済みの `MigrationContext`（`qualification`、`layout`）、操作 UUID、`MigrationDataHost`、および `PostgresMigrationStore` を、ローカルの認証済み Netron オーナーソケットにバインドする |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | 複数のデータベースにまたがって PostgreSQL ライターロールをフェンスし、バリア状態を読み取る |
| `PostgresMigrationStore` / `observePostgresMigration` | 永続的なコマンドレシートを保存し、月次パーティションを検証し、物理的なスキーマ／履歴状態を監視する |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | レビュー済みの保持マイグレーション遷移を実行し、正規の SHA-256 レビューダイジェストを計算する |
| `reviewRegistryCliRelease` | 過去にレジストリから発行されたマイグレーションプログラムを、ソース、SDK、およびロックファイルのピン留めと照合して検証する（`RegistryCliReleaseRequest`） |

障害モード、調整ルール、およびリカバリー境界については、[インストール済みデータオーナーの契約](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/PRESERVED-MIGRATIONS.md)を参照してください。

## プログラムからの利用と責務の境界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` は、CLI の再利用可能な操作レイヤーです。接続のクリーンアップを担い、整合性情報を返します。ダイレクトランナーは `up`、`upTo`、`down`、`reset`、`inspect`、`baseline`、および `adoptChecksums` を公開します。`createMigrationRunnerWithPlugins` は、実行エンジンを変更することなくライフサイクルフックを追加します。ランナーの現在の接続でパラメーター化された SQL を実行するには、`migrationSqlClient(db)` を使用してください。`loadMigrationFiles(directory)` は互換性 CLI と Node ファイルローダーを共有し、明示的にエクスポートされたチェックサムを保持します。`migrationLockKey(databaseName)` は、起動フック用にその CLI の過去のロック識別子を再現します。すべてのエントリーポイントで同じ識別子を維持してください。

Kysera は引き続き単独でインストール可能であり、永続化メカニズムを担います。Titan は DI、接続ライフサイクル、およびアンビエントトランザクションコンテキストを追加します。Omnitron は運用のデフォルト値、コマンド、および診断機能を追加します。アプリケーションはスキーマ変更とドメイン固有のデータ変換を担います。Console は RPC 結果を利用するだけであり、マイグレーションエンジンを持たず、データベース認証情報を所有することもありません。

リカバリーと通知配信については、[運用診断](diagnostics.md)を参照してください。
