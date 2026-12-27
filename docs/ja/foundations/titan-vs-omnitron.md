---
sidebar_position: 4
id: "ja/foundations/titan-vs-omnitron"
slug: "/ja/docs/foundations/titan-vs-omnitron"
title: "Titan と Omnitron の比較"
description: "Titan は単体で動作します。Omnitron はその上に構築されるオプトインの上位プラットフォームです。"
locale: "ja"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# Titan と Omnitron の比較 {#titan-vs-omnitron}

これらは**2 つの異なるレイヤー**です。ほとんどのプロジェクトでは **Titan 単体**を使用します。Titan 自体が完結したバックエンドフレームワークであるためです。**Omnitron はオプトイン**であり、複数の Titan アプリケーションをまとめて監視・デプロイ・運用するための上位プラットフォームです。

このページでは両者の境界を明確に示し、何をインストールして何を省くべきかを判断できるようにします。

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

**Omnitron = オペレーター。** 複数のバックエンドを監視し、運用 UI / CLI / エージェント向けインターフェースを提供します。

## Titan 単体（Omnitron なし） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` は**自己完結型のバックエンドフレームワーク**です。Titan と必要なモジュールだけで、本格的な本番サービスを構築できます。デーモンも追加ランタイムも運用基盤のオーバーヘッドも不要で、単なる Node プロセスとして動作します。

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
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

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

次のコマンドで実行します。

```bash
node dist/main.js
```

**必要な機能はすべて**揃っています。

| 機能 | 提供元 |
| ---- | ------ |
| デコレータベースの DI | Titan コア |
| 4 種類のトランスポート（HTTP/WS/TCP/Unix）をすべて備えた**サーバーサイド Netron RPC** | Titan コア（サブパスエクスポート: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`） |
| サーバーサイド認証ミドルウェア（JWT、RLS コンテキスト、レート制限） | Titan コア（`titan/netron/auth`, `titan/netron/transport/http/middleware`） |
| マルチバックエンドのサーバーサイドルーティング | Titan コア（`titan/netron/multi-backend`） |
| モジュールシステム | Titan コア |
| ライフサイクルフック（`onInit` / `onStart` / `onStop` / `onDestroy`） | Titan コア |
| グレースフルシャットダウン | Titan コア |
| バリデーション | Titan コア + zod |
| 通信経路を越えた型付きエラー | Titan コア |
| 構造化ロギング | `LoggerModule`（組み込み） |
| スキーマ検証付き設定 | `ConfigModule`（組み込み） |
| JWT 認証 + JWKS | `titan-auth` |
| データベース + RLS + マイグレーション | `titan-database` |
| マルチティアキャッシュ | `titan-cache` |
| Cron / インターバル / タイムアウト | `titan-scheduler` |
| Kubernetes 向けヘルスプローブ | `titan-health` |
| 分散ロック | `titan-lock` |
| レート制限 | `titan-ratelimit` |
| ワーカープール / プロセス管理 | `titan-pm` |
| メトリクスレジストリ、履歴、オプションのテキストエクスポート | `titan-metrics` |
| 通知チャネルと拡張コントラクト | `titan-notifications` |
| サービスディスカバリ | `titan-discovery` |
| プロセス内イベントバス | `titan-events` |
| タブ間ブラウザ認証 | `netron-browser` + `AuthenticationClient` |
| RPC 用 React フック | `netron-react` |
| UI デザインシステム | `prism` |

**これだけで完結したスタックです。** PM2、systemd、Docker、Kubernetes、Fly、Railway、Render など、任意のプロセススーパーバイザ配下で実行できます。Titan は単なる Node プロセスです。

## Omnitron が追加する機能 {#what-omnitron-adds}

`@omnitron-dev/omnitron` は**任意で導入できる上位プラットフォーム**であり、**内部で Titan を使用しつつ**（自身も Titan アプリです）、**他の Titan アプリを監視**します。

Titan がすでに提供している機能に**加えて**、次の機能を追加します。

| 機能 | 内容 |
| ---- | ---- |
| **監視（Supervision）** | 常駐モードでは、owner がアプリケーションを管理し、guardian がバックエンドを監視します。[役割の境界](../omnitron/architecture.md#component-map) |
| **マルチアプリライフサイクル** | `omnitron up` により、宣言的な起動順序（`dependsOn`）に従って Titan アプリ群を起動します |
| **75 以上の CLI サブコマンド** | 任意のアプリに対して `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` を実行できます |
| **Web コンソール（Omnitron Console）** | React + Vite + Prism による UI（ダッシュボード、ログ、メトリクス、トレース、フリートビュー、MCP）を `http://localhost:9800` で提供します |
| **20 以上の管理用 RPC サービス** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **宣言的インフラストラクチャ** | アプリごとの `omnitronConfig` で Postgres/Redis/S3/custom-daemons を宣言し、リコンサイラが Docker（開発）またはベアメタルフック（本番）経由でプロビジョニングします |
| **プロジェクト + スタックモデル** | 多数のプロジェクト × 多数の環境（dev/staging/prod）を並列して監視します |
| **クラスタモード** | 簡素化された Raft リーダー選出と状態レプリケーションを備えたマルチノード構成に対応します |
| **フリート（Fleet）** | リモートデーモンのインベントリとノード横断操作を提供します |
| **開発時のホットリロード** | ファイルウォッチャーが保存時にアプリを再ビルドして再起動します |
| **アプリごとのログ集約** | ローテーション、保持期間管理、構造化クエリ（`omnitron logs api -f -g error -l warn`）を提供します |
| **永続化された状態** | 選択されたリリースや管理上の停止状態は、デーモンの再起動後も維持されます。[スタック管理](../omnitron/cli.md#stack-management) |
| **暗号化シークレットストア** | 保存時暗号化を備えた `omnitron secret set/get/list/delete` を提供します |
| **バックアップサービス** | 管理対象データベース向けに `omnitron backup create/restore` を提供します |
| **デプロイワークフロー** | 登録済みスタック向けに[リリースのプレビューと検証](../deployment/index.md#preview-the-change)を提供します |
| **CI/CD パイプライン** | ファーストクラスのパイプライン定義および実行機能を備えています |
| **Kubernetes 統合** | 同じ CLI から `omnitron k8s pods/deploy scale` を操作できます |
| **ノードインベントリ + ヘルスモニター** | SSH ベースのヘルスチェックと 90 日間の稼働率バーを提供します |
| **AI エージェント向け MCP サーバー** | `omnitron kb mcp` により約 40 個の型付きツールをエージェントに公開します |
| **ナレッジベース** | コードベースのハイブリッド検索（全文検索 + セマンティック検索）を提供します |
| **API ゲートウェイ** | Lua メンテナンスモードを備えたオプションの OpenResty ゲートウェイを提供します |
| **Tor hidden services** | オペレーター向けインターフェース用のオプションの `.onion` 公開に対応します |

これは「機能を追加した Titan」ではなく、ランタイム基盤として Titan を*利用する*独立したプラットフォームです。

## Omnitron が必要なケース {#when-you-need-omnitron}

次の**いずれか**に該当する場合は、Omnitron の利用を検討してください。

- **2 つ以上の Titan アプリ**をまとめて起動・停止・調査したい場合。
- **マルチ環境** — コンテナオーケストレーションなしで、同一ホスト上に dev / staging / prod スタックを構築したい場合。
- **マルチノードフリート** — 単一の運用インターフェースから複数マシン上のアプリを統括したい場合。
- **Web コンソール** — CLI だけでなく運用用の UI が必要な場合。
- **宣言的インフラ** — `omnitronConfig: { database: true, redis: true, s3: true }` と書くだけでプロビジョニングを任せたい場合。
- **AI エージェント統合** — `omnitron kb mcp` を使ってエージェントにプラットフォームを操作させたい場合。
- **オペレーターレベルの RBAC** — アプリのユーザー認証に加えて、3 つのロール（viewer / operator / admin）が必要な場合。

## Omnitron が不要なケース {#when-you-dont}

次のケースでは Omnitron は**過剰**です。

- **1 台のマシンで動く単一の Titan アプリ** — `node dist/main.js` で十分です。
- **すでにコンテナ化されている場合** — Docker Compose / Kubernetes / Fly をスーパーバイザとして使っている場合、Omnitron の監視機能は重複します。コンテナ内で Titan アプリを直接実行してください。
- **エッジ / サーバーレス** — Cloudflare Workers、Deno Deploy、AWS Lambda など。Omnitron デーモンは Node と Unix ソケットを前提としているため、これらのランタイムには適合しません。
- **単一目的のマイクロサービス** — 1 チーム、1 サービス、1 デプロイの構成では、フレームワークのオーバーヘッドに見合うメリットが得られません。
- **小規模プロジェクト（アプリ 2 つ以下、単一チーム）** — Titan と好みのプロセスマネージャを組み合わせる方がシンプルです。

## 移行パス {#migration-paths}

### Titan 単体から始める {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 後から Omnitron を追加する {#add-omnitron-later}

同じ Titan アプリが Omnitron 配下でも**変更なしで動作**します。エコシステム設定を追加するだけです。

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

`main.ts` を `bootstrap.ts` に変換します。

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

実行します。

```bash
omnitron up                      # starts daemon + api
```

`@Service`、`@Module`、`@Public`、ビジネスロジック、モジュールといった Titan アプリのソースコードは**変更不要**です。同じ Netron エンドポイントがそのまま機能し、クライアントも修正なしで動作し続けます。

### 後から Omnitron を外す {#drop-omnitron-later}

逆方向の移行も同様に簡単です。`omnitron up` を `node dist/main.js`（元の `main.ts` 形式の起動方法）またはコンテナオーケストレータに置き換えるだけで、Titan はそのまま動作し続けます。

## コスト比較 {#cost-comparison}

| 項目 | Titan 単体 | Titan + Omnitron |
| ---- | ---------- | ---------------- |
| 実行時のメモリ使用量 | アプリあたり常駐約 5〜15 MB | + デーモン約 50 MB |
| 起動時間 | 数秒（モジュール数に依存） | + デーモン約 1〜2 秒 |
| 運用者の学習コスト | Titan ドキュメントを読む | Titan + Omnitron CLI を読む |
| 運用インターフェース | プロセスマネージャ + DB/Redis ホスティング | デーモン + 運用 UI |
| 開発時のホットリロード | `tsx watch` / `nodemon` | `omnitron up` に組み込み |
| ログ集約 | stdout → ログシッパー | 組み込みのリングバッファ + ローテーション |
| マルチアプリ監視 | 利用中のコンテナオーケストレータ | 組み込み |
| 設定管理 | `omnitron.config.ts` 不要 | `omnitron.config.ts` でエコシステムを宣言 |

## 各ドキュメントのカバー範囲 {#what-the-docs-cover-for-each}

| セクション | レイヤー |
| ---------- | -------- |
| [Titan の概要](../titan/overview.md) | Titan コア |
| [Titan モジュール](../titan/modules) | 公式モジュールパッケージ — すべて Omnitron なしで利用可能 |
| [フロントエンド / Netron](../frontend/netron) | ブラウザ側 — バックエンドが Titan 単体でも Omnitron 監視下でも動作 |
| [Omnitron の概要](../omnitron/overview.md) | Omnitron 固有 |
| [Omnitron CLI](../omnitron/cli.md) | 75 以上のコマンド — Omnitron を使用する場合のみ関係 |
| [デプロイガイド](../deployment) | 両レイヤー — Titan 単体と Omnitron 監視下の導入パス |
| [チュートリアル](../tutorial) | Titan で構築し、最後のステップで Docker を追加（Omnitron なし） |

## 実測値 {#real-numbers}

小規模プロジェクト（Titan アプリ 1 つ、Postgres 1 つ、HTTP ルート 2 つ）の場合：

| 構成 | RAM | 起動時間 | 設定の行数 |
| ---- | --- | -------- | ---------- |
| Titan 単体、`node dist/main.js` | 約 80 MB | 1.5 秒 | 約 15 行（`main.ts`） |
| Titan + Omnitron デーモン | 約 130 MB（80 + デーモン 50） | 2.5 秒 | + 20 行（`omnitron.config.ts` + `bootstrap.ts`） |

アプリが 1 つの場合は比率が悪くなります。アプリが 5 つの場合は同じデーモン 1 つで済むため、合計約 150 MB となり、アプリごとに監視を重複させた場合の 5 × 80 = 400 MB と比べて大きく抑えられます。

## まとめ {#tldr}

**Titan はフレームワークです。おそらくこちらが必要です。**

**Omnitron はプラットフォームです。必要になるまでは、おそらく不要です。**

| 状況 | 選択 |
| ---- | ---- |
| Titan アプリが 1 つ | Titan 単体 + 利用中のプロセスマネージャ |
| 1 つのリポジトリに 2〜5 個の Titan アプリ | Titan +（PM2 または Docker Compose または Omnitron） |
| マルチ環境 / マルチノード | Omnitron |
| 運用 UI + CLI + エージェント向け MCP が必要 | Omnitron |
| エッジ / サーバーレス | Titan 単体（Omnitron は不適合） |
| 最大限のスケール | Titan + Kubernetes（k8s 内での Omnitron は任意） |

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — Titan の構成方法
- [設計原則](./principles.md) — 両レイヤーの背後にあるルール
- [比較](../comparison.md) — スタック全体と他の選択肢との比較
- [Omnitron の概要](../omnitron/overview.md) — Omnitron を使うと決めた場合
- [デプロイ](../deployment) — いずれの方法でもリリースする手順
