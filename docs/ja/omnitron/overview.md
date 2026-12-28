---
sidebar_position: 1
id: "ja/omnitron/overview"
slug: "/ja/docs/omnitron/overview"
title: "運用概要"
description: "スーパーバイザーを使用して、管理下のインフラストラクチャ上でプロジェクトの実行、ノードの管理、作業の自動化、およびアプリケーションの復旧を行います。"
locale: "ja"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# Omnitronによる運用 {#operating-with-omnitron}

Omnitronのスーパーバイザーは、管理下のマシン上でプロジェクト、プロセス、リリース、およびインフラストラクチャを管理します。CLI、Console、エージェント統合はすべて同じコントロールプレーンを使用します。なお、TitanアプリケーションはNode.js上で直接実行することも可能です。[ランタイムとスーパーバイザーの責務](../foundations/titan-vs-omnitron.md)

レジデントモード（resident mode）では、backend、owner、guardianがそれぞれ異なる役割を担います。[図解アーキテクチャ](./architecture.md)では、コマンドがこれらをどのように通過するかを追い、Consoleの実行フィールドを解説し、ノードがどのようにプライベートフリートを構成するかを示しています。データの境界については、[所有権ガイド](../foundations/privacy.md)で説明しています。

[レジストリはパブリック読み取りを許可しています](../getting-started/package-registry.md#access)。グローバルインストールを行う場合は、レジストリを明示的に指定してください。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

すでに稼働中のコントローラーがある場合は、[読み取り専用のステータス確認](./cli.md#check-a-running-node)から始めてください。新規インストールの場合は、`omnitron up`を実行する前に設定を確認してください。デーモンを起動すると、設定済みのスタックも同時に起動される場合があります。

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

[Webコンソール](./console.md)が稼働している場合は、`omnitron webapp open`で開けます。新しいログエントリをリアルタイムで監視するには、logsコマンドに`--follow`を追加してください。

## 主な機能・構成要素 {#what-you-get}

| レイヤー | 責務 |
| ----- | -------------- |
| **CLI** | アプリケーション、スタック、デプロイ、インフラストラクチャ、診断、およびバックエンド更新を扱う単一の`omnitron`エントリーポイントです。 |
| **Daemon** | 永続的なローカル状態を備えた型付きNetronコントロールプレーンです。Coupledモードではアプリケーションを直接所有し、residentモードでは独立したownerで管理します。 |
| **Orchestrator** | アプリ単位の起動パイプライン（TSコンパイル / モジュール読み込み / プロセスフォーク / DI接続 / ライフサイクル開始 / 開発時のファイル監視）です。 |
| **Process tree** | 宣言した`IProcessEntry`ごとに1つのOSプロセスを生成します。プロセスあたり1つ以上のインスタンスを持ち、指数バックオフ付きで自動再起動します。 |
| **Services** | 認証、デプロイ、フリートインベントリ、シークレット、インフラストラクチャ、診断のためのロール保護されたデーモンRPCです。利用可能性はデーモンロールに依存します。 |
| **Agent Studio** | アダプターをプロジェクトルームに接続し、作業を割り当てて共有ノートを保持します。[チームでの作業](./studio.md#team-room) |
| **Flows** | イベントのプレビュー、グラフリビジョンのレビュー、配信状況の検査を行います。[ディスク容量モニターの構築](./flows.md#disk-space) |
| **Webapp** | React + Viteによるシングルページコンソールです。同じRPCサーフェスを使用し、`apps/omnitron/webapp/`に配置されています。 |
| **Infrastructure** | Docker（開発環境）またはベアメタルフック（本番環境）を介して、Postgres / Redis / S3互換 / カスタムコンテナをプロビジョニングします。 |
| **MCP** | 組み込みのModel Context Protocolサーフェスにより、エージェント（IDEアシスタント、CIボット）が状態を読み取り、操作をトリガーできます。 |

## Omnitronを活用する場面 {#when-you-reach-for-omnitron}

- **プロジェクトを実行する。** リポジトリを登録し、アプリケーションを選択して、環境ごとにスタックを宣言します。[プロジェクトとスタック](./projects.md)
- **ノードまたはフリートを管理する。** backendとownerを通じたライフサイクルコマンドの実行を追い、実際にそれを実行したホストを検査します。[ノードアーキテクチャ](./architecture.md)
- **作業を委任または自動化する。** [Studio](./studio.md#team-room)でプロジェクトチームに範囲を限定したタスクを割り当てるか、ホストイベントを明示的にレビュー済みの[フロー](./flows.md)に接続します。
- **障害を調査する。** [Consoleでヘルス警告を追跡](./console.md#read-a-warning)し、アプリケーションと最新の観測結果を比較します。[運用診断](./diagnostics.md)

## メンタルモデル {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

この図は**レジデントモード（resident mode）**を示しています。guardianがbackendを置き換える間、ownerがアプリケーションを保持します。デフォルトのcoupledモードでは、backendがアプリケーションのライフサイクルも所有します。coupledモードからresidentモードへ移行するには初回のアプリケーション再起動が必要ですが、その後の互換性のあるbackendハンドオフでは、それらのプロセスを維持できます。詳細は[backendの置き換え](./backend-handoff.md)を参照してください。

通常のCLI呼び出しは短命なRPCクライアントです。followコマンドやwatchコマンドは、オペレーターが必要とする間、接続またはポーリングループを維持します。

## ファイルシステムレイアウト {#filesystem-layout}

デフォルトでは、Omnitronはコントロールプレーンのファイルを`~/.omnitron/`に保存します。
別のインスタンスディレクトリを選択する場合は`OMNITRON_HOME`を使用します。主な構成は以下のとおりです。

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — プライベート管理ソケット
- `daemon.pid` — backendプロセスの識別子
- `data/`
  - `daemon-state.db` — レジストリ、暗号化シークレットボールト（`state_kv`）、実行インテント、および永続化された状態
  - `application-logs.sqlite` — アプリケーションログの配信ジャーナル
  - `backend-logs.sqlite` — backendログの配信ジャーナル
- `runtime/`
  - `releases/` — 検証済みでインストール済みのbackendランタイム
- `execution/` — resident ownerおよびguardianの制御ファイル
- `secrets.enc` — レガシーの一回限りシークレットインポートファイル（初回読み込み時に`daemon-state.db`へ移行され、リンク解除されます）
- `logs/`
  - `omnitron.log` — backendログ
  - `omnitron.error.log` — backendエラーログ
- `projects/` — アプリケーションログアーカイブを含むプロジェクトおよびスタックの状態
- `backups/` — データベースダンプおよび取得されたリソースアーカイブ
:::

現在の状態ストアはSQLiteであり、`state.json`は古いインストール環境からのインポート元としてのみ使用されます。バックアップには選択した`OMNITRON_HOME`配下の`backups/`が使用され、個別のバックアップディレクトリ設定はありません。プロジェクトのビルド成果物、コンテナボリューム、ネイティブサービス定義にはそれぞれ独自の保存場所があります。クエリストレージ、配信ジャーナル、ログアーカイブの違いについては、[オブザーバビリティガイド](./observability.md#putting-it-together--what-the-daemon-stores)で詳しく説明しています。

## デフォルトエンドポイント {#default-endpoints}

| プレーン | エンドポイント | 用途 |
| ----- | -------- | ------- |
| Management | `unix://~/.omnitron/daemon.sock`（パーミッション`0o600`、所有者のみ） | CLI ↔ daemon — `OmnitronDaemon`サービスおよびその他の組み込みサービス |
| TCP | デフォルトは`tcp://127.0.0.1:9700` | 認証済みデーモンRPC（リモートアクセスの場合はバインドアドレスを設定してください） |
| Console | デフォルトは`http://localhost:9800` | ブラウザーインターフェース（公開およびbackendエンドポイントは設定されたゲートウェイに従います） |

Unixソケットは**信頼境界（trust boundary）**であり、所有者のみのファイルパーミッションによってローカルCLI呼び出しは暗黙的に認証されます。TCPおよびHTTPではJWTが必要です。

## 最小限の`omnitron.config.ts` {#a-minimal-omnitronconfigts}

リポジトリルートに配置する単一の設定ファイルです。

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

各アプリの`bootstrap.ts`は、**プロセス**（`IProcessEntry`ごとに1つのOSプロセス）を宣言する`defineSystem(...)`をエクスポートします。

## アプリの起動仕組み {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'running', pid: 1234, ... }
```

`defineSystem(...)`で宣言された各`IProcessEntry`は、厳密に1つのフォーク（`instances > 1`の場合はプール）になります。子プロセスはそのモジュールのファイル**のみ**をインポートし、ブートストラップ全体を再読み込みすることはないため、依存関係はプロセス単位で分離されたまま保たれます。

## マルチプロジェクト / マルチスタック {#multi-project--multi-stack}

1つの**プロジェクト**は1つ以上の**スタック**を所有します。各スタックは、特定の環境向けのアプリケーション設定、インフラストラクチャ、および配置先を選択します。

| プロジェクト | スタック | アプリケーション |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

スタック対応コマンド（`omnitron stack status <project> <stack>`）は、その指定したスタックに対して動作します。各環境は同じノードを共有することも、異なるノードをターゲットにすることもでき、いずれも同じプロジェクトの設定として管理されます。配置やライフサイクルコマンドについては、[プロジェクトとスタック](./projects.md)を参照してください。

## 組み込みのオブザーバビリティ {#built-in-observability}

スーパーバイザーはプロセスの状態と出力を収集します。追加のシグナルは、アプリケーションの計装（instrumentation）と設定されたコレクターに依存します。

| シグナル | 保存先・提供方法 |
| ------ | ----- |
| アプリケーション出力と構造化ログ | 永続的な収集とアプリ単位のローテーションファイル。詳細は[ログ](./observability.md#logs)を参照 |
| プロセス単位のメトリクス | デーモンによって集約され、RPCおよびPrometheusテキスト形式で公開 |
| ヘルスプローブ | アプリケーションが提供するチェックおよび宣言されたReadinessプローブ |
| クラッシュ追跡 | 再起動回数、直近のエラー、バックオフ状態 |
| 分散トレース | 設定されたアプリケーショントレースおよびコレクター |

CLIとWebappの両方がデーモンを通じてこれらを読み取るため、別途メトリクスエージェントをデプロイする必要はありません。

## Webapp（Omnitron Console） {#webapp-omnitron-console}

コンソールは`apps/omnitron/webapp/`に配置されたReact + Vite + MUI製のSPAであり、`@omnitron-dev/netron-react`統合とブラウザー向けクライアントを介してデーモンと通信します。以下の機能を提供します。

- アプリ単位のステータスカードを備えたプロジェクト + スタックビュー
- フィルタリング機能付きのライブログストリーム
- メトリクスチャート（CPU / RSS / イベントループ遅延 / RPCレイテンシ）
- ヘルスプローブおよび再起動履歴
- インフラストラクチャインベントリ（Dockerコンテナ）
- シークレットエディター（デーモンの暗号化ストアに対して操作）
- リモートデーモンを横断するフリートビュー

公開パッケージにはConsoleのアセットが含まれています。`omnitron webapp start`は配信ゲートウェイを調整（reconcile）し、`omnitron webapp open`は設定されたアドレスを開きます。`omnitron webapp build`はソースチェックアウト向けです。開発時には、`apps/omnitron/webapp/`で`pnpm dev`を実行することでHMR対応のVite開発サーバーを起動できます。

→ Webappの完全なリファレンス：[コンソール](./console.md)。

## 互換性 {#compatibility}

| コンポーネント | 要件 |
| --------- | ----------- |
| Node.js | [互換性リファレンス](../reference/compatibility.md)に記載されたサポート対象ランタイムを使用してください。ネイティブ依存関係は対象のNodeおよびOS向けに検証されています。 |
| OS | macOS、Linux。WindowsはCLIおよび非スーパーバイザーコマンドで動作します。デーモンはUnixソケットを前提としています。 |
| Docker | `infra`コマンド（Postgres / Redisなどのプロビジョニング）に必要です。 |
| Bun / Deno | アプリは個別にBun/Deno上で実行できますが、デーモンはNodeを前提としています。 |

## 次のステップ {#where-to-go-next}

- **アーキテクチャの詳細:** [アーキテクチャ](./architecture.md) —
  すべてのコンポーネント、プレーン、およびデータフローを解説します。
- **CLIリファレンス:** [CLI](./cli.md) — すべてのコマンドとフラグを網羅しています。
- **Daemonの内部構造:** [Daemon](./daemon.md) — PID、ステートストア、スケジューラー、ライフサイクルについて説明します。
- **Orchestrator:** [Orchestrator](./orchestrator.md) —
  ブートストラップ、ファイルウォッチャー、依存関係リゾルバーを解説します。
- **RPCサービス:** [サービスリファレンス](./services-reference.md) —
  すべての組み込みサービスとそのメソッドの一覧です。
- **Console UI:** [コンソール](./console.md)
