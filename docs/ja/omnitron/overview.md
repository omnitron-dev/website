---
sidebar_position: 1
id: "ja/omnitron/overview"
slug: "/ja/docs/omnitron/overview"
title: "運用概要"
description: "管理下のインフラ上でスーパーバイザーを使用して、プロジェクトの実行、ノードの管理、作業の自動化、およびアプリケーションの復旧を行います。"
locale: "ja"
canonicalId: "omnitron/overview"
canonicalSha256: "23fc54915ed00f6c"
---

# Omnitronでの運用 {#operating-with-omnitron}

Omnitronのスーパーバイザーは、管理下のマシン上でプロジェクト、プロセス、リリース、およびインフラを管理します。CLI、Console、およびエージェント統合は同じコントロールプレーンを使用します。Titanアプリケーションは、Node.js上で直接実行することもできます。[ランタイムとスーパーバイザーの責務](../foundations/titan-vs-omnitron.md)

常駐モードでは、バックエンド、オーナー、およびガーディアンがそれぞれ異なる役割を担います。[図解アーキテクチャ](./architecture.md)では、これらを通過するコマンドの流れを追い、Consoleの実行フィールドを説明し、ノードがどのようにプライベートフリートを形成するかを示しています。データの境界については、[所有権ガイド](../foundations/privacy.md)を参照してください。

[レジストリはパブリックな読み取りを許可しています](../getting-started/package-registry.md#access)。グローバルインストールを行う場合は、レジストリを明示的に指定してください。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

すでに稼働中のコントローラーがある場合は、[読み取り専用のステータス確認](./cli.md#check-a-running-node)から始めてください。新規インストールの場合は、`omnitron up`を実行する前に設定を確認してください。デーモンを起動すると、設定済みのスタックも起動される場合があります。

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

[Webコンソール](./console.md)が稼働している場合は、`omnitron webapp open`を使用して開きます。新しいログエントリを監視するには、logsコマンドに`--follow`を追加します。

## 提供される機能 {#what-you-get}

| レイヤー | 責務 |
| ----- | -------------- |
| **CLI** | アプリケーション、スタック、デプロイメント、インフラ、診断、およびバックエンドの更新を扱う単一の`omnitron`エントリポイント。 |
| **Daemon** | 永続的なローカル状態を備えた型付きNetronコントロールプレーン。結合モードではアプリケーションを直接所有し、常駐モードでは独立したオーナー内に保持します。 |
| **Orchestrator** | アプリごとの起動パイプライン：TSのコンパイル / モジュールの読み込み / プロセスのフォーク / DIの配線 / ライフサイクルの開始 / 開発時のファイル監視 |
| **Process tree** | 宣言した`IProcessEntry`ごとに1つのOSプロセス、プロセスあたり1つ以上のインスタンス、指数バックオフによる自動再起動 |
| **Services** | 認証、デプロイメント、フリートインベントリ、シークレット、インフラ、および診断のためのロール保護されたデーモンRPC。利用可否はデーモンのロールに依存します。 |
| **Agent Studio** | アダプターをプロジェクトルームに接続し、作業を割り当て、共有ノートを保持します。[チームでの作業](./studio.md#team-room) |
| **Flows** | イベントのプレビュー、グラフリビジョンのレビュー、および配信の確認を行います。[ディスク容量モニターの構築](./flows.md#disk-space) |
| **Webapp** | React + Vite製のシングルページコンソール（同じRPCサーフェスを使用）。`apps/omnitron/webapp/`に配置されています |
| **Infrastructure** | Docker（開発環境）またはベアメタルフック（本番環境）を介して、Postgres / Redis / S3互換 / カスタムコンテナをプロビジョニングします |
| **MCP** | 組み込みのModel Context Protocolサーフェス — エージェント（IDEアシスタント、CIボット）が状態を読み取り、操作をトリガーできるようにします |

## Omnitronを活用する場面 {#when-you-reach-for-omnitron}

- **プロジェクトを実行する。** リポジトリを登録し、アプリケーションを選択して、環境ごとにスタックを宣言します。[プロジェクトとスタック](./projects.md)
- **ノードまたはフリートを管理する。** バックエンドとオーナーを通じたライフサイクルコマンドの流れを追い、実際にそれを実行したホストを調査します。[ノードアーキテクチャ](./architecture.md)
- **作業を委任または自動化する。** [Studio](./studio.md#team-room)でプロジェクトチームに境界の明確なタスクを割り当てるか、ホストイベントを明示的にレビューされた[フロー](./flows.md)に接続します。
- **障害を調査する。** [Consoleでヘルス警告を追跡し](./console.md#read-a-warning)、アプリケーションを最新の観測結果と比較します。[運用診断](./diagnostics.md)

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

この図は**常駐モード**を示しています。ガーディアンがバックエンドを置き換える間、オーナーがアプリケーションを保持します。デフォルトの結合モードでは、バックエンドがアプリケーションのライフサイクルも所有します。結合モードから常駐モードへの移行には最初のアプリケーション再起動が必要ですが、それ以降の互換性のあるバックエンドのハンドオフではそれらのプロセスを保持できます。[バックエンドの置き換え](./backend-handoff.md)を参照してください。

通常のCLI呼び出しは短命なRPCクライアントです。followコマンドやwatchコマンドは、オペレーターが必要とする間、接続またはポーリングループを維持します。

## ファイルシステム構成 {#filesystem-layout}

デフォルトでは、Omnitronはコントロールプレーンファイルを`~/.omnitron/`に保存します。`OMNITRON_HOME`で別のインスタンスディレクトリを選択できます。主な構成は以下のとおりです：

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — プライベート管理ソケット
- `daemon.pid` — バックエンドプロセスの識別情報
- `data/`
  - `daemon-state.db` — レジストリ、実行意図、および永続化された状態
  - `application-logs.sqlite` — アプリケーションログ配信ジャーナル
  - `backend-logs.sqlite` — バックエンドログ配信ジャーナル
- `runtime/`
  - `releases/` — 検証済み・インストール済みのバックエンドランタイム
- `execution/` — 常駐オーナーおよびガーディアン制御ファイル
- `secrets.enc` — 暗号化されたファイルプロバイダーシークレット
- `logs/`
  - `omnitron.log` — バックエンドログ
  - `omnitron.error.log` — バックエンドエラー
- `projects/` — アプリケーションログアーカイブを含むプロジェクトおよびスタックの状態
- `backups/` — データベースダンプおよびキャプチャされたリソースアーカイブ
:::

現在の状態ストアはSQLiteです。`state.json`は古いインストール向けのインポートソースにすぎません。バックアップには選択した`OMNITRON_HOME`配下の`backups/`が使用され、個別のバックアップディレクトリ設定はありません。プロジェクトのビルド、コンテナボリューム、およびネイティブサービス定義にはそれぞれ独自の場所があります。クエリストレージと配信ジャーナルおよびログアーカイブの違いについては、[オブザーバビリティガイド](./observability.md#putting-it-together--what-the-daemon-stores)を参照してください。

## デフォルトのエンドポイント {#default-endpoints}

| プレーン | エンドポイント | 目的 |
| ----- | -------- | ------- |
| 管理 | `unix://~/.omnitron/daemon.sock`（モード`0o600`、オーナー専用） | CLI ↔ デーモン — `OmnitronDaemon`サービスおよびその他の組み込みサービス |
| TCP | デフォルトで`tcp://127.0.0.1:9700` | 認証済みデーモンRPC。リモートアクセス用にバインドアドレスを設定します |
| Console | デフォルトで`http://localhost:9800` | ブラウザインターフェース。公開およびバックエンドのエンドポイントは設定されたゲートウェイに従います |

Unixソケットが**信頼境界**です。オーナー専用のファイルパーミッションにより、ローカルのCLI呼び出しは暗黙的に認証されます。TCPおよびHTTPにはJWTが必要です。

## 最小構成の`omnitron.config.ts` {#a-minimal-omnitronconfigts}

リポジトリルートにある単一の設定ファイル：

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

## アプリの起動方法 {#how-an-app-launches}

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

`defineSystem(...)`で宣言された各`IProcessEntry`は、正確に1つのフォーク（`instances > 1`の場合はプール）になります。子プロセスはそのモジュールのファイル**のみ**をインポートし、ブートストラップ全体の再読み込みは行わないため、依存関係はプロセスごとに分離されたままになります。

## マルチプロジェクト / マルチスタック {#multi-project--multi-stack}

**プロジェクト**は1つ以上の**スタック**を所有します。各スタックは、ある環境向けのアプリケーション設定、インフラ、および配置を選択します：

| プロジェクト | スタック | アプリケーション |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

スタック対応コマンド（`omnitron stack status <project> <stack>`）はそのスタックに対して動作します。環境同士で同じノードを共有することも、異なるノードをターゲットにすることもでき、いずれも同じプロジェクトの設定として管理されます。配置およびライフサイクルコマンドについては、[プロジェクトとスタック](./projects.md)を参照してください。

## 組み込みのオブザーバビリティ {#built-in-observability}

スーパーバイザーはプロセスの状態と出力をキャプチャします。追加のシグナルは、アプリケーションの計装および設定されたコレクターに依存します：

| シグナル | 場所 |
| ------ | ----- |
| アプリケーション出力と構造化ログ | 永続的なキャプチャおよびローテーションされたアプリケーションごとのファイル。[ログ](./observability.md#logs)を参照 |
| プロセスごとのメトリクス | デーモンによって集約され、RPCおよびPrometheusテキスト形式で公開 |
| ヘルスプローブ | アプリケーション提供のチェックおよび宣言されたReadinessプローブ |
| クラッシュ追跡 | 再起動回数、直近のエラー、バックオフ状態 |
| 分散トレース | 設定されたアプリケーショントレーシングおよびコレクター |

CLIとWebappの双方がデーモン経由でこれらを読み取るため、個別のメトリクスエージェントをデプロイする必要はありません。

## Webapp（Omnitron Console） {#webapp-omnitron-console}

コンソールは`apps/omnitron/webapp/`に配置されたReact + Vite + MUI製のSPAであり、`@omnitron-dev/netron-react`統合およびブラウザークライアントを介してデーモンと通信します。以下の機能を提供します：

- アプリごとのステータスカードを備えたプロジェクト＋スタックビュー
- フィルタリング機能付きライブログストリーム
- メトリクスチャート（CPU / RSS / イベントループ遅延 / RPCレイテンシ）
- ヘルスプローブと再起動履歴
- インフラインベントリ（Dockerコンテナ）
- シークレットエディター（デーモンの暗号化ストアに対して操作）
- リモートデーモン全体のフリートビュー

公開パッケージにはConsoleアセットが含まれています。`omnitron webapp start`は配信ゲートウェイを調整し、`omnitron webapp open`は設定されたアドレスを開きます。`omnitron webapp build`はソースチェックアウト向けです。開発時は、`apps/omnitron/webapp/`で`pnpm dev`を実行するとHMR対応のVite開発サーバーが起動します。

→ Webappの完全なリファレンス：[console](./console.md)

## 互換性 {#compatibility}

| コンポーネント | 要件 |
| --------- | ----------- |
| Node.js | [互換性リファレンス](../reference/compatibility.md)に記載されているサポート対象のランタイムを使用してください。ネイティブ依存関係は対象のNodeおよびOS向けに認定されています |
| OS | macOS、Linux。WindowsはCLIおよび非スーパーバイザーコマンドで動作します。デーモンはUnixソケットを前提としています |
| Docker | `infra`コマンド（Postgres / Redisなどのプロビジョニング）に必要 |
| Bun / Deno | アプリは個別にBun/Deno上で実行できますが、デーモンはNodeを想定しています |

## 次のステップ {#where-to-go-next}

- **アーキテクチャの深掘り：** [Architecture](./architecture.md) — すべてのコンポーネント、すべてのプレーン、すべてのデータフロー。
- **CLIリファレンス：** [CLI](./cli.md) — すべてのコマンド、すべてのフラグ。
- **デーモン内部構造：** [Daemon](./daemon.md) — PID、状態ストア、スケジューラ、ライフサイクル。
- **オーケストレーター：** [Orchestrator](./orchestrator.md) — ブートストラップ、ファイルウォッチャー、依存関係リゾルバー。
- **RPCサービス：** [Services reference](./services-reference.md) — すべての組み込みサービスとそのメソッド。
- **Console UI：** [Console](./console.md)
