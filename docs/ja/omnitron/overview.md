---
sidebar_position: 1
id: "ja/omnitron/overview"
slug: "/ja/docs/omnitron/overview"
title: "運用概要"
description: "スーパーバイザーを使用して、管理下のインフラストラクチャ上でプロジェクトの実行、ノードの管理、作業の自動化、アプリケーションの復旧を行います。"
locale: "ja"
canonicalId: "omnitron/overview"
canonicalSha256: "17d6577235d123ec"
---

# Omnitron による運用 {#operating-with-omnitron}

Omnitron のスーパーバイザーは、管理下のマシン上でプロジェクト、プロセス、リリース、インフラストラクチャを管理します。CLI、Console、およびエージェント連携はすべて同じコントロールプレーンを使用します。Titan アプリケーションは Node.js 上で直接実行することもできます。[ランタイムとスーパーバイザーの責務](../foundations/titan-vs-omnitron.md)

レジデントモード（resident mode）では、backend、owner、guardian がそれぞれ独立した役割を担います。[図解アーキテクチャ](./architecture.md)では、これらを通過するコマンドの流れを追い、Console の実行フィールドについて解説し、ノードがプライベートフリートを形成する仕組みを示しています。データの境界については[所有権ガイド](../foundations/privacy.md)を参照してください。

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

[Web コンソール](./console.md)が稼働している場合は、`omnitron webapp open` を使用して開きます。新しいログエントリを監視するには、logs コマンドに `--follow` を追加します。

## 提供される機能 {#what-you-get}

| レイヤー | 責務 |
| ----- | -------------- |
| **CLI** | アプリケーション、スタック、デプロイ、インフラストラクチャ、診断、およびバックエンド更新のための単一の `omnitron` エントリポイント。 |
| **Daemon** | 永続的なローカル状態を備えた型付きの Netron コントロールプレーン。結合モード（coupled mode）ではアプリケーションを直接所有し、レジデントモード（resident mode）では独立した owner 内で維持します。 |
| **Orchestrator** | アプリごとの起動パイプライン: TS コンパイル / モジュール読み込み / プロセスのフォーク / DI ワイヤリング / ライフサイクル開始 / 開発時のファイル監視 |
| **Process tree** | 宣言した `IProcessEntry` ごとに 1 つの OS プロセス。プロセスあたり 1 つ以上のインスタンス。指数バックオフによる自動再起動 |
| **Services** | 認証、デプロイ、フリートインベントリ、シークレット、インフラストラクチャ、診断向けのロール保護されたデーモン RPC。利用可否はデーモンロールによって決まります。 |
| **Agent Studio** | アダプターをプロジェクトルームに接続し、作業を割り当て、共有ノートを保持します。[チームでの作業](./studio.md#team-room) |
| **Flows** | イベントのプレビュー、グラフリビジョンのレビュー、配信状況の確認を行います。[ディスク容量モニターの構築](./flows.md#disk-space) |
| **Webapp** | React + Vite のシングルページコンソール — 同じ RPC サーフェスを使用。`apps/omnitron/webapp/` に配置 |
| **Infrastructure** | Docker（開発環境）またはベアメタルフック（本番環境）を介して Postgres / Redis / S3 互換 / カスタムコンテナをプロビジョニング |
| **MCP** | 組み込みの Model Context Protocol サーフェス — エージェント（IDE アシスタント、CI ボット）による状態の読み取りと操作のトリガーを可能にします |

## Omnitron を活用する場面 {#when-you-reach-for-omnitron}

- **プロジェクトを実行する。** リポジトリを登録し、そのアプリケーションを選択して、環境ごとにスタックを宣言します。[プロジェクトとスタック](./projects.md)
- **ノードまたはフリートを管理する。** backend と owner を通じてライフサイクルコマンドを追い、実際に実行したホストを検査します。[ノードアーキテクチャ](./architecture.md)
- **作業を委任または自動化する。** [Studio](./studio.md#team-room) でプロジェクトチームに境界付きのタスクを与えたり、ホストイベントを明示的にレビュー済みの[フロー](./flows.md)に接続したりします。
- **障害を調査する。** [Console でヘルス警告を追跡](./console.md#read-a-warning)し、アプリケーションを最新の観測結果と比較します。[運用診断](./diagnostics.md)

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

この図は **レジデントモード（resident mode）** を示しています。guardian が backend を置き換える間、owner はアプリケーションを保持し続けます。デフォルトの結合モード（coupled mode）では、backend がアプリケーションのライフサイクルも所有します。結合モードからレジデントモードへ移行するには初回のアプリケーション再起動が必要ですが、その後の互換性のあるバックエンドハンドオフではそれらのプロセスを保持できます。[バックエンドの置き換え](./backend-handoff.md)を参照してください。

通常の CLI 呼び出しは短命の RPC クライアントです。follow および watch コマンドは、オペレーターが必要とする間、接続またはポーリングループを維持します。

## ファイルシステムレイアウト {#filesystem-layout}

デフォルトでは、Omnitron はコントロールプレーンのファイルを `~/.omnitron/` に保存します。`OMNITRON_HOME` を指定すると別のインスタンスディレクトリを選択できます。主なレイアウトは次のとおりです。

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — プライベート管理ソケット
- `daemon.pid` — バックエンドプロセスの ID
- `data/`
  - `daemon-state.db` — レジストリ、暗号化シークレットボールト（`state_kv`）、実行インテント、および永続化された状態
  - `application-logs.sqlite` — アプリケーションログ配信ジャーナル
  - `backend-logs.sqlite` — バックエンドログ配信ジャーナル
- `runtime/`
  - `releases/` — 検証済み・インストール済みのバックエンドランタイム
- `execution/` — レジデント owner および guardian の制御ファイル
- `secrets.enc` — レガシーなワンショットのシークレットインポートファイル（初回ロード時に `daemon-state.db` へ移行され、リンク解除されます）
- `logs/`
  - `omnitron.log` — バックエンドログ
  - `omnitron.error.log` — バックエンドエラーログ
- `projects/` — アプリケーションログアーカイブを含むプロジェクトおよびスタックの状態
- `backups/` — データベースダンプおよび取得されたリソースアーカイブ
:::

現在の状態ストアは SQLite であり、`state.json` は古いインストール環境向けのインポート専用ソースにすぎません。バックアップには選択された `OMNITRON_HOME` 配下の `backups/` が使用され、バックアップディレクトリを別途設定する項目はありません。プロジェクトのビルド、コンテナボリューム、ネイティブサービス定義にはそれぞれ独自の保存場所があります。クエリ用ストレージと配信ジャーナルおよびログアーカイブの違いについては、[オブザーバビリティガイド](./observability.md#putting-it-together--what-the-daemon-stores)を参照してください。

## デフォルトエンドポイント {#default-endpoints}

| プレーン | エンドポイント | 目的 |
| ----- | -------- | ------- |
| 管理 | `unix://~/.omnitron/daemon.sock`（モード `0o600`、所有者のみ） | CLI ↔ デーモン — `OmnitronDaemon` サービスおよびその他の組み込みサービス |
| TCP | デフォルトで `tcp://127.0.0.1:9700` | 認証済みデーモン RPC。リモートアクセス用にバインドアドレスを設定可能 |
| Console | デフォルトで `http://localhost:9800` | ブラウザインターフェース。公開およびバックエンドエンドポイントは設定されたゲートウェイに従います |

Unix ソケットは **信頼境界（trust boundary）** です — 所有者のみのファイルパーミッションにより、ローカル CLI 呼び出しは暗黙的に認証されます。TCP および HTTP には JWT が必要です。

## 最小構成の `omnitron.config.ts` {#a-minimal-omnitronconfigts}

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

各アプリの `bootstrap.ts` は、**プロセス**（`IProcessEntry` ごとに 1 つの OS プロセス）を宣言する `defineSystem(...)` をエクスポートします。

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
  D-->>Op: { status: 'online', pid: 1234, ... }
```

`defineSystem(...)` で宣言された各 `IProcessEntry` は、厳密に 1 つのフォーク（または `instances > 1` の場合はプール）になります。子プロセスはそのモジュールのファイル**のみ**をインポートし、bootstrap 全体を再読み込みしないため、依存関係はプロセス単位で分離されます。

## マルチプロジェクト / マルチスタック {#multi-project--multi-stack}

1 つの **プロジェクト** は 1 つ以上の **スタック** を所有します。各スタックは、環境ごとにアプリケーション構成、インフラストラクチャ、および配置を選択します。

| プロジェクト | スタック | アプリケーション |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

スタック対応コマンド（`omnitron stack status <project> <stack>`）はそのスタックに対して動作します。複数の環境は同じノードを共有することも、異なるノードをターゲットにすることもできますが、同じプロジェクトの構成であることに変わりはありません。配置およびライフサイクルコマンドについては、[プロジェクトとスタック](./projects.md)を参照してください。

## 組み込みのオブザーバビリティ {#built-in-observability}

スーパーバイザーはプロセスの状態と出力をキャプチャします。追加のシグナルは、アプリケーションの計装（instrumentation）と設定されたコレクターに依存します。

| シグナル | 保存場所 / 提供方法 |
| ------ | ----- |
| アプリケーション出力および構造化ログ | 永続的なキャプチャおよびローテーションされたアプリケーションごとのファイル。[ログ](./observability.md#logs)を参照 |
| プロセスごとのメトリクス | デーモンによって集約され、RPC + Prometheus テキスト形式で公開 |
| ヘルスプローブ | アプリケーション提供のチェックおよび宣言された readiness プローブ |
| クラッシュ追跡 | 再起動回数、最後のエラー、バックオフ状態 |
| 分散トレース | 設定されたアプリケーショントレーシングおよびコレクター |

CLI と Webapp の両方がデーモン経由でこれらを読み取るため、個別のメトリクスエージェントをデプロイする必要はありません。

## Webapp（Omnitron Console） {#webapp-omnitron-console}

コンソールは `apps/omnitron/webapp/` に配置された React + Vite + MUI の SPA であり、`@omnitron-dev/netron-react` 統合およびブラウザクライアントを介してデーモンと通信します。以下の機能を提供します。

- アプリごとのステータスカードを備えたプロジェクト + スタックビュー
- フィルタリング機能付きのライブログストリーム
- メトリクスチャート（CPU / RSS / イベントループラグ / RPC レイテンシ）
- ヘルスプローブと再起動履歴
- インフラストラクチャインベントリ（Docker コンテナ）
- シークレットエディター（デーモンの暗号化ストアに対して操作）
- リモートデーモンにまたがるフリートビュー

公開パッケージには Console アセットが含まれています。`omnitron webapp start` は配信ゲートウェイをリコンサイル（reconcile）し、`omnitron webapp open` は設定済みのアドレスを開きます。`omnitron webapp build` はソースチェックアウト用です。開発時には、`apps/omnitron/webapp/` で `pnpm dev` を実行すると HMR 対応の Vite 開発サーバーが起動します。

→ Webapp の完全なリファレンス: [console](./console.md)。

## 互換性 {#compatibility}

| コンポーネント | 要件 |
| --------- | ----------- |
| Node.js | [互換性リファレンス](../reference/compatibility.md)に記載されているサポート対象ランタイムを使用してください。ネイティブ依存関係は対象の Node および OS 向けに検証されています |
| OS | macOS、Linux。Windows は CLI + 非スーパーバイザーコマンドで動作します。デーモンは Unix ソケットを前提としています |
| Docker | `infra` コマンド（Postgres / Redis などのプロビジョニング）に必要です |
| Bun / Deno | アプリは個別に Bun / Deno 上で実行できますが、デーモンは Node を前提としています |

## 次のステップ {#where-to-go-next}

- **アーキテクチャの詳細:** [アーキテクチャ](./architecture.md) — すべてのコンポーネント、すべてのプレーン、すべてのデータフロー。
- **CLI リファレンス:** [CLI](./cli.md) — すべてのコマンドとすべてのフラグ。
- **デーモン内部構造:** [デーモン](./daemon.md) — PID、状態ストア、スケジューラー、ライフサイクル。
- **オーケストレーター:** [オーケストレーター](./orchestrator.md) — ブートストラップ、ファイルウォッチャー、依存関係リゾルバー。
- **RPC サービス:** [サービスリファレンス](./services-reference.md) — すべての組み込みサービスとそのメソッド。
- **Console UI:** [Console](./console.md)。
