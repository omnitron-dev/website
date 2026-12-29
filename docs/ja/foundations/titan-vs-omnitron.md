---
sidebar_position: 4
id: "ja/foundations/titan-vs-omnitron"
slug: "/ja/docs/foundations/titan-vs-omnitron"
title: "Titan と Omnitron の比較"
description: "Titan は単体で動作します。Omnitron はその上に構築されるオプトインの上位プラットフォームです。"
locale: "ja"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Titan と Omnitron の比較 {#titan-vs-omnitron}

これらは**2つの異なるレイヤー**です。ほとんどのプロジェクトでは **Titan 単体**を使用します。これだけで完結したバックエンドフレームワークだからです。**Omnitron はオプトイン**であり、複数の Titan アプリケーションをまとめて監視、デプロイ、運用するための上位プラットフォームです。

このページでは両者の境界を明確に示し、何をインストールして何を省くべきかを判断できるようにします。

## 一目でわかる概要 {#at-a-glance}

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

**Titan = ランタイム。** バックエンドを構築し、RPC を公開して実行します。

**Omnitron = オペレーター。** 複数のバックエンドを監視し、運用者向けの UI / CLI / エージェントインターフェースを提供します。

## Titan 単体（Omnitron なし） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` は**自己完結型のバックエンドフレームワーク**です。Titan と必要なモジュールだけで、完全な本番サービスを構築できます。デーモンも、追加のランタイムも、運用プラットフォームのオーバーヘッドも不要で、ただの Node プロセスとして動作します。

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

**必要な機能はすべて**揃っています：

| 機能 | 提供元 |
| ------- | ------------------- |
| デコレーターベースの DI | Titan コア |
| 4 種類のトランスポート（HTTP/WS/TCP/Unix）すべてを備えた**サーバーサイド Netron RPC** | Titan コア（サブパスエクスポート: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`） |
| サーバーサイド認証ミドルウェア（JWT、RLS コンテキスト、レート制限） | Titan コア（`titan/netron/auth`, `titan/netron/transport/http/middleware`） |
| マルチバックエンドのサーバーサイドルーティング | Titan コア（`titan/netron/multi-backend`） |
| モジュールシステム | Titan コア |
| ライフサイクルフック（`onInit` / `onStart` / `onStop` / `onDestroy`） | Titan コア |
| グレースフルシャットダウン | Titan コア |
| バリデーション | Titan コア + zod |
| 通信経路上の型付きエラー | Titan コア |
| 構造化ロギング | `LoggerModule`（組み込み） |
| スキーマ検証済み設定 | `ConfigModule`（組み込み） |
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
| インプロセスイベントバス | `titan-events` |
| マネージド Redis クライアント | `titan-redis` |
| ローカルおよび S3 オブジェクトストレージ | `titan-storage` |
| SMTP メーラーおよび SQL アウトボックス | `titan-mailer` |
| ドキュメントサービスおよび MCP アダプター | `titan-lumen` |
| WAL ベースのテレメトリリレー | `titan-telemetry-relay` |
| ブラウザのタブ間認証 | `netron-browser` + `AuthenticationClient` |
| RPC 用 React フック | `netron-react` |
| UI デザインシステム | `prism` |

**これだけで完結したスタックです。** PM2、systemd、Docker、Kubernetes、Fly、Railway、Render など、お好みのプロセスマネージャー配下で実行できます。Titan は単なる Node プロセスです。

## Omnitron が追加する機能 {#what-omnitron-adds}

`@omnitron-dev/omnitron` は**オプションの上位プラットフォーム**であり、**内部で Titan を使用**し（それ自体が 1 つの Titan アプリです）、**他の Titan アプリを監視・制御**します。

Titan が提供する基盤の**上に**、以下の機能を追加します：

| 機能 | 概要 |
| ---------- | ------------ |
| **監視・制御（Supervision）** | 常駐モードでは、owner がアプリケーションを管理し、guardian がバックエンドを監視します。[ロールの境界](../omnitron/architecture.md#component-map) |
| **マルチアプリライフサイクル** | `omnitron up` により、宣言的な順序指定（`dependsOn`）に従って複数の Titan アプリ群を一括起動します |
| **75 以上の CLI サブコマンド** | 任意のアプリに対して `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` を実行できます |
| **Web コンソール（Omnitron Console）** | React + Vite + Prism UI によるダッシュボード、ログ、メトリクス、トレース、フリートビュー、MCP を `http://localhost:9800` で提供します |
| **20 以上の管理 RPC サービス** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **宣言的インフラストラクチャ** | アプリごとの `omnitronConfig` で Postgres / Redis / S3 / カスタムデーモンを宣言すると、リコンサイラーが Docker（開発環境）またはベアメタルフック（本番環境）経由でプロビジョニングします |
| **プロジェクト + スタックモデル** | 多数のプロジェクト × 多数の環境（dev / staging / prod）を並行して監視・管理します |
| **クラスターモード** | PostgreSQL リースベースのリーダー選出（`leaseTtlMs` 15 秒、`heartbeatInterval` 2 秒）と状態レプリケーションによるマルチノード構成に対応します |
| **フリート（Fleet）** | リモートデーモンのインベントリ管理とノード横断オペレーションを提供します |
| **開発時のホットリロード** | ファイルウォッチャーが保存を検知してアプリを自動リビルド・再起動します |
| **アプリごとのログ集約** | ローテーション、保持ポリシー、構造化クエリに対応します（`omnitron logs api -f -g error -l warn`） |
| **状態の永続化** | 選択されたリリースや管理者による停止状態は、デーモンの再起動後も保持されます。[スタック管理](../omnitron/cli.md#stack-management) |
| **暗号化シークレットストア** | 保存時暗号化を備えた `omnitron secret set/get/list/delete` を提供します |
| **バックアップサービス** | マネージドデータベース向けの `omnitron backup create/restore` を提供します |
| **デプロイメントワークフロー** | 登録済みスタックに対する[リリースのプレビューと検証](../deployment/index.md#preview-the-change)を行います |
| **CI/CD パイプライン** | ファーストクラスのパイプライン定義と実行機能を提供します |
| **Kubernetes 連携** | 同じ CLI から `omnitron k8s pods/deploy scale` を実行できます |
| **ノードインベントリ + ヘルスモニター** | SSH ベースのヘルスチェックと 90 日間の稼働率バーを提供します |
| **AI エージェント向け MCP サーバー** | `omnitron kb mcp` により、60 個の型付きツール（デーモンツール 49 個 + KB ツール 11 個）をエージェントに公開します |
| **ナレッジベース** | コードベースに対する全文検索とセマンティック検索のハイブリッド検索を提供します |
| **API ゲートウェイ** | Lua メンテナンスモードを備えたオプションの OpenResty ゲートウェイを提供します |
| **Tor Hidden Services** | オペレーター向けインターフェースのオプションの `.onion` 公開に対応します |

Omnitron は「おまけ付きの Titan」ではなく、ランタイム基盤として Titan を*利用している*独立したプラットフォームです。

## Omnitron が必要なケース {#when-you-need-omnitron}

次の条件の**いずれか**に該当する場合は、Omnitron の導入を検討してください：

- **2 つ以上の Titan アプリ**をまとめて起動、停止、調査したい場合。
- **マルチ環境** — コンテナオーケストレーションを使わずに、同一ホスト上で dev / staging / prod スタックを運用したい場合。
- **マルチノードフリート** — 単一のオペレーター画面から複数マシン上のアプリを協調運用したい場合。
- **Web コンソール** — CLI だけでなく運用用の UI が必要な場合。
- **宣言的インフラ** — `omnitronConfig: { database: true, redis: true, s3: true }` と記述するだけで、プロビジョニングを意識せずに済ませたい場合。
- **AI エージェント連携** — `omnitron kb mcp` を使ってエージェントにプラットフォームを操作させたい場合。
- **オペレーターレベルの RBAC** — アプリ側のユーザー認証に加えて、3 つのロール（viewer / operator / admin）による権限管理が必要な場合。

## Omnitron が不要なケース {#when-you-dont}

次のケースでは Omnitron は**オーバースペック**になります：

- **単一の Titan アプリ**を 1 台のサーバーで動かす場合 — `node dist/main.js` で十分です。
- **すでにコンテナ化されている場合** — Docker Compose / Kubernetes / Fly をプロセス監視基盤として使っているなら、Omnitron の監視機能と重複します。Titan アプリをコンテナ内で直接実行してください。
- **エッジ / サーバーレス** — Cloudflare Workers、Deno Deploy、AWS Lambda など。Omnitron デーモンは Node と Unix ソケットを前提としているため、これらのランタイムには適合しません。
- **単一目的のマイクロサービス** — 1 チーム、1 サービス、1 デプロイの規模では、プラットフォームのオーバーヘッドに見合う効果が得られません。
- **小規模プロジェクト（2 アプリ以下、単一チーム）** — Titan と使い慣れたプロセスマネージャーの組み合わせの方がシンプルです。

## 移行パス {#migration-paths}

### Titan 単体から始める {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 後から Omnitron を追加する {#add-omnitron-later}

同じ Titan アプリを**コード変更なしで** Omnitron 配下で実行できます。エコシステム設定ファイルを追加するだけです：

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

次のコマンドで実行します：

```bash
omnitron up                      # starts daemon + api
```

Titan アプリのソースコード（`@Service`、`@Module`、`@Public`、ビジネスロジック、モジュールなど）は**一切変更されません**。同じ Netron エンドポイントがそのまま機能し、クライアントも修正なしで動作し続けます。

### 後から Omnitron を外す {#drop-omnitron-later}

逆方向の移行も同様に簡単です。`omnitron up` を `node dist/main.js`（元の `main.ts` スタイルの起動処理を使用）またはコンテナオーケストレーターに置き換えるだけで、Titan はそのまま動作し続けます。

## コスト比較 {#cost-comparison}

| 観点 | Titan 単体 | Titan + Omnitron |
| ------- | ----------- | ---------------- |
| 実行時のバンドルサイズ | アプリあたり常駐 ~5–15 MB | + デーモン ~50 MB |
| 起動時間 | 数秒（モジュール数に依存） | + デーモン ~1–2 秒 |
| 運用者の学習コスト | Titan のドキュメントを読む | Titan + Omnitron CLI の両方を読む |
| 運用サーフェス | プロセスマネージャー + DB/Redis ホスティング | デーモン + 運用 UI |
| 開発時のホットリロード | `tsx watch` / `nodemon` | `omnitron up` に組み込み済み |
| ログ集約 | stdout → ログシッパー | 組み込みのリングバッファ + ローテーション |
| マルチアプリ監視 | お使いのコンテナオーケストレーター | 組み込み済み |
| 設定管理 | `omnitron.config.ts` は不要 | `omnitron.config.ts` でエコシステム全体を宣言 |

## 各ドキュメントが扱う範囲 {#what-the-docs-cover-for-each}

| セクション | レイヤー |
| ------- | ----- |
| [Titan 概要](../titan/overview.md) | Titan コア |
| [Titan モジュール](../titan/modules) | 公式モジュールパッケージ — すべて Omnitron なしで利用可能です |
| [フロントエンド / Netron](../frontend/netron) | ブラウザ側；バックエンドが Titan 単体でも Omnitron 管理下でも動作します |
| [Omnitron 概要](../omnitron/overview.md) | Omnitron 固有 |
| [Omnitron CLI](../omnitron/cli.md) | 75 以上のコマンド — Omnitron を使用する場合のみ関係します |
| [デプロイガイド](../deployment) | 両レイヤー — Titan 単体および Omnitron 管理下それぞれのインストール手順を解説します |
| [チュートリアル](../tutorial) | Titan で構築し、最後のステップで Docker Compose を使ってデプロイします。スタンドアロンのマイグレーションには `@omnitron-dev/omnitron/migration` を使用します（Omnitron デーモン不要） |

## 実測の目安 {#real-numbers}

小規模プロジェクト（Titan アプリ 1 つ、単一の Postgres、2 つの HTTP ルート）における参考ベースラインです（サイジングを行う際は、実際のワークロードとハードウェアで計測してください）：

| 構成 | メモリ使用量の目安 | 起動時間の目安 | 設定の行数 |
| ----- | -------------- | -------------------- | --------------- |
| Titan 単体、`node dist/main.js` | ~80 MB | ~1.5 秒 | ~15 行（`main.ts`） |
| Titan + Omnitron デーモン | ~130 MB（アプリ + デーモン） | ~2.5 秒 | + 20 行（`omnitron.config.ts` + `bootstrap.ts`） |

アプリが 1 つだけの場合はデーモンのオーバーヘッドが目立ちますが、1 台のホスト上で複数のアプリを動かす場合は、サービスごとに監視の仕組みを重複させる代わりに、1 つのデーモンがすべてのアプリをまとめて監視します。

## まとめ {#tldr}

**Titan はフレームワークです。おそらくこちらが必要です。**

**Omnitron はプラットフォームです。必要になるまでは、おそらく不要です。**

| 状況 | 推奨構成 |
| --------- | --- |
| Titan アプリが 1 つ | Titan 単体 + お好みのプロセスマネージャー |
| 1 つのリポジトリに 2〜5 個の Titan アプリ | Titan +（PM2 または Docker Compose または Omnitron） |
| マルチ環境 / マルチノード | Omnitron |
| 運用 UI + CLI + エージェント向け MCP が必要 | Omnitron |
| エッジ / サーバーレス | Titan 単体（Omnitron は適合しません） |
| 最大規模のスケール | Titan + Kubernetes（k8s 内での Omnitron 利用は任意） |

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — Titan の構成方法
- [設計原則](./principles.md) — 両レイヤーの背後にあるルール
- [他製品との比較](../comparison.md) — スタック全体と代替技術との比較
- [Omnitron 概要](../omnitron/overview.md) — Omnitron の導入を決めた場合
- [デプロイ](../deployment) — どちらの構成でも出荷するための手順
