---
id: "ja/omnitron/migrations"
slug: "/ja/docs/omnitron/migrations"
title: "データベースマイグレーション"
description: "共有の Omnitron API および CLI を通じてデータベースマイグレーションを定義、検査、実行します。"
locale: "ja"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# データベースマイグレーション {#database-migrations}

マイグレーションの定義、実行、検査には `@omnitron-dev/omnitron/migration` を使用します。`omnitron migrate` も同じ API を使用しています。アプリケーション側に別の Kysera 依存関係や 2 つ目のマイグレーション CLI を用意する必要はありません。

## 1 つの設定から始める {#start-with-one-configuration}

Omnitron とアプリケーションで使用するドライバーをインストールします。この PostgreSQL の例では、最小限のアダプターを介してプールを借用しており、Titan DI の初期化やデーモンの起動は行いません。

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

`--config path/to/config.ts` で別の設定を選択します。デフォルトのコマンドは `status` であり、検査コマンドがマイグレーションを適用することはありません。`--daemon` はデーモンのレジストリとデータベースを明示的に選択します。`--config` との併用はできません。`--to NAME` は指定した名前まで（その名前を含む）の先頭部分を適用します。`--steps N` は `down` でのみ有効です。無効な引数や競合する引数は、データベースを開く前に失敗します。

`verify` は定義の変更、ファイルの欠落、**または不明なチェックサム**がある場合に終了コード 2 で終了します。操作が成功した場合は 0 で終了し、その他の失敗では 0 以外の終了コードを使用し、原因と復旧ガイダンスを含めます。JSON 出力は通常の Omnitron の `{ ok, data }` / `{ ok: false, error, diagnostic }` 規約に従います。

CLI による直接のマイグレーション書き込みには、スタンドアロンのライフサイクル権限が必要です。登録済みのコントローラーでデーモンのスキーマを変更する場合は、[バックエンドスキーマプラン](./cli.md#backend-replacement)を使用してください。パッケージのマイグレーションスクリプトを提供するスタンドアロンエコシステムでは、`omnitron infra migrate --dry-run` によって解決されたパッケージが依存関係順に表示されます。

## 保証と制限 {#guarantees-and-limits}

| 仕組み | 動作 |
| --- | --- |
| 実行 | CLI および Titan 互換 API を含め、Kysera が単一のエンジンを担当します |
| PostgreSQL のロック | 1 つの固定された接続がアドバイザリロックを保持してマイグレーションを実行するため、1 接続のプールでも動作します |
| デフォルトの原子性 | 各マイグレーション本体、履歴行、およびチェックサムがまとめてコミットされます |
| バッチの原子性 | `transactionMode: 'batch'` は操作全体をまとめてコミットします。トランザクションのサポートとエラー時の停止が必要です |
| 検査 | `status`、`inspect`、およびドライランはテーブルの作成や履歴の取り込みを行いません |
| 整合性 | SQL 定義にはコンテンツダイジェストが付与されます。任意のコールバックには安定した `checksum` を指定する必要があります |
| ロールバック | 定義の欠落や `down` ハンドラーの欠落がある場合、ロールバックを開始する前にプラン全体が拒否されます |
| リトライ | 曖昧な接続失敗の後に盲目的なリトライは行いません。まず永続化された履歴を確認してください |
| クリーンアップ | コマンドは自身が所有する接続を閉じ、操作の失敗とクリーンアップの失敗の双方を保持します |

新しいデーモンの PostgreSQL およびローカル SQLite のマイグレーション実行では、同じエンジンを通じてチェックサムが記録されます。従来の手続き型デーモン定義には宣言された SHA-256 ソースダイジェストが含まれており、CI で不変のソースファイルと照合されます。トランスパイルやインストールパスによってこれらが変化することはありません。新しい SQL 定義では `defineSqlMigration` を使用して SQL から直接ダイジェストを導出します。

新規のデータベースでは、`omnitron --json migrate up --daemon` に続いて `omnitron --json migrate verify --daemon` が成功する必要があります。チェックサムのない古いジャーナル行は `unverified` のままとなり、検査や再度の `up` によって過去の整合性を捏造したり、記録済みの実行時刻を置き換えたりすることはありません。チェックサム宣言を追加しても、既存のマイグレーション本体や履歴は書き換えられません。これらの宣言を含むデーモンを更新するには、[チェック済みメタデータ移行](./backend-handoff.md#checksum-metadata-on-existing-migrations)をサポートするガーディアンが必要です。候補の CLI はライフサイクル状態を変更する前に古いガーディアンを報告します。これはスキーママイグレーションの適用や過去のハッシュの取り込みとは別の処理です。

PostgreSQL と SQLite はトランザクションを伴うスキーマ変更をサポートしています。MySQL の DDL は暗黙的にコミットされる場合があるため、バッチモードでは MySQL を拒否します。SQLite にはプロセス間のアドバイザリロックがないため、同時書き込みがビジーエラーで失敗する可能性があります。デプロイを直列化し、その失敗を明示的に処理してください。ドライバープールを所有するプロセスは、拒否されたクエリの Promise だけでなく、プールの非同期エラーイベントも監視する必要があります。

バッチモードは呼び出し元が所有するトランザクションではなく、ルートデータベースハンドルを受け取ります。プラグインの完了フックはバッチのコミット後に実行されます。`MigrationHookError.applied` は、オブザーバーが失敗したもののデータベース変更自体はコミットされたことを意味します。オブザーバーを修復するためにマイグレーション本体を再実行しないでください。

## 既存のアプリケーションを取り込む {#adopt-an-existing-application}

デプロイ済みのジャーナル、バージョン名、チェックサムエンコーディング、およびロック ID を維持してください。2 つ目のジャーナルを作成したり、テーブルの存在から実行済みかどうかを推測したりしないでください。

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

テキストのロック ID には PostgreSQL の `hashtext` が使用され、以前に `pg_advisory_xact_lock(hashtext(...))` を使用していたアプリケーションと互換性があります。ローリングデプロイ中は ID を変更しないでください。新しいアプリケーションではインラインのチェックサムと単調増加する `execution_order` を使用しますが、既存のジャーナルでは実際のレイアウトに合わせてオプトインする必要があります。存在しない順序列が指定された場合、アダプターはこれを拒否します。PostgreSQL の履歴参照は接続の `search_path` に従い、明示的な `schema` を指定するとジャーナルがそのスキーマに固定されます。構成されたチェックサムのサイドカーは書き込み時にのみ作成され、検査時には決して作成されません。カスタムの `MigrationHistory` メソッドを使用すると、実行、トランザクション、ロックを再実装することなく既存のストレージ制約に対応できます。

チェックサムのない過去の履歴行は**未検証（unverified）**であり、ソースが変更されていないことの証明にはなりません。適用済みのアーティファクトを確認した後、ランナーの明示的な `adoptChecksums()` または `baseline(names)` API を使用してください。どちらもマイグレーションロックを取得し、既存のダイジェストを上書きすることはありません。ベースラインはマイグレーション本体を実行せずに実行記録のみを登録するため、スキーマがすでに一致しているという根拠が必要です。

`createHardenedRunner` と `runMigrationCli` は、既存のデプロイメント向けに以前の Titan ジャーナル、ロック、および関数ソースチェックサム形式を保持しています。その初回使用時信頼（trust-on-first-use）とロールバックドリフトの挙動は互換性ポリシーとして残されているため、新しいアプリケーションでは `createMigrationRunner` を使用してください。レガシーエラーコンストラクタは `LegacyMigrationLockError` および `LegacyMigrationChecksumError` としてエクスポートされています。

## スタック所有のマイグレーション {#stack-owned-migrations}

データベースへの依存関係だけではスキーマ変更の権限は付与されません。アプリケーションエイリアスによって 1 つのマイグレーション所有者を宣言してください。データベース名とパッケージディレクトリは異なっていても構いません。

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

単一のバインディングは配列ではなくオブジェクトにすることもできます。`MigrationBinding` 型は `@omnitron-dev/omnitron` からエクスポートされています。各モジュールは上記の既存の `defineMigrationConfig` をエクスポートします。その履歴アダプター、チェックサムエンコーディング、およびロックは独立したままであり、配列は統合されたジャーナルではなく実行順序を指定します。

`config` はアプリケーションで宣言された `cwd` からの相対パスです。通常のパッケージビルドでは、コンパイル済みペイロード内に `releaseConfig` を出力する必要があります。選択されたローカルリリースおよびリモートデプロイメントでは、検証済みアーティファクト内のその正確なメンバーが使用されます。メンバーの欠落、変更、またはディレクトリ外へのエスケープがある場合は実行が拒否されます。インポートされたエイリアスはプロデューサーのパッケージを保持します。ソースチェックアウトや別のマイグレーターへのフォールバックはありません。

同じ正規化されたプランが、ローカル起動、リモートデプロイメント、および診断を駆動します。プロビジョニング前に、ローカルスタックは所有権、パス、および解決された接続先を検証します。最初のマイグレーション接続の前に、すべての設定がインポートされ、分離された子プロセス内で定義が解決されます。定義ファクトリは定義の読み込みのみを行う必要があり、接続の作成は `connect()` が担当します。その後、実行にはアプリケーション自身の SDK の `executeMigrationOperation` が使用されます。SQL や接続コールバックは実行時に失敗する可能性があり、プリフライトチェックはマイグレーションの成功を保証するものではありません。

設定には、TLS やセッションオプションを含む解決済みの完全な `DATABASE_URL` が渡されます。データベースパスは宣言されたデータベースと一致している必要があります。クエリオプションによって URL のホスト、ポート、データベース、または認証情報を置き換えることはできません。同じ解決済み接続先に対して所有者が競合している場合、プランは拒否されます。マネージドボールトの解決は引き続きスタックの既存の環境変数規約の一部であり、シークレットがコマンド引数として渡されることはありません。

マイグレーションの準備処理では、マイグレーション所有者を選択する前に、スタック内のすべてのアプリケーションに対して `settings.appEnv` を検証します。マイグレーションを行わないアプリケーションが独自の環境オーバーライドを持っていても構いませんが、未知のアプリケーション名が含まれている場合はプランが拒否されます。選択された各マイグレーターは、他のスタックメンバーの環境ではなく、マネージドシークレットを含む自身の解決済みアプリケーション環境のみを受け取ります。

要求されたすべてのプログラムは、いずれかが実行される前に準備されます。マイグレーションが失敗すると候補アプリケーションの有効化がブロックされ、中断されたマイグレーションが自動的にリトライされることはありません。以前にコミットされたレジストリはコミットされたまま残り、レジストリやデータベースをまたぐグローバルトランザクションは存在しません。再開方法を決定する前に、互換性のあるスキーマ変更、バックアップ、および `status`/`verify` を活用してください。

リモートスタック上の明示的なマイグレーション所有者は、コンシューマーより先に処理される 1 つの明確なノードに配置されている必要があります。複数の所有者が異なるノードに分散している場合、現在のデプロイメントパスにはグローバルなマイグレーションバリアが存在しないため、プロビジョニング前に拒否されます。レプリケートされたアプリケーションが、暗黙のうちに任意のマイグレーション所有者に縮退されることはありません。

### 既存のスクリプト {#existing-scripts}

`migrate: true` は、データベース名をアプリケーションエイリアスとして、従来の `src/database/migrate.ts` → `dist/database/migrate.js` プログラムを維持します。この互換性表記では、`cwd` が省略された場合またはルートの場合は `apps/<database>` が保持され、別の `cwd` が宣言されている場合はそちらが優先されます。スクリプトには `DATABASE_URL` と元のプロデューサーのアプリプレフィックス付き接続フィールドが渡されます。このレガシー規約では URL クエリオプションを保持できないため、TLS やルーティング設定を切り捨てるのではなくエラーとして拒否します。実行を制御することのなかった `migrationDir` は、明示的なバインディングを宣言するよう促す修正方法とともに拒否されます。

オプトインが指定されていないか `false` の場合は、マイグレーションを行わないことを意味します。リモートノードは `DATABASE_URL` や従来のスクリプトの存在から権限を推測することはなくなりました。レガシーの真偽値バインディングは各ノードのローカルデータベースを記述するものであり、共有データベースには明示的な所有者を使用してください。所有権を持たないノード割り当てが、コントローラーのサービスをプロビジョニングしたりマイグレーションしたりすることはありません。

### プレビューと診断 {#preview-and-diagnosis}

登録済みのスタックでは、マイグレーションはデーモンの `OmnitronProject` レビューおよび実行規約（`reviewStackMigrations`、`migrateStack`、`getStackMigration`）を通じて実行されます。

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

`--dry-run`、`--status`、または `--review <sha256>` と `--request-id <uuid>` の両方のいずれも指定されていない素の `omnitron infra migrate --stack <project>/<stack>` は、データベース接続を開く前に拒否されます。既存の `--request-id` を再利用してもマイグレーションが再実行されることはありません。状態を確認するには代わりに `--status <uuid>` を使用してください。任意の `[app]` を指定すると、レビューまたは実行の対象を 1 つのアプリケーションエイリアスに絞り込めます。`--status` は、レシートの `state` が `succeeded` でない場合、常に 0 以外の終了コードで終了します。

登録済みのスタックマイグレーションポリシーがないスタンドアロンエコシステムで `--stack` を省略した場合、`omnitron infra migrate [app] [--dry-run]` は `migrate` スクリプトを持つワークスペースパッケージを解決し、依存関係順にパッケージごとに 1 回ずつ `pnpm run migrate` を実行します。明示的な `migrate: false` ポリシーがワークスペーススクリプトにフォールバックすることはありません。

Console と CLI のスタック診断では、設定を実行したりデータベース接続を開いたりせずに、所有者とプログラムの可用性が表示されます。データベースへのアクセス権、スキーマの互換性、およびマイグレーションの完了は、それぞれ独立した証跡として扱われます。ランタイムワーカーは、起動時に DDL を適用するのではなく、読み取り専用のランナー API を通じて必要なスキーマを検査するようにしてください。

## 最初の書き込み前に復帰リリースを確認する {#post-write-recovery}

新しいリリースでカラムを追加し、そこへの書き込みを開始したと仮定します。それまで稼働していたアプリケーションは、保存された行を解釈できなくなる可能性があります。リハーサルをスケジュールする前に、発行済みの 3 つのリリースを確認してください。

| ロール | 確認事項 |
| --- | --- |
| `incumbent` | 現在トラフィックを処理しているリリースはどれか。 |
| `candidate` | 提案中のリリースで追加されるマイグレーションファイルはどれか。 |
| `recovery` | 書き込み開始後にその履歴を保持できる復帰リリースはどれか。 |

サーバー側エントリーポイント `@omnitron-dev/omnitron/recovery-review` は、ローカルの Git ソース、マニフェスト、およびアーカイブを読み取ります。このヘルパーは、QA で検証すべきマイグレーションパスを返します。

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

`registeredRoot` には絶対パスの物理設定ディレクトリを指定し、`apps` には静的ペイロードを含むアーティファクトエイリアスの完全な一覧を指定します。各ロールには、それぞれの `release`、`manifestSha256`、`storeRoot`、および `sourceRoot` が必要です。発行済みのマニフェストバイト列と、登録済みプロジェクトと同じ設定プレフィックスを持つクリーンなソースチェックアウトを使用してください。

不一致があると、未記録のファイル、欠落したソース、または変更されたチェックサムを検出できます。元のインベントリを保持したまま、影響を受けたロールを調査してください。`reviewHistoricalMigrationScope` は、サポート対象パッカーの履歴プロデューサー境界を説明できますが、デプロイを許可するものではありません。

同じ `@omnitron-dev/omnitron/recovery-review` エントリーポイントでは、オフライン認定時に使用するハンドラー復旧およびトランスクリプト検証ヘルパーもエクスポートしています。

- `prepareHandlerRecovery(request)` と `stageHandlerRecoveryInputs(request, staging)` は、3 つのロール全体でハンドラー変更の入力を検証し、ステージングします。
- `reviewHandlerRecovery(request, proof)` は、ステージングされた復旧計画を、取得済みのリプレイ証跡（`HandlerReplayEvidence`）と照合して検証します。
- `reviewEsbuildInputs(request)` は、リリースアーティファクト全体で固定された esbuild プロファイル入力（`EsbuildProfile`、`EsbuildPins`）を検証します。
- `verifyRecoveryTranscript(input)` は、記録された復旧トランスクリプトを、期待される認定結果（`RecoveryQualificationExpected`）と照合して検証します。

ソースレビューに合格しても、データの互換性に関する検証は依然として必要です。隔離された QA 環境で復旧認定 Pipeline を実行し、新しい書き込みを実施したうえで、それらの行に対して復帰リリースを確認してください。成功した実行 ID とプローブコミットを保管してください。詳細は[リリース証跡要件](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline)を参照してください。

## プログラムからの利用と責任境界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` は CLI の再利用可能な操作レイヤーです。接続のクリーンアップを担当し、整合性情報を返します。直接ランナーは `up`、`upTo`、`down`、`reset`、`inspect`、`baseline`、および `adoptChecksums` を公開します。`createMigrationRunnerWithPlugins` は実行エンジンを変更せずにライフサイクルフックを追加します。ランナーの現在の接続でパラメータ化 SQL を実行するには `migrationSqlClient(db)` を使用してください。`loadMigrationFiles(directory)` は互換 CLI と Node ファイルローダーを共有し、明示的にエクスポートされたチェックサムを保持します。`migrationLockKey(databaseName)` は起動フック向けにその CLI の従来のロック識別子を再現します。すべてのエントリーポイントで同じ識別子を維持してください。

Kysera は引き続き独立してインストール可能であり、永続化メカニズムを担当します。Titan は DI、接続ライフサイクル、およびアンビエントトランザクションコンテキストを追加します。Omnitron は運用のデフォルト設定、コマンド、および診断機能を追加します。アプリケーションはスキーマ変更とドメイン固有のデータ変換を担当します。Console は RPC 結果を利用するのみであり、マイグレーションエンジンを持たず、データベース認証情報を保持することもありません。

復旧および通知配信については、[運用診断](diagnostics.md)を参照してください。
