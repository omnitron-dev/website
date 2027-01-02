---
sidebar_position: 4
id: "ja/foundations/titan-vs-omnitron"
slug: "/ja/docs/foundations/titan-vs-omnitron"
title: "Titan と Omnitron の比較"
description: "Titan は単体で動作します。Omnitron はその上に構築される、オプトイン方式の上位プラットフォームです。"
locale: "ja"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Titan と Omnitron の比較 {#titan-vs-omnitron}

これらは**2つの異なるレイヤー**です。ほとんどのプロジェクトでは **Titan 単体**を使用します。Titan はそれ自体が完結したバックエンドフレームワークです。**Omnitron はオプトイン方式**であり、複数の Titan アプリをまとめて監視・デプロイ・運用するための上位プラットフォームです。

このページでは、何をインストールし、何をスキップすべきかが明確にわかるように、両者の境界線を整理します。

## 概要 {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = ランタイム。** バックエンドを構築し、RPC を公開し、実行します。

**Omnitron = オペレーター。** 複数のバックエンドを監視し、運用者向けの UI / CLI / エージェントサーフェスを提供します。

## Titan 単体（Omnitron なし） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` は**自己完結型のバックエンドフレームワーク**です。Titan と必要なモジュールだけで、本番対応のサービスを完全に構築できます。デーモンも追加のランタイムも運用のオーバーヘッドも不要で、単なる Node プロセスとして動作します。

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

次のコマンドで実行します：

```bash
node dist/main.js
```

**すべて**の機能が揃っています：

| 機能 | 提供元 |
| ---- | ------ |
| デコレータベースの DI | Titan コア |
| 4つのトランスポートすべて（HTTP / WS / TCP / Unix）を備えた**サーバーサイド Netron RPC** | Titan コア（サブパスエクスポート：`titan/netron`、`titan/netron/transport/{http,websocket,tcp,unix}`） |
| サーバーサイド認証ミドルウェア（JWT、RLS コンテキスト、レート制限） | Titan コア（`titan/netron/auth`、`titan/netron/transport/http/middleware`） |
| マルチバックエンドのサーバーサイドルーティング | Titan コア（`titan/netron/multi-backend`） |
| モジュールシステム | Titan コア |
| ライフサイクルフック（`onInit` / `onStart` / `onStop` / `onDestroy`） | Titan コア |
| グレースフルシャットダウン | Titan コア |
| バリデーション | Titan コア + zod |
| ネットワーク越しに型付けされたエラー | Titan コア |
| 構造化ロギング | `LoggerModule`（組み込み） |
| スキーマ検証付き設定 | `ConfigModule`（組み込み） |
| JWT 認証 + JWKS | `titan-auth` |
| データベース + RLS + マイグレーション | `titan-database` |
| マルチティアキャッシュ | `titan-cache` |
| Cron / インターバル / タイムアウト | `titan-scheduler` |
| k8s 向けヘルスプローブ | `titan-health` |
| 分散ロック | `titan-lock` |
| レート制限 | `titan-ratelimit` |
| ワーカープール / プロセス管理 | `titan-pm` |
| メトリクスレジストリ、履歴、およびオプションのテキストエクスポート | `titan-metrics` |
| 通知チャネルと拡張コントラクト | `titan-notifications` |
| サービスディスカバリ | `titan-discovery` |
| インプロセスイベントバス | `titan-events` |
| マネージド Redis クライアント | `titan-redis` |
| ローカルおよび S3 オブジェクトストレージ | `titan-storage` |
| SMTP メーラーと SQL アウトボックス | `titan-mailer` |
| ドキュメントサービスと MCP アダプター | `titan-lumen` |
| WAL ベースのテレメトリリレー | `titan-telemetry-relay` |
| クロスタブ対応ブラウザ認証 | `netron-browser` + `AuthenticationClient` |
| RPC 向け React フック | `netron-react` |
| UI デザインシステム | `prism` |

**これだけで完全なスタックになります。** Titan は単なる Node プロセスであるため、PM2、systemd、Docker、Kubernetes、Fly、Railway、Render など、任意のプロセスマネージャーや実行基盤の下で動かすことができます。

## Omnitron が追加する機能 {#what-omnitron-adds}

`@omnitron-dev/omnitron` は**任意で導入できる上位プラットフォーム**であり、**内部で Titan を使用し**（それ自体が Titan アプリです）、**他の Titan アプリを監視・管理**します。

Titan がすでに提供している機能に**加えて**、以下を追加します：

| 機能 | 内容 |
| ---- | ---- |
| **監視・管理（Supervision）** | 常駐モードでは、owner がアプリケーションを管理し、guardian がバックエンドを監視します。[役割の境界](../omnitron/architecture.md#component-map) |
| **マルチアプリライフサイクル** | `omnitron up` により、宣言的な順序（`dependsOn`）に従って複数の Titan アプリを起動します |
| **75 以上の CLI サブコマンド** | 任意のアプリに対して `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` を実行できます |
| **Web コンソール（Omnitron Console）** | React + Vite + Prism UI によるダッシュボード、ログ、メトリクス、トレース、フリートビュー、Agent Studio、フロー、デプロイ、バックアップ（`http://localhost:9800`） |
| **20 以上の管理 RPC サービス** | `OmnitronDaemon`、`OmnitronAuth`、`OmnitronDeploy`、`OmnitronFleet`、`OmnitronSecrets`、`OmnitronBackups`、`OmnitronPipelines`、`OmnitronKubernetes`、`OmnitronLogs`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronAlerts`、`OmnitronNodes` など |
| **宣言的インフラ** | アプリごとの `omnitronConfig` で Postgres / Redis / S3 / カスタムデーモンを宣言すると、リコンサイラが Docker（開発環境）またはベアメタルフック（本番環境）経由でプロビジョニングします |
| **Project + Stack モデル** | 多数のプロジェクト × 多数の環境（dev / staging / prod）を並行して監視・管理します |
| **クラスターモード** | PostgreSQL リースベースのリーダー選出（`leaseTtlMs` 15 秒、`heartbeatInterval` 2 秒）と状態レプリケーションを備えたマルチノード構成 |
| **フリート** | リモートデーモンのインベントリとクロスノード操作 |
| **開発時のホットリロード** | ファイルウォッチャーが保存時にアプリを自動リビルド・再起動します |
| **アプリごとのログ集約** | ローテーション、保持期間管理、構造化クエリ — `omnitron logs api -f -g error -l warn` |
| **永続化された状態** | 選択されたリリースや管理者による停止状態は、デーモンの再起動後も維持されます。[スタック管理](../omnitron/cli.md#stack-management) |
| **暗号化シークレットストア** | 保存時暗号化に対応した `omnitron secret set/get/list/delete` |
| **バックアップサービス** | マネージドデータベース向けの `omnitron backup create/restore` |
| **デプロイワークフロー** | 登録済みスタックに対する[リリースのプレビューと検証](../deployment/index.md#preview-the-change) |
| **CI/CD パイプライン** | ファーストクラスのパイプライン定義および実行 |
| **Kubernetes 統合** | 同じ CLI から `omnitron k8s pods/deploy scale` を実行できます |
| **ノードインベントリ + ヘルスモニター** | SSH ベースのヘルスチェックと 90 日間の稼働率バー |
| **AI エージェント向け MCP サーバー** | `omnitron kb mcp` により、型付けされた 62 個のツール（デーモンツール 51 個 + KB ツール 11 個）をエージェントに公開します |
| **ナレッジベース** | コードベースのハイブリッド全文検索＋セマンティック検索 |
| **API ゲートウェイ** | Lua メンテナンスモードを備えたオプションの OpenResty ゲートウェイ |
| **Tor Hidden Services** | オペレーター向けサーフェス用のオプションの `.onion` 公開 |

これは「追加機能付きの Titan」ではなく、ランタイム基盤として Titan を*利用している*独立したプラットフォームです。

## Omnitron が必要なケース {#when-you-need-omnitron}

次の**いずれか**に該当する場合は Omnitron を検討してください：

- まとめて起動・停止・調査したい **2 つ以上の Titan アプリ**がある。
- **マルチ環境** — コンテナオーケストレーションを使わずに、同じホスト上で dev / staging / prod スタックを動かしたい。
- **マルチノードフリート** — 1 つの運用サーフェスから複数マシン上のアプリを連携させたい。
- **Web コンソール** — CLI だけでなく運用用の UI が欲しい。
- **宣言的インフラ** — `omnitronConfig: { database: true, redis: true, s3: true }` と記述するだけで、プロビジョニングを意識せずに済ませたい。
- **AI エージェント統合** — エージェントがプラットフォームを操作できるように `omnitron kb mcp` を使いたい。
- **オペレーターレベルの RBAC** — アプリのユーザー認証に加えて、3 つのロール（viewer / operator / admin）を設けたい。

## Omnitron が不要なケース {#when-you-dont}

次のような場合、Omnitron は**オーバースペック**です：

- 1 台のマシンで動く **単一の Titan アプリ** — `node dist/main.js` で十分です。
- **すでにコンテナ化されている** — Docker Compose / Kubernetes / Fly がスーパーバイザーとして機能している場合、Omnitron の監視機能と重複します。Titan アプリを直接コンテナ内で実行してください。
- **エッジ / サーバーレス** — Cloudflare Workers、Deno Deploy、AWS Lambda。Omnitron デーモンは Node と Unix ソケットを前提としているため、これらのランタイムには適していません。
- **単一目的のマイクロサービス** — 1 チーム、1 サービス、1 デプロイの構成。フレームワークのオーバーヘッドに見合いません。
- **小規模プロジェクト（2 アプリ以下、単一チーム）** — Titan とお好みのプロセスマネージャーの組み合わせの方がシンプルです。

## 移行パス {#migration-paths}

### Titan 単体から始める {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 後から Omnitron を追加する {#add-omnitron-later}

同じ Titan アプリを**変更なし**で Omnitron の下で実行できます。エコシステム設定を追加するだけです：

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

`main.ts` を `bootstrap.ts` に変換します：

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

実行します：

```bash
omnitron up                      # starts daemon + api
```

Titan アプリのソースコード（`@Service`、`@Module`、`@Public`、ビジネスロジック、モジュール）は**一切変更されません**。同じ Netron エンドポイントがそのまま機能し、クライアントも修正なしで動作し続けます。

### 後から Omnitron を外す {#drop-omnitron-later}

逆方向の移行も同様に簡単です。`omnitron up` を `node dist/main.js`（元の `main.ts` スタイルの起動方式）またはお使いのコンテナオーケストレーターに置き換えるだけで、Titan はそのまま動作し続けます。

## コスト比較 {#cost-comparison}

| 項目 | Titan 単体 | Titan + Omnitron |
| ---- | ---------- | ---------------- |
| 実行時バンドルサイズ | アプリあたり約 5〜15 MB 常駐 | + デーモン約 50 MB |
| 起動時間 | 数秒（モジュール数に依存） | + デーモン約 1〜2 秒 |
| オペレーターの学習コスト | Titan ドキュメントの習得 | Titan + Omnitron CLI の習得 |
| 運用サーフェス | プロセスマネージャー + DB/Redis ホスティング | デーモン + 運用 UI |
| 開発時のホットリロード | `tsx watch` / `nodemon` | `omnitron up` に組み込み済み |
| ログ集約 | stdout → ログシッパー | 組み込みのリングバッファ + ローテーション |
| マルチアプリ監視 | お使いのコンテナオーケストレーター | 組み込み済み |
| 設定管理 | `omnitron.config.ts` 不要 | `omnitron.config.ts` でエコシステムを宣言 |

## 各レイヤーに関するドキュメントの範囲 {#what-the-docs-cover-for-each}

| セクション | レイヤー |
| ---------- | -------- |
| [Titan 概要](../titan/overview.md) | Titan コア |
| [Titan モジュール](../titan/modules) | 公式モジュールパッケージ — すべて Omnitron なしで利用可能 |
| [フロントエンド / Netron](../frontend/netron) | ブラウザ側；バックエンドが Titan 単体でも Omnitron 監視下でも動作 |
| [Omnitron 概要](../omnitron/overview.md) | Omnitron 固有 |
| [Omnitron CLI](../omnitron/cli.md) | 75 以上のコマンド — Omnitron を使用する場合のみ該当 |
| [デプロイガイド](../deployment) | 両レイヤー — Titan 単体および Omnitron 監視下のインストール手順 |
| [チュートリアル](../tutorial) | Titan で構築し、最終ステップで Docker Compose を使ってデプロイし、スタンドアロンマイグレーションに `@omnitron-dev/omnitron/migration` を使用（Omnitron デーモン不要） |

## 実測の目安 {#real-numbers}

小規模プロジェクト（Titan アプリ 1 つ、Postgres 1 つ、HTTP ルート 2 つ）を例とした基準値です（サイジングの前にお使いのワークロードとハードウェアで実測してください）：

| 構成 | メモリ使用量の目安 | 起動時間の目安 | 設定の行数 |
| ---- | ------------------ | -------------- | ---------- |
| Titan 単体、`node dist/main.js` | 約 80 MB | 約 1.5 秒 | 約 15 行（`main.ts`） |
| Titan + Omnitron デーモン | 約 130 MB（アプリ + デーモン） | 約 2.5 秒 | + 20 行（`omnitron.config.ts` + `bootstrap.ts`） |

単一アプリの場合、デーモンのオーバーヘッドは目立ちますが、1 台のホスト上に複数アプリがある場合は、サービスごとに監視機能を重複させる代わりに 1 つのデーモンがすべてのアプリをまとめて監視します。

## まとめ {#tldr}

**Titan はフレームワークです。おそらくこちらが必要です。**

**Omnitron はプラットフォームです。必要になるまでは、おそらく不要です。**

| 現在の状況 | 選択すべき構成 |
| ---------- | -------------- |
| Titan アプリが 1 つ | Titan 単体 + お好みのプロセスマネージャー |
| 1 つのリポジトリに Titan アプリが 2〜5 個 | Titan +（PM2、Docker Compose、または Omnitron） |
| マルチ環境 / マルチノード | Omnitron |
| 運用 UI + CLI + エージェント向け MCP が必要 | Omnitron |
| エッジ / サーバーレス | Titan 単体（Omnitron は適合しません） |
| 最大限のスケール | Titan + Kubernetes（k8s 内部での Omnitron 使用は任意） |

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — Titan の構成方法
- [設計原則](./principles.md) — 両レイヤーの背後にあるルール
- [比較](../comparison.md) — スタック全体と他ツールとの比較
- [Omnitron 概要](../omnitron/overview.md) — Omnitron の導入を決めた場合
- [デプロイ](../deployment) — どちらの構成でも出荷するための手順
