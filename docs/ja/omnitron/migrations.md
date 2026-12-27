---
id: "ja/omnitron/migrations"
slug: "/ja/docs/omnitron/migrations"
title: "データベースマイグレーション"
description: "共通の Omnitron API と CLI を通じてデータベースマイグレーションを定義、検査、および実行します。"
locale: "ja"
canonicalId: "omnitron/migrations"
canonicalSha256: "79d565c4817b41f0"
---

# データベースマイグレーション {#database-migrations}

マイグレーションの定義、実行、および検査には `@omnitron-dev/omnitron/migration` を使用します。`omnitron migrate` も同じ API を使用します。アプリケーションに個別の Kysera 依存関係や別のマイグレーション CLI を用意する必要はありません。

## 1 つの設定から始める {#start-with-one-configuration}

Omnitron とアプリケーションで使用するドライバーをインストールします。この PostgreSQL の例では、限定的なアダプターを介してプールを借用します。Titan DI の初期化やデーモンの起動は行いません。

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

`--config path/to/config.ts` で別の設定を選択します。デフォルトのコマンドは `status` であり、検査によってマイグレーションが適用されることはありません。`--daemon` はデーモンのレジストリとデータベースを明示的に選択します。これは `--config` と併用できません。`--to NAME` は指定名までを含むプレフィックスを適用し、`--steps N` は `down` でのみ有効です。無効な引数や競合する引数は、データベースを開く前にエラーになります。

`verify` は、定義の変更、ファイルの欠落、**または不明なチェックサム**がある場合に終了コード 2 で終了します。正常に完了した場合は 0 で終了し、その他の失敗では 0 以外の終了コードが使用され、原因と復旧ガイダンスが含まれます。JSON 出力は通常の Omnitron の `{ ok, data }` / `{ ok: false, error, diagnostic }` 規約に従います。

CLI から直接マイグレーションの書き込みを実行するには、スタンドアロンのライフサイクル権限が必要です。登録済みのコントローラーでデーモンのスキーマを変更する場合は、[バックエンドスキーマ計画](./cli.md#backend-replacement)を使用してください。パッケージのマイグレーションスクリプトを提供するスタンドアロンエコシステムでは、`omnitron infra migrate --dry-run` を実行すると解決されたパッケージが依存関係順に表示されます。

## 保証と制限 {#guarantees-and-limits}

| メカニズム | 動作 |
| --- | --- |
| 実行 | CLI および Titan 互換 API を含む単一のエンジンを Kysera が管理します |
| PostgreSQL ロック | 1 つの固定された接続がアドバイザリロックを保持してマイグレーションを実行します。1 接続のプールでも動作します |
| デフォルトの原子性 | 各マイグレーション本体、履歴行、およびチェックサムがまとめてコミットされます |
| バッチの原子性 | `transactionMode: 'batch'` は操作全体をまとめてコミットします。トランザクションとエラー時の停止が必要です |
| 検査 | `status`、`inspect`、およびドライランはテーブルの作成や履歴の取り込みを行いません |
| 整合性 | SQL 定義にはコンテンツダイジェストがあります。任意のコールバックには安定した `checksum` の指定が必須です |
| ロールバック | 定義の欠落や `down` ハンドラーの欠落がある場合、ロールバックが実行される前に計画全体が拒否されます |
| 再試行 | 曖昧な接続失敗の後に無条件で再試行することはしません。まず永続化された履歴を検査します |
| クリーンアップ | コマンドは自身が所有する接続を閉じ、操作の失敗とクリーンアップの失敗の双方を保持します |

新しいデーモン PostgreSQL およびローカル SQLite のマイグレーション実行では、同じエンジンを通じてチェックサムが記録されます。従来の手続き型デーモン定義には宣言済みの SHA-256 ソースダイジェストが含まれており、CI で不変のソースファイルと照合されます。トランスパイルやインストールパスによってこれらが変化することはありません。新しい SQL 定義では `defineSqlMigration` を使用して SQL から直接ダイジェストを導出します。

新規データベースでは、`omnitron --json migrate up --daemon` に続いて `omnitron --json migrate verify --daemon` をパスする必要があります。チェックサムのない古いジャーナル行は `unverified` のままとなり、検査や再度の `up` によって過去の整合性が捏造されたり、記録済みの実行時刻が書き換えられたりすることはありません。チェックサム宣言を追加しても、既存のマイグレーション本体と履歴は書き換えられません。これらの宣言を含むデーモンを更新するには、[チェック済みメタデータ移行](./backend-handoff.md#checksum-metadata-on-existing-migrations)をサポートする guardian が必要です。候補 CLI はライフサイクル状態を変更する前に古い guardian を報告します。これはスキーママイグレーションの適用や過去のハッシュの採用とは別の処理です。

PostgreSQL と SQLite はトランザクションによるスキーマ変更をサポートしています。MySQL の DDL は暗黙的にコミットされる可能性があるため、バッチモードでは MySQL が拒否されます。SQLite にはプロセス間のアドバイザリロックがないため、複数の書き込みが同時に発生すると busy エラーで失敗する可能性があります。デプロイを直列化し、その失敗を明示的に処理してください。ドライバープールを所有するプロセスは、拒否されたクエリの Promise だけでなく、プールの非同期エラーイベントも監視する必要があります。

バッチモードは呼び出し側が所有するトランザクションではなく、ルートのデータベースハンドルを受け取ります。プラグインの完了フックはバッチのコミット後に実行されます。`MigrationHookError.applied` は、オブザーバーが失敗したもののデータベース変更自体はコミットされたことを意味します。オブザーバーを修復するためにマイグレーション本体を再実行しないでください。

## 既存のアプリケーションを導入する {#adopt-an-existing-application}

デプロイ済みのジャーナル、バージョン名、チェックサムエンコーディング、およびロック ID を維持してください。2 つ目のジャーナルを作成したり、既存テーブルの有無から実行状態を推測したりしないでください。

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

テキストのロック ID には PostgreSQL の `hashtext` が使用されており、以前 `pg_advisory_xact_lock(hashtext(...))` を使用していたアプリケーションと互換性があります。ローリングデプロイ中は ID を変更しないでください。新規アプリケーションではインラインチェックサムと単調増加する `execution_order` を使用しますが、既存のジャーナルでは実際のレイアウトに合わせてオプトインする必要があります。アダプターは、存在しない順序付けカラムの指定を拒否します。PostgreSQL の履歴検索は接続の `search_path` に従い、明示的な `schema` を指定するとジャーナルがそのスキーマに固定されます。構成されたチェックサムサイドカーは書き込み時にのみ作成され、検査時には作成されません。カスタムの `MigrationHistory` メソッドにより、実行、トランザクション、ロックを再実装することなく既存のストレージ制約に対応できます。

チェックサムのない過去の履歴行は **unverified** であり、ソースが変更されていないことの証明にはなりません。適用済みのアーティファクトを確認したうえで、ランナーの明示的な `adoptChecksums()` または `baseline(names)` API を使用してください。どちらもマイグレーションロックを取得し、既存のダイジェストを上書きすることはありません。ベースラインはマイグレーション本体を実行せずに実行記録のみを登録するため、スキーマがすでに一致しているという根拠が必要です。

`createHardenedRunner` および `runMigrationCli` は、既存のデプロイ向けに以前の Titan ジャーナル、ロック、および関数ソースチェックサム形式を維持します。これらの初回使用時信頼（trust-on-first-use）およびロールバックドリフトの動作は互換性ポリシーとして残されていますが、新規アプリケーションでは `createMigrationRunner` を使用してください。レガシーエラーコンストラクターは `LegacyMigrationLockError` および `LegacyMigrationChecksumError` としてエクスポートされています。

## スタック所有のマイグレーション {#stack-owned-migrations}

データベースへの依存関係だけではスキーマ変更は許可されません。アプリケーションエイリアスによって 1 つのマイグレーション所有者を宣言してください。データベース名とパッケージディレクトリは異なっていてもかまいません：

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

単一のバインディングは配列ではなくオブジェクトにすることもできます。`MigrationBinding` 型は `@omnitron-dev/omnitron` からエクスポートされています。各モジュールは上記の既存の `defineMigrationConfig` をエクスポートします。履歴アダプター、チェックサムエンコーディング、およびロックはそれぞれ独立したまま維持され、配列は統合されたジャーナルではなく実行順序を指定します。

`config` はアプリケーションで宣言された `cwd` からの相対パスです。通常のパッケージビルドでは、コンパイル済みペイロード内に `releaseConfig` を出力する必要があります。選択されたローカルリリースおよびリモートデプロイでは、検証済みアーティファクト内のその正確なメンバーが使用されます。欠落しているメンバー、変更されたメンバー、またはディレクトリ外へ逸脱するメンバーは実行が拒否され、インポートされたエイリアスはその生成元パッケージを保持します。ソースチェックアウトや別のマイグレーターへのフォールバックはありません。

同じ正規化された計画が、ローカル起動、リモートデプロイ、および診断のすべてを駆動します。プロビジョニングの前に、ローカルスタックは所有権、パス、および解決された接続先を検証します。最初のマイグレーション接続の前に、すべての設定がインポートされ、分離された子プロセスで定義が解決されます。定義ファクトリは定義の読み込みのみを行う必要があり、接続の作成は `connect()` が担当します。その後、アプリケーション自身の SDK の `executeMigrationOperation` を使用して実行されます。SQL や接続コールバックは実行時に失敗する可能性があるため、事前検証（preflight）はマイグレーションの成功を保証するものではありません。

設定には、TLS やセッションオプションを含む完全に解決された `DATABASE_URL` が渡されます。データベースパスは宣言されたデータベースと一致している必要があります。クエリオプションによって URL のホスト、ポート、データベース、または認証情報を置き換えることはできません。同じ解決済み宛先に対して所有者が競合する場合、計画は拒否されます。マネージドボールトの解決は引き続きスタックの既存の環境契約の一部であり、シークレットがコマンド引数として渡されることはありません。

マイグレーションの準備処理では、マイグレーション所有者を選択する前に、スタック内のすべてのアプリケーションに対して `settings.appEnv` を検証します。マイグレーションを行わないアプリケーションも独自の環境オーバーライドを持つことができますが、不明なアプリケーション名が含まれている場合は計画が拒否されます。選択された各マイグレーターは、他のスタックメンバーの環境ではなく、マネージドシークレットを含む自身の解決済みアプリケーション環境のみを受け取ります。

要求されたすべてのプログラムは、いずれかが実行される前に準備されます。マイグレーションが失敗すると候補アプリケーションの有効化がブロックされ、中断されたマイグレーションが自動的に再試行されることはありません。以前にコミットされたレジストリはコミットされたまま残ります。レジストリやデータベースをまたぐグローバルトランザクションは存在しません。再開方法を決定する前に、互換性のあるスキーマ変更、バックアップ、および `status`/`verify` を活用してください。

リモートスタック上の明示的なマイグレーション所有者は、曖昧さのない単一のノードに配置され、コンシューマーより前に処理される必要があります。複数の所有者が異なるノードに分散している場合、プロビジョニング前に拒否されます。現在のデプロイパスにはグローバルなマイグレーションバリアが存在しないためです。レプリケートされたアプリケーションが、暗黙のうちに任意のマイグレーション所有者へ縮小されることはありません。

### 既存のスクリプト {#existing-scripts}

`migrate: true` は、データベース名をアプリケーションエイリアスとして、従来の `src/database/migrate.ts` → `dist/database/migrate.js` プログラムを維持します。この互換記法では、`cwd` が省略されているかルートである場合は `apps/<database>` が保持され、別の `cwd` が宣言されている場合はそちらが優先されます。スクリプトは `DATABASE_URL` と、元の生成元アプリケーションのプレフィックス付き接続フィールドを受け取ります。このレガシー契約では URL クエリオプションを保持できないため、TLS やルーティング設定を欠落させる代わりに拒否されます。実行を一切制御しない `migrationDir` は、明示的なバインディングを宣言するよう案内したうえで拒否されます。

オプトインが省略されているか `false` の場合は、マイグレーションを行わないことを意味します。リモートノードはもはや `DATABASE_URL` や従来型スクリプトの存在から実行権限を推測しません。レガシーの真偽値バインディングは各ノードのローカルデータベースを記述するものであり、共有データベースには明示的な所有者を使用してください。所有権を持たないノード割り当てでは、コントローラーのサービスがプロビジョニングやマイグレーションされることはありません。

### プレビューと診断 {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

スタンドアロンコマンドは、同じ宣言済みターゲットと順序付き設定を使用します。アプリケーションおよびスタックの明示的な環境、または呼び出し元の環境を読み取ります。接続のデフォルト値を勝手に生成したり、マネージドボールトを取得したりすることはありません。登録済みまたはリモートのスタックでは、選出されたコントローラーが必要です。データベースマイグレーションポリシーが存在しない場合、明示的に呼び出された従来の `infra migrate` パスは引き続きワークスペースパッケージの `migrate` スクリプトを依存関係順に実行します。明示的な `false` ポリシーがこれらのスクリプトにフォールバックすることはありません。

Omnitron 0.4.12 および 0.4.13 では、宣言されたスタックを選択しても、所有者の解決済みアプリケーション環境はこのスタンドアロンコマンドでは利用できません。データベース URL がそのマネージド環境にしか存在しない場合、マイグレーション SQL が実行される前に計画が拒否されます。宣言されたマイグレーション所有者と、CLI がその接続を解決できるかどうかは別のチェックとなります。

Console および CLI のスタック診断では、設定を実行したりデータベース接続を開いたりすることなく、所有者とプログラムの可用性を表示します。データベースアクセス、スキーマ互換性、およびマイグレーション完了はそれぞれ別の根拠として扱われます。ランタイムワーカーは、起動時に DDL を適用するのではなく、読み取り専用のランナー API を通じて必要なスキーマを検査する必要があります。

## 最初の書き込み前に復帰先リリースを確認する {#post-write-recovery}

新しいリリースで列が追加され、そこへの書き込みが始まった場合、それまで稼働していたアプリケーションは保存された行を解釈できなくなる可能性があります。リハーサルを予定する前に、発行済みの 3 つのリリースを確認してください。

| 役割 | 確認事項 |
| --- | --- |
| `incumbent` | 現在トラフィックを処理しているリリースはどれですか？ |
| `candidate` | 提案されたリリースではどのマイグレーションファイルが追加されますか？ |
| `recovery` | 書き込み開始後にその履歴を保持できる復帰先リリースはどれですか？ |

サーバーサイドのエントリーポイント `@omnitron-dev/omnitron/recovery-review` は、ローカルの Git ソース、マニフェスト、およびアーカイブを読み取ります。このヘルパーは、QA で確認すべきマイグレーションパスを返します。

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

`registeredRoot` には物理的な絶対パスとしての設定ディレクトリを、`apps` には静的ペイロードを含むアーティファクトエイリアスの完全な一覧を指定してください。各ロールにはそれぞれ `release`、`manifestSha256`、`storeRoot`、および `sourceRoot` が必要です。発行済みのマニフェストバイト列と、登録済みプロジェクトと同じ設定プレフィックスを持つクリーンなソースチェックアウトを使用してください。

不一致が検出された場合は、未記録のファイル、ソースの欠落、またはチェックサムの変更を特定できます。元のインベントリを保持したまま、該当するロールを調査してください。`reviewHistoricalMigrationScope` は、サポート対象のパッカーにおける過去の作成元境界を説明できますが、デプロイ権限を付与するものではありません。

ソースレビューが成功しても、データの互換性に関する確認事項は残ります。隔離された QA 環境で復旧適格性確認 Pipeline を実行し、新しい書き込みを実際に試したうえで、それらの行に対して復帰先リリースを検証してください。成功した実行 ID とプローブコミットは保管しておいてください。詳細は[リリース証跡の要件](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline)を参照してください。

## プログラムからの利用と責務の境界 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` は CLI の再利用可能な操作レイヤーであり、接続のクリーンアップを担当して整合性情報を返します。ダイレクトランナーは `up`、`upTo`、`down`、`reset`、`inspect`、`baseline`、および `adoptChecksums` を公開しています。`createMigrationRunnerWithPlugins` は実行エンジンを変更せずにライフサイクルフックを追加します。ランナーの現在の接続でパラメータ化 SQL を実行するには、`migrationSqlClient(db)` を使用してください。`loadMigrationFiles(directory)` は互換 CLI と Node ファイルローダーを共有し、明示的にエクスポートされたチェックサムを保持します。`migrationLockKey(databaseName)` は、起動フック向けにその CLI の従来のロック識別子を再現します。すべてのエントリーポイントで同じ識別子を維持してください。

Kysera は引き続き独立してインストール可能であり、永続化メカニズムを担当します。Titan は DI、接続ライフサイクル、およびアンビエントトランザクションコンテキストを追加します。Omnitron は運用のデフォルト設定、コマンド、および診断機能を追加します。アプリケーションはスキーマ変更とドメイン固有のデータ変換を担当します。Console は RPC の結果を利用するのみであり、マイグレーションエンジンを持たず、データベース認証情報を保持することもありません。

復旧および通知配信については、[運用診断](diagnostics.md)を参照してください。
