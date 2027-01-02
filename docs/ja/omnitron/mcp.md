---
sidebar_position: 15
id: "ja/omnitron/mcp"
slug: "/ja/docs/omnitron/mcp"
title: "MCP + ナレッジベース"
description: "Model Context Protocol を介した AI エージェント連携 — ナレッジベース + 管理ツール。"
locale: "ja"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + ナレッジベース {#mcp-knowledge-base}

Omnitron には、AI エージェント（Claude、IDE アシスタント、CI ボット、コードレビューエージェントなど）に対して**2 つのサーフェス**を公開する Model Context Protocol サーバーが同梱されています。

1. **ナレッジベース** — コードベース全体に対するセマンティック検索と全文検索に加え、API サーフェス、モジュール、パターン、および注意点（gotcha）への構造化アクセスを提供します。
2. **管理プレーン** — 実装済みの MCP ツールカタログを通じて、アプリ、インフラ、監視、シークレット、バックアップ、デプロイ、およびパイプラインを操作します。CLI 専用の操作は引き続き CLI 専用となります。

`apps/omnitron/src/mcp/` および `apps/omnitron/src/commands/kb.ts` に対して検証済みです。

現在の stdio 管理サーバーは、デーモン所有者の管理用 Unix ソケット経由で接続します。信頼されたローカルのエージェントホストでの使用にのみ適しています。そのホスト側で表示されるツールをフィルタリングすることは、サーバー側の委任にはなりません。マルチユーザーのコンソールにエージェントを組み込む前に、[エージェントと委任操作](./agents.md)を参照してください。

## サーバーの起動 {#starting-the-server}

```bash
omnitron kb mcp
```

これだけです。サーバーは stdio（MCP ワイヤフォーマット）上で動作し、クライアントがストリームを閉じるまで稼働し続けます。エージェントホストの設定では、通常次のように接続します。

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

正確な設定方法はホスト（Claude Desktop、IDE プラグイン、カスタムエージェントなど）によって異なります。

## エージェントから見えるもの {#what-the-agent-sees}

利用可能な状態に応じて条件付きで登録される 2 つのサーフェスがあります。

| ツールグループ | 必須条件 | 利用不可の場合 |
| ---------- | -------- | ---------------- |
| `kb.*` | KB のインデックス作成済み（`omnitron kb index`） | 「先に `omnitron kb index` を実行してください」 |
| `apps.*` | デーモン稼働中 | 「デーモンを起動するために `omnitron up` を実行してください」 |
| `infra.*` | デーモン稼働中 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | デーモン稼働中 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | デーモン稼働中 | （同上） |

依存先が利用できない場合でも、該当するツール名は **UNAVAILABLE** スタブとして表示されたままになります。これらを呼び出すと、デーモンの起動方法や KB のインデックス作成方法を説明するエラーが返されます。欠損したデータが「成功した空の結果」として扱われることはありません。

## KB ツール {#kb-tools}

| ツール | 目的 |
| ---- | ------- |
| `kb.query` | コードナレッジに対するセマンティック + 全文のハイブリッド検索。自由形式の質問向け。 |
| `kb.get_api` | クラス / インターフェース / 型の API サーフェス（シグネチャ、デコレーター、メンバー、継承関係） |
| `kb.get_module` | モジュール情報：概要、仕様、依存先、被依存先、注意点（gotcha） |
| `kb.repo_map` | 圧縮されたアーキテクチャマップ（2〜5K トークン）。**全体像の把握はここから始めてください。** |
| `kb.get_pattern` | コード例付きの指定された開発パターンを 1 件取得 |
| `kb.list_patterns` | 利用可能なすべてのパターン |
| `kb.get_gotchas` | 既知の落とし穴と重要な警告（不慣れなコードを変更する前に必須） |
| `kb.search_symbols` | 名前や種別によるクラス / インターフェース / 型の検索 |
| `kb.dependencies` | モジュールの依存関係グラフ（依存先 + 被依存先） |
| `kb.index` | エージェントから（増分または完全な）再インデックスをトリガー |
| `kb.status` | インデックスの健全性とエントリ数 |

エージェントは通常、変更を加える前にまず `kb.repo_map`（状況把握）を実行し、次に `kb.query`（探索）、その後に `kb.get_api`（シグネチャの確認）を実行します。

## 管理ツール — アプリ {#management-tools--apps}

| ツール | 効果 |
| ---- | ------ |
| `apps.list` | 管理対象アプリの一覧 |
| `apps.start` | 名前を指定してアプリを起動 |
| `apps.stop` | アプリを停止（グレースフル停止 + 任意の強制停止） |
| `apps.restart` | 停止 + 起動 |
| `apps.status` | デーモン全体の概要 |
| `apps.logs` | ログの末尾表示（行数 + レベル + grep） |
| `apps.scale` | `name` 内の明示的な `process` プールを、再起動まで `count` インスタンスにリサイズ |
| `apps.inspect` | アプリの詳細診断 |

`apps.scale` には `name`、`process`、および正の整数 `count` の 3 つのフィールドすべてが必要です。変更対象は宣言済みの既存プールのみであり、クラシックアプリケーションおよびシングルトンでは拒否されます。返される `ProcessInfoDto.processes` には、選択されたプールの観測サイズが含まれます。設定自体は変更されず、再起動すると初期サイズに戻り、その後は自動スケーリングによって調整される場合があります。現在の所有者は `processPoolResize@1` をサポートしている必要があり、バックエンドのみの更新ではその所有者はアップグレードされません。RPC の結果が不明な場合は、再試行する前にプロセスを調査してください。

## 管理ツール — インフラ {#management-tools--infra}

| ツール | 効果 |
| ---- | ------ |
| `infra.status` | インフラストラクチャの全体状態：コンテナ、イメージ、ポート、ヘルス |
| `infra.containers` | 管理対象コンテナの一覧 |
| `infra.connection` | 論理サービス向けに解決されたホスト / ポート / 認証情報 |
| `infra.start` / `infra.stop` | 管理対象コンテナを 1 つ起動または停止 |
| `infra.logs` | コンテナ 1 つのログを末尾表示 |
| `infra.log_stats` | ログ取り込みカウンタ（保存済み、ドロップ済み、バッファ済み） |

> `infra.psql` や `infra.redis` は存在しません。以前はどちらもここに記載されており、存在しない RPC を呼び出していましたが、任意の SQL 文や Redis コマンドを実行するサービスは存在しません。また、エージェントの対話相手から到達可能なそうしたサービスを追加するかどうかは、埋めるべきギャップではなく運用者が判断すべき事項です。影響範囲がコマンドを入力する本人に限定されるホスト上で `omnitron infra psql` を使用してください。
>
> プロビジョニング（`infra.up` / `infra.down`）も同様に CLI 専用です。これはスタック全体のコンテナを起動および停止するため、デフォルトでエージェントに委ねるべき操作ではありません。

## 管理ツール — 監視 {#management-tools--monitoring}

| ツール | 効果 |
| ---- | ------ |
| `monitoring.snapshot` | 範囲指定されたメトリクス、アラート概要、および取り込み欠損のエビデンス。部分的なソースは明示されます |
| `metrics.series` | 明示的なアプリ名・メトリクス名と範囲指定された過去ウィンドウ |
| `alerts.active` | 発火中のアラートを承認（acknowledge）せずに最大 100 件まで読み取り |
| `health.check` | 1 つのアプリに対するアクティブプローブ、`app` 省略時はプラットフォーム全体 |
| `metrics.get` | 集計メトリクスのスナップショット |
| `metrics.app` | アプリごとのメトリクス |
| `logs.query` | 保存済みログ。全文フィルタは `search`、ページングは `limit` / `offset` |
| `logs.tail` | 最新のエントリを古い順で取得 — ニアリアルタイム取得のためのポーリング向け |
| `logs.stats` | 保存済みレコードの正確な件数。大規模アーカイブをスキャンする可能性があるため、頻繁なポーリングは避けてください |

## 管理ツール — コントロールプレーン {#management-tools--control-plane}

| ツール | 効果 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | スタックのライフサイクル |
| `project.list` / `project.scan` / `project.apps` | プロジェクトレジストリ |
| `secret.list` / `secret.get` / `secret.set` | シークレット管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | データベースバックアップ |
| `deploy.history` | 保持されているレガシーなアプリ操作履歴。デプロイは明示的な `release` を指定して `stack.start` から実行してください |
| `fleet.status` / `fleet.summary` | フリートノードと台数 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod + スケーリング |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理者向け Xec 自動化。`pipeline.run` と `pipeline.prepare` には、レビュー済み定義の `expectedRevision` が必要です |

意図的に提供されていないツールもあります。`stack.create`（スタックの作成は `omnitron stack create` で行い、誤るとインフラが孤立状態になります）、`deploy.build`、`cluster.status`、`fleet.health`、および 2 つの `webapp.*` ツールです。コンソールはローカルで Docker を実行する CLI コマンドによって管理されており、背後にサービスが存在しないためです。

ライブカタログとしては、登録された `tools/list` のレスポンスを使用してください。これは、このプロセスで利用可能なデーモンおよび KB サービスに依存します。型付きハンドラは、すべての CLI コマンドにサービスエンドポイントがあると仮定するのではなく、既存の RPC メソッドを呼び出します。

上限、権限、およびキャンセルの挙動については、[範囲指定された監視エビデンス](./observability.md#bounded-queries-and-agent-evidence)および [Xec 自動化](./automation.md)を参照してください。

## KB インデックスのライフサイクル {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

インデックスは `~/.omnitron/kb.db`（SurrealKV）に保存されます。スキーマ構成は以下のとおりです。

- **Symbols** — クラス、インターフェース、型、関数、列挙型（enum）
- **Modules** — 概要、依存関係、注意点を含むパッケージ情報
- **Patterns** — 標準的な開発レシピ
- **Gotchas** — モジュールごとの既知の落とし穴
- **Docs** — シンボルとあわせてインデックス化される長文 Markdown ドキュメント

ハイブリッド検索では以下を組み合わせます。
- 名前とドキュメントに対する全文 BM25 検索
- 「自由形式の質問」向けのセマンティック埋め込み検索（利用可能な場合）

どちらのインデックスも `omnitron kb index` の実行中に更新されます。

## モノレポ向けインデックス戦略 {#indexing-strategy-for-a-monorepo}

再インデックスはデフォルトで増分処理（マニフェストキャッシュ利用）となるため、一連の編集後にそのまま `omnitron kb index` を実行してもコストは低く抑えられます。pre-commit フックに組み込むか、公開サーフェスを変更した際に手動で実行してください。CI や本番環境の読み取り向けには次のように実行します。

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

完全再インデックスはべき等であり、処理時間も有界です。大規模なコードベースであっても通常は数分で完了します。

環境変数 `OMNITRON_ROOT` でインデックス対象のルートディレクトリを指定します（デフォルトは `cwd`）。プロジェクトディレクトリの外から MCP サーバーを実行する場合に便利です。

## ツールの作成（MCP の拡張） {#tool-authoring-extend-mcp}

ツールは `apps/omnitron/src/mcp/tool-groups/` 配下に配置されます。各グループはファクトリ関数をエクスポートします。

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

`kb mcp` コマンド（`apps/omnitron/src/commands/kb.ts`）に登録します。

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

ツール定義インターフェースは `IMcpToolDef`（`apps/omnitron/src/mcp/types.ts` 内）です。デーモンのツールグループファクトリ（`createAppsTools`、`createInfraTools`、`createMonitoringTools`、`createManagementTools`）は型付きの `DaemonClient` を受け取り、`await client.service<T>(serviceName)` 経由で対象の RPC サービスを解決します（`createKbTools` のみ緩やかに型付けされた `kbService: any` を受け取ります）。ハンドラは生のオブジェクトまたは文字列を返します。`McpBridge` がそれを `JSON.stringify` して `{ content: [...] }` エンベロープでラップするため、自前でエンベロープを構築しないでください（二重エンコードの原因になります）。

`description` フィールドは、**エージェントがそのツールを呼び出すかどうかを判断するために読む情報**です。具体的に記述してください。

## エージェントから呼び出し可能なツールのベストプラクティス {#best-practices-for-agent-callable-tools}

- **アトミックな操作。** 1 ツールにつき 1 つの結果とし、「デプロイ + スケール + 再起動」を 1 つのツールにまとめないでください。
- **可能な限りべき等にする。** エージェントは一時的な失敗時に再試行するため、べき等でないツールは二重実行のバグを引き起こします。
- **厳格な入力スキーマ。** `required` や `enum` 制約を備えた JSON スキーマを使用することで、エージェントの失敗パターンを絞り込めます。
- **わかりやすいエラー。** ツールの失敗時には、エージェントがリカバリできるよう明確なメッセージを返してください（例：「App not found. Available: api, worker, scheduler.」）。
- **読み取り後の書き込みパターン。** すべての実行系操作（`do`）に対して `list` / `status` を公開してください。エージェントは実行前に状態を確認します。
- **危険な副作用を制限する。** 永続データを変更または上書きするツール（`backup.restore`、`stack.stop`）では、明示的な確認フラグまたはレビュー済みダイジェストの指定を必須にしてください。

## 認証モデル {#auth-model}

MCP サーバーは**ローカル Unix ソケットの信頼モデルを継承**します。`kb mcp` コマンドは接続フラグを受け取らず、常に `~/.omnitron/daemon.sock` と通信するローカルデーモンクライアント（`createDaemonClient()`）を構築します。エージェントプロセスがそのソケットに到達できる場合、管理者として実行されます（CLI と同じモデルです）。別の OS ユーザーとして実行される別プロセスは、別のデーモンおよび別のスコープに対応します。

> **現時点ではリモート / TCP 経由の MCP トランスポートはありません。** `kb mcp` には `--daemon-url` や `--token` オプションがなく、サーバーからリモートデーモンを指定することはできません。リモートホストを操作するには、（SSH セッション経由またはそのコンテナ内で）**そのホスト上で** MCP サーバーを起動して現地側のローカルソケットに接続させ、それに応じてエージェントの OS レベルのアクセス範囲を制限してください。

エージェントの権限は想定されるスコープに合わせてください。ローカルソケットへのアクセスは事実上管理者権限に等しいため、最も強力な制御手段は、MCP サーバーを*どこで*実行するか、そして*どの*ホストのデーモンに到達できるかを管理することです。

## 一般的なエージェントのワークフロー {#common-agent-workflows}

### 「X は何をするのか？」 {#what-does-x-do}

1. `kb.repo_map` → 全体像の把握
2. `kb.query "X"` → 関連エントリの検索
3. `kb.get_api "X"` または `kb.get_module "X"` → 詳細の取得
4. エージェントが結果に基づいて回答します

### 「プラットフォームは正常か？」 {#is-the-platform-healthy}

1. `apps.status` → デーモン全体の概要
2. `health.check` → 複合的なヘルスチェック
3. `metrics.get` → CPU・メモリの集計値
4. `apps.logs` → 直近のエラーフィルタリング
5. エージェントが要約します

### 「失敗しているデプロイを修正して」 {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（およびライブスタックの状態確認用 `stack.status`）→ 失敗箇所の特定
2. `apps.logs <appName> --level error --grep deploy` → コンテキストの確認
3. `kb.get_gotchas <appName>` → 既知の問題の確認
4. `apps.inspect <appName>` → ライブ状態の検査
5. エージェントが修正案を提示し、オペレーターが確認します

### 「新しいアプリをスキャフォールドして」 {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 標準スキャフォールドの取得
2. `kb.get_module "<related-app>"` → 類似例の参照
3. エージェントがファイルを生成し、オペレーターがレビューします

## コストとレイテンシ {#cost-and-latency}

- デーモンへの **ツール呼び出し** は実質的に無料です（Unix ソケット RPC）。
- セマンティック検索を伴う **KB クエリ** では埋め込みモデルがロードされるため、コールドスタート時に 1〜2 秒加算されますが、それ以降のクエリは 1 秒未満で完了します。
- **MCP サーバー自体** は軽量です（常駐メモリ約 50〜100 MB）。

エージェントセッションに付随する常駐プロセスとして実行してください。プロンプトごとに再起動すると、顕著なレイテンシが発生します。

## アンチパターン {#anti-patterns}

- 十分に検討せずに **本番デーモンのソケットの隣で MCP サーバーを実行すること**。ローカルソケットへのアクセスは管理者権限と同等です。現在 MCP サーフェスにはトークン単位のロールスコープが存在しないため、サーバーは開発・ステージングホスト上に限定するか、破壊的なツールの実行にはオペレーターの確認を必須にしてください。
- MCP ベースのコードレビュー前に CI で **`kb index` をスキップすること**。KB が古いと、エージェントは誤った内容を確信を持って回答してしまいます。
- **複数のアクションをアトミックに実行するツール。** 部分的な成功に対してエージェントがリトライできず、デーモンが中途半端に適用された状態で残ってしまいます。
- **事前の一覧確認なしに変更を行うツール。** エージェントは、操作前に現在の状態を確認できるほうが適切に動作します。
- **汎用的な「SQL 実行」や「コマンド実行」ツール。** 影響範囲が広く、監査が困難で、エージェントにとっても正しく使いづらいものです。範囲を絞ったドメイン固有のツールのほうが優れています。

## 関連項目 {#see-also}

- [CLI / ナレッジベース](./cli.md#knowledge-base-mcp)
- [設定](./configuration.md) — デーモン設定
- [デーモン / 認証フロー](./daemon.md#auth-flow) — ローカル Unix ソケットの信頼モデル
- [ベストプラクティス](./best-practices.md)
