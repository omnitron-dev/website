---
sidebar_position: 1
id: "ja/omnitron/overview"
slug: "/ja/docs/omnitron/overview"
title: "運用の概要"
description: "スーパーバイザーを使用して、管理下のインフラストラクチャ上でプロジェクトの実行、ノードの管理、作業の自動化、アプリケーションの復旧を行います。"
locale: "ja"
canonicalId: "omnitron/overview"
canonicalSha256: "d2b15ba8ecd0988a"
---

# Omnitron での運用 {#operating-with-omnitron}

Omnitron のスーパーバイザーは、ユーザーが管理するマシン上のプロジェクト、プロセス、リリース、およびインフラストラクチャを管理します。CLI、Console、およびエージェント連携はすべて同じコントロールプレーンを使用します。また、Titan アプリケーションは Node.js 上で直接実行することもできます。[ランタイムとスーパーバイザーの責務](../foundations/titan-vs-omnitron.md)

常駐（resident）モードでは、バックエンド、オーナー、ガーディアンがそれぞれ異なる役割を担います。[図解アーキテクチャ](./architecture.md)では、それらを経由するコマンドの流れを追い、Console の実行フィールドについて解説し、ノードがどのようにプライベートフリートを形成するかを示しています。データの境界については、[所有権ガイド](../foundations/privacy.md)を参照してください。

[レジストリはパブリック読み取りを許可しています](../getting-started/package-registry.md#access)。グローバルインストールを行う場合は、レジストリを明示的に指定してください。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

すでに稼働中のコントローラーがある場合は、[読み取り専用のステータス確認](./cli.md#check-a-running-node)から始めてください。新規インストールの場合は、`omnitron up` を実行する前に設定を確認してください。デーモンを起動すると、設定済みのスタックも起動される場合があります。

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

[Web コンソール](./console.md)が起動している場合は、`omnitron webapp open` で開くことができます。新しいログエントリをリアルタイムで監視するには、logs コマンドに `--follow` を追加してください。

## 主な機能・構成要素 {#what-you-get}

| レイヤー | 責務 |
| -------- | ---- |
| **CLI** | アプリケーション、スタック、デプロイ、インフラストラクチャ、診断、およびバックエンド更新のための単一の `omnitron` エントリーポイントです。 |
| **Daemon** | 永続的なローカル状態を持つ型付き Netron コントロールプレーンです。結合（coupled）モードではアプリケーションを直接所有し、常駐（resident）モードでは独立したオーナー内に保持します。 |
| **Orchestrator** | アプリごとの起動パイプライン：TS コンパイル / モジュール読み込み / プロセスフォーク / DI の接続 / ライフサイクル開始 / 開発時のファイル監視 |
| **Process tree** | 宣言した `IProcessEntry` ごとに 1 つの OS プロセス、プロセスあたり 1 つ以上のインスタンス、指数バックオフによる自動再起動を行います。 |
| **Services** | 認証、デプロイ、フリートインベントリ、シークレット、インフラストラクチャ、および診断のためのロール保護されたデーモン RPC です。利用可否はデーモンのロールに依存します。 |
| **Agent Studio** | アダプターをプロジェクトルームに接続し、作業を割り当て、共有ノートを保持します。[チームで作業する](./studio.md#team-room) |
| **Flows** | イベントのプレビュー、グラフリビジョンのレビュー、および配信の検査を行います。[ディスク容量モニターを構築する](./flows.md#disk-space) |
| **Webapp** | React + Vite によるシングルページコンソールです。同じ RPC サーフェスを使用し、`apps/omnitron/webapp/` に配置されています。 |
| **Infrastructure** | Docker（開発環境）またはベアメタルフック（本番環境）を介して、Postgres / Redis / S3 互換 / カスタムコンテナをプロビジョニングします。 |
| **MCP** | 組み込みの Model Context Protocol サーフェスです。エージェント（IDE アシスタント、CI ボット）が状態を読み取り、操作をトリガーできるようにします。 |

## Omnitron が役立つ場面 {#when-you-reach-for-omnitron}

- **プロジェクトを実行する。** リポジトリを登録し、そのアプリケーションを選択して、環境ごとにスタックを宣言します。[プロジェクトとスタック](./projects.md)
- **ノードまたはフリートを管理する。** バックエンドとオーナーを経由するライフサイクルコマンドを追い、実際にそれを実行したホストを検査します。[ノードアーキテクチャ](./architecture.md)
- **作業を委任または自動化する。** [Studio](./studio.md#team-room) でプロジェクトチームに境界付きのタスクを割り当てるか、ホストイベントを明示的にレビュー済みの[フロー](./flows.md)に接続します。
- **障害を調査する。** [Console でヘルス警告をトレース](./console.md#read-a-warning)し、アプリケーションを最新の観測結果と比較します。[運用診断](./diagnostics.md)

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

この図は**常駐（resident）モード**を示しています。ガーディアンがバックエンドを置き換える間も、オーナーがアプリケーションを保持します。デフォルトの結合（coupled）モードでは、バックエンドもアプリケーションのライフサイクルを所有します。結合モードから常駐モードへの移行には初回のみアプリケーションの再起動が必要ですが、その後の互換性のあるバックエンドハンドオフではそれらのプロセスを維持できます。[バックエンドの置き換え](./backend-handoff.md)を参照してください。

通常の CLI 呼び出しは短命な RPC クライアントです。follow および watch コマンドは、オペレーターが必要とする間、接続またはポーリングループを維持します。

## ファイルシステムレイアウト {#filesystem-layout}

デフォルトでは、Omnitron はコントロールプレーンのファイルを `~/.omnitron/` に保存します。`OMNITRON_HOME` を設定すると別のインスタンスディレクトリを選択できます。主なレイアウトは次のとおりです：

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — プライベート管理ソケット
- `daemon.pid` — バックエンドプロセス ID
- `data/`
  - `daemon-state.db` — レジストリ、暗号化されたシークレットボールト（`state_kv`）、実行インテント、および永続化された状態
  - `application-logs.sqlite` — アプリケーションログ配信ジャーナル
  - `backend-logs.sqlite` — バックエンドログ配信ジャーナル
- `runtime/`
  - `releases/` — 検証済み・インストール済みのバックエンドランタイム
- `execution/` — 常駐オーナーおよびガーディアンの制御ファイル
- `secrets.enc` — レガシーなワンショットシークレットインポートファイル（初回読み込み時に `daemon-state.db` へ移行され、リンク解除されます）
- `logs/`
  - `omnitron.log` — バックエンドログ
  - `omnitron.error.log` — バックエンドエラーログ
- `projects/` — プロジェクトおよびスタックの状態（アプリケーションログアーカイブを含む）
- `backups/` — データベースダンプおよびキャプチャされたリソースアーカイブ
:::

現在のステートストアは SQLite です。`state.json` は古いインストール環境からのインポートソースとしてのみ使用されます。バックアップは選択された `OMNITRON_HOME` 配下の `backups/` を使用し、個別のバックアップディレクトリ設定はありません。プロジェクトのビルド、コンテナボリューム、およびネイティブサービス定義はそれぞれ独自の場所に配置されます。クエリストレージと配信ジャーナル・ログアーカイブの違いについては、[オブザーバビリティガイド](./observability.md#putting-it-together--what-the-daemon-stores)を参照してください。

## デフォルトのエンドポイント {#default-endpoints}

| プレーン | エンドポイント | 用途 |
| -------- | -------------- | ---- |
| Management | `unix://~/.omnitron/daemon.sock`（モード `0o600`、オーナーのみ） | CLI ↔ デーモン — `OmnitronDaemon` サービスおよびその他の組み込みサービス |
| TCP | デフォルトは `tcp://127.0.0.1:9700` | 認証済みデーモン RPC（リモートアクセスする場合はバインドアドレスを設定します） |
| Console | デフォルトは `http://localhost:9800` | ブラウザインターフェース（公開およびバックエンドのエンドポイントは設定されたゲートウェイに従います） |

Unix ソケットが**信頼境界**（trust boundary）です。オーナーのみのファイルパーミッションにより、ローカルの CLI 呼び出しは暗黙的に認証されます。TCP と HTTP では JWT が必要です。

## 最小構成の `omnitron.config.ts` {#a-minimal-omnitronconfigts}

リポジトリルートに配置する単一の設定ファイルです：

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

各アプリの `bootstrap.ts` は、**プロセス**（`IProcessEntry` ごとに 1 つの OS プロセス）を宣言する `defineSystem(...)` をエクスポートします。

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
  D-->>Op: { status: 'online', pid: 1234, ... }
```

`defineSystem(...)` で宣言された各 `IProcessEntry` は、正確に 1 つのフォークプロセス（`instances > 1` の場合はプール）になります。子プロセスはそのモジュールのファイル**のみ**をインポートし、ブートストラップ全体の再読み込みは行わないため、依存関係はプロセスごとに分離されます。

## マルチプロジェクト / マルチスタック {#multi-project--multi-stack}

1 つの**プロジェクト**は 1 つ以上の**スタック**を所有します。各スタックは、ある環境向けのアプリケーション設定、インフラストラクチャ、および配置先を選択します：

| プロジェクト | スタック | アプリケーション |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

スタック対応コマンド（`omnitron stack status <project> <stack>`）は、指定したスタックに対して動作します。各環境は同じノードを共有することも、異なるノードをターゲットにすることもでき、いずれも同じプロジェクトの設定として維持されます。配置先およびライフサイクルコマンドについては、[プロジェクトとスタック](./projects.md)を参照してください。

## 組み込みのオブザーバビリティ {#built-in-observability}

スーパーバイザーはプロセスの状態と出力をキャプチャします。追加のシグナルは、アプリケーションの計装および設定されたコレクターに依存します：

| シグナル | 保存先・公開方法 |
| -------- | ---------------- |
| アプリケーション出力および構造化ログ | 永続キャプチャおよびアプリケーションごとのローテーションファイル（[ログ](./observability.md#logs)を参照） |
| プロセスごとのメトリクス | デーモンによって集計され、RPC および Prometheus テキスト形式で公開 |
| ヘルスプローブ | アプリケーションが提供するチェックおよび宣言されたレディネスプローブ |
| クラッシュ追跡 | 再起動回数、直近のエラー、バックオフ状態 |
| 分散トレース | 設定されたアプリケーショントレーシングおよびコレクター |

CLI と Webapp のどちらもデーモン経由でこれらを読み取るため、別途メトリクスエージェントをデプロイする必要はありません。

## Webapp（Omnitron Console） {#webapp-omnitron-console}

コンソールは `apps/omnitron/webapp/` に配置された React + Vite + MUI ベースの SPA で、`@omnitron-dev/prism/netron`（`createMultiBackendClient`）を介してデーモンと通信します。以下の機能を提供します：

- アプリごとのステータスカードを備えたプロジェクト + スタックビュー
- フィルタリング機能付きのライブログストリーム
- メトリクスチャート（CPU / RSS / イベントループ遅延 / RPC レイテンシ）
- ヘルスプローブと再起動履歴
- インフラストラクチャインベントリ（Docker コンテナ）
- リモートデーモン横断のフリートビュー

（暗号化されたボールトシークレットは、ブラウザエディタではなく、CLI の `omnitron secret` またはローカル MCP を通じて管理します。）

公開されているパッケージには Console のアセットが含まれています。`omnitron webapp start` は配信用ゲートウェイの状態を調整し、`omnitron webapp open` は設定済みのアドレスを開きます。`omnitron webapp build` はソースチェックアウト向けのコマンドです。開発時は、`apps/omnitron/webapp/` で `pnpm dev` を実行すると、HMR 対応の Vite 開発サーバーが起動します。

→ Webapp の完全なリファレンス：[Console](./console.md)

## 互換性 {#compatibility}

| コンポーネント | 要件 |
| -------------- | ---- |
| Node.js | [互換性リファレンス](../reference/compatibility.md)に記載されたサポート対象ランタイムを使用してください。ネイティブ依存関係は対象の Node および OS 向けに検証されています |
| OS | macOS、Linux。Windows は CLI および非スーパーバイザーコマンドで動作します（デーモンは Unix ソケットを前提としています） |
| Docker | `infra` コマンド（Postgres / Redis などのプロビジョニング）に必要です |
| Bun / Deno | アプリは個別に Bun / Deno 上で実行できますが、デーモンは Node を前提としています |

## 次のステップ {#where-to-go-next}

- **アーキテクチャの詳細：** [アーキテクチャ](./architecture.md) — 各コンポーネント、各プレーン、各データフローを解説しています。
- **CLI リファレンス：** [CLI](./cli.md) — すべてのコマンドとフラグを網羅しています。
- **デーモンの内部構造：** [Daemon](./daemon.md) — PID、ステートストア、スケジューラ、ライフサイクルを解説しています。
- **オーケストレーター：** [Orchestrator](./orchestrator.md) — ブートストラップ、ファイルウォッチャー、依存関係リゾルバーを解説しています。
- **RPC サービス：** [サービスリファレンス](./services-reference.md) — すべての組み込みサービスとそのメソッドを一覧できます。
- **Console UI：** [Console](./console.md)
