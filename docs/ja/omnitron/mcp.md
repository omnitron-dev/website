---
sidebar_position: 15
id: "ja/omnitron/mcp"
slug: "/ja/docs/omnitron/mcp"
title: "MCP + ナレッジベース"
description: "Model Context Protocol を通じた AI エージェント統合 — ナレッジベースおよび管理ツール。"
locale: "ja"
canonicalId: "omnitron/mcp"
canonicalSha256: "e4752ccec6822a5d"
---

# MCP + ナレッジベース {#mcp-knowledge-base}

Omnitron には、AI エージェント（Claude、IDE アシスタント、CI ボット、コードレビューエージェントなど）に対して**2 つのサーフェス**を公開する Model Context Protocol サーバーが同梱されています。

1. **ナレッジベース** — コードベース全体に対するセマンティック検索および全文検索と、API サーフェス、モジュール、パターン、注意点（gotcha）への構造化されたアクセスを提供します。
2. **管理プレーン** — 実装済みの MCP ツールカタログを通じて、アプリ、インフラ、モニタリング、シークレット、バックアップ、デプロイ、パイプラインを操作できます。CLI 専用の操作は引き続き CLI 専用となります。

`apps/omnitron/src/mcp/` および `apps/omnitron/src/commands/kb.ts` に対して検証済みです。

現在の stdio 管理サーバーは、デーモン所有者の管理用 Unix ソケット経由で接続します。信頼されたローカルのエージェントホストでの使用のみに適しています。そのホスト内で表示ツールをフィルタリングすることは、サーバー側の委任には該当しません。マルチユーザー Console にエージェントを組み込む前に、[エージェントと委任操作](./agents.md) を参照してください。

## サーバーの起動 {#starting-the-server}

```bash
omnitron kb mcp
```

これだけです。サーバーは stdio（MCP ワイヤフォーマット）上で動作し、クライアントがストリームを閉じるまで実行を継続します。エージェントホストの設定では、通常次のように接続します。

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

| ツールグループ | 必須条件 | 利用不可時のメッセージ |
| ---------- | -------- | ---------------- |
| `kb.*` | KB がインデックス済み（`omnitron kb index`） | "Run `omnitron kb index` first" |
| `apps.*` | デーモンが稼働中 | "Run `omnitron up` to start the daemon" |
| `infra.*` | デーモンが稼働中 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | デーモンが稼働中 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | デーモンが稼働中 | （同上） |

依存関係が利用できない場合でも、対応するツール名は **UNAVAILABLE** スタブとして表示されたままになります。呼び出すと、デーモンの起動方法や KB のインデックス作成方法を説明するエラーが返されます。欠損データは空の成功結果として扱われることはありません。

## KB ツール {#kb-tools}

| ツール | 目的 |
| ---- | ------- |
| `kb.query` | コードナレッジに対するセマンティック＋全文ハイブリッド検索。自由形式の質問に適しています。 |
| `kb.get_api` | クラス / インターフェース / 型の API サーフェス — シグネチャ、デコレーター、メンバー、継承関係 |
| `kb.get_module` | モジュール情報：概要、仕様、依存先、依存元、注意点 |
| `kb.repo_map` | 圧縮されたアーキテクチャマップ（2〜5K トークン）。**把握の起点としてまずここから始めます。** |
| `kb.get_pattern` | コード例付きの単一の名前付き開発パターン |
| `kb.list_patterns` | 利用可能なすべてのパターン一覧 |
| `kb.get_gotchas` | 既知の落とし穴と重要な警告（馴染みのないコードを変更する前に必須） |
| `kb.search_symbols` | 名前または種類によるクラス / インターフェース / 型の検索 |
| `kb.dependencies` | モジュールの依存関係グラフ — 依存先および依存元 |
| `kb.index` | エージェントから（インクリメンタルまたはフル）再インデックスをトリガー |
| `kb.status` | インデックスの健全性、エントリ数、最終インデックス日時 |

エージェントは変更を加える前に、通常 `kb.repo_map`（全体把握）、次に `kb.query`（探索）、そして `kb.get_api`（シグネチャの確認）の順で使用します。

## 管理ツール — apps {#management-tools--apps}

| ツール | 効果 |
| ---- | ------ |
| `apps.list` | 管理対象アプリの一覧 |
| `apps.start` | 名前を指定してアプリを起動 |
| `apps.stop` | アプリを停止（グレースフル停止およびオプションの強制停止） |
| `apps.restart` | 停止＋起動 |
| `apps.status` | デーモン全体の概要 |
| `apps.logs` | ログの末尾取得（行数＋レベル＋grep） |
| `apps.scale` | `name` 内の明示的な `process` プールのインスタンス数を再起動まで `count` に変更 |
| `apps.inspect` | アプリの詳細な診断情報 |

`apps.scale` には、`name`、`process`、および正の整数 `count` の 3 つのフィールドすべてが必要です。変更対象となるのは宣言済みの既存プールのみであり、クラシックアプリケーションおよびシングルトンでは拒否されます。返される `ProcessInfoDto.processes` には、選択されたプールの観測サイズが格納されます。設定自体は変更されず、再起動すると初期サイズに戻り、その後オートスケーリングによってサイズが調整される場合があります。現在の所有者は `processPoolResize@1` をサポートしている必要があり、バックエンドのみの更新ではその所有者はアップグレードされません。RPC の結果が不明な場合は、リトライする前にプロセスを調査してください。

## 管理ツール — infra {#management-tools--infra}

| ツール | 効果 |
| ---- | ------ |
| `infra.status` | インフラ全体の状態：コンテナ、イメージ、ポート、ヘルス |
| `infra.containers` | 管理対象コンテナの一覧 |
| `infra.connection` | 論理サービスに対して解決されたホスト / ポート / 認証情報 |
| `infra.start` / `infra.stop` | 単一の管理対象コンテナを起動または停止 |
| `infra.logs` | 単一コンテナのログ末尾を取得 |
| `infra.log_stats` | ログ取り込みカウンター（保存数、ドロップ数、バッファ数） |

> `infra.psql` や `infra.redis` は存在しません。以前はどちらもここに記載されており、存在しない RPC を呼び出していましたが、任意の SQL 文や Redis コマンドを実行するサービスは存在せず、エージェントの対話相手から到達可能なそのようなサービスを追加するかどうかは、埋めるべきギャップではなく運用者が判断すべき事項です。ホスト上では `omnitron infra psql` を使用してください。その場合の影響範囲はコマンドを入力した本人のみに限定されます。
>
> プロビジョニング（`infra.up` / `infra.down`）も同様に CLI 専用です。スタック全体のコンテナを起動および停止する操作であり、デフォルトでエージェントに委ねるべきものではありません。

## 管理ツール — monitoring {#management-tools--monitoring}

| ツール | 効果 |
| ---- | ------ |
| `monitoring.snapshot` | 上限付きメトリクス、アラートサマリー、および取り込み欠損の証跡（部分的なソースは明示されます） |
| `metrics.series` | 明示的なアプリ/メトリクス名と上限付きの過去時間枠 |
| `alerts.active` | 確認応答（ack）せずに最大 100 件の発火中アラートを読み取り |
| `health.check` | 単一アプリのアクティブプローブ（`app` 省略時はプラットフォーム全体） |
| `metrics.get` | 集計メトリクススナップショット |
| `metrics.app` | アプリごとのメトリクス |
| `logs.query` | 保存済みログ。全文検索フィルターは `search`、`limit` / `offset` でページング |
| `logs.tail` | 最新のエントリを古い順に取得 — 準リアルタイム監視のポーリング用 |
| `logs.stats` | 保存済みレコードの正確な件数。大規模アーカイブをスキャンする可能性があるため、頻繁なポーリングは避けてください |

## 管理ツール — コントロールプレーン {#management-tools--control-plane}

| ツール | 効果 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | スタックのライフサイクル |
| `project.list` / `project.scan` / `project.apps` | プロジェクトレジストリ |
| `secret.list` / `secret.get` / `secret.set` | シークレット管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | データベースバックアップ |
| `deploy.history` | 保持されているレガシーのアプリ操作履歴。デプロイは明示的な `release` を指定して `stack.start` から行います |
| `fleet.status` / `fleet.summary` | フリートのノードと件数 |
| `k8s.pods` / `k8s.scale` | Kubernetes ポッドとスケーリング |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理者向け Xec オートメーション。`pipeline.run` および `pipeline.prepare` にはレビュー済み定義からの `expectedRevision` が必要です |

意図的に提供されていないものとして、`stack.create`（スタック作成は `omnitron stack create` で行い、誤るとインフラが孤立するため）、`deploy.build`、`cluster.status`、`fleet.health`、および 2 つの `webapp.*` ツールがあります — Console は背後にサービスを持たず、ローカルで Docker を実行する CLI コマンドによって管理されています。

登録済みの `tools/list` レスポンスをライブカタログとして使用してください。これはこのプロセスから利用可能なデーモンおよび KB サービスに依存します。型付きハンドラーは、すべての CLI コマンドにサービスエンドポイントがあると仮定するのではなく、既存の RPC メソッドを呼び出します。

制限、権限、およびキャンセル動作については、[上限付きモニタリング証跡](./observability.md#bounded-queries-and-agent-evidence) および [Xec オートメーション](./automation.md) を参照してください。

## KB インデックスのライフサイクル {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

インデックスは `~/.omnitron/kb.db`（SurrealKV）に保存されます。スキーマは以下のとおりです。

- **Symbols** — クラス、インターフェース、型、関数、列挙型
- **Modules** — 概要、依存関係、注意点を含むパッケージ
- **Patterns** — 標準的な開発レシピ
- **Gotchas** — モジュールごとの既知の落とし穴
- **Docs** — シンボルと並べてインデックス化される長文 Markdown

ハイブリッド検索では以下を組み合わせます。
- 名前とドキュメントに対する全文 BM25 検索
- 「自由形式の質問」向けのセマンティック埋め込み（利用可能な場合）

どちらのインデックスも `omnitron kb index` の実行中に更新されます。

## モノレポにおけるインデックス戦略 {#indexing-strategy-for-a-monorepo}

再インデックスはデフォルトでインクリメンタル（マニフェストキャッシュ利用）であるため、一連の編集後にそのまま `omnitron kb index` を実行するコストは低く抑えられます。pre-commit フックに組み込むか、公開サーフェスを変更した際に手動で実行してください。CI や本番環境の読み取り向けには、次のように実行します。

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

フル再インデックスはべき等であり、処理時間も有限です — 大規模なコードベースであっても通常数分で完了します。

環境変数 `OMNITRON_ROOT` はインデックス対象のルートディレクトリを指定します（デフォルトは `cwd`）。プロジェクトディレクトリの外部から MCP サーバーを実行する場合に便利です。

## ツールの作成（MCP の拡張） {#tool-authoring-extend-mcp}

ツールは `apps/omnitron/src/mcp/tool-groups/` 配下に配置されます。各グループはファクトリーをエクスポートします。

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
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
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

`kb mcp` コマンド（`apps/omnitron/src/commands/kb.ts`）に登録します。

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

ツール定義インターフェースは `IMcpToolDef`（`apps/omnitron/src/mcp/types.ts` 内）です。既存のグループファクトリー（`createKbTools`、`createAppsTools` など）はすべて、関連するクライアントやサービスを緩く型付けされた `any` として受け取ります。ハンドラーは生のオブジェクトまたは文字列を返します。`McpBridge` がそれを `JSON.stringify` して `{ content: [...] }` エンベロープでラップするため、自分でそのエンベロープを構築しないでください（二重エンコードされてしまいます）。

`description` フィールドは、**エージェントがそのツールを呼び出すかどうかを判断するために読む情報**です。具体的な内容を記述してください。

## エージェントが呼び出せるツールのベストプラクティス {#best-practices-for-agent-callable-tools}

- **アトミックな操作。** 1 つのツールにつき 1 つの結果にします — 「デプロイ＋スケール＋再起動」を 1 つのツールにまとめないでください。
- **可能な限りべき等に。** エージェントは一時的な失敗時にリトライを行うため、非べき等なツールは二重実行のバグを引き起こします。
- **厳格な入力スキーマ。** `required` および `enum` 制約を持つ JSON スキーマを使用することで、エージェントの失敗パターンを絞り込めます。
- **わかりやすいエラー。** ツールが失敗した場合は、エージェントが回復できるよう明確なメッセージを返します（例：「App not found. Available: api, worker, scheduler.」）。
- **参照してから書き込む（Read-then-write）パターン。** すべての `do` 操作に対して `list` / `status` を公開します — エージェントは実行前に確認を行います。
- **危険な副作用を制限。** 永続データを変更または上書きするツール（`backup.restore`、`stack.stop`）では、明示的な確認フラグやレビュー済みダイジェストを必須にしてください。

## 認証モデル {#auth-model}

MCP サーバーは**ローカル Unix ソケットの信頼を継承します**。`kb mcp` コマンドには接続フラグがなく、常に `~/.omnitron/daemon.sock` と通信するローカルデーモンクライアント（`createDaemonClient()`）を構築します。エージェントプロセスがそのソケットに到達できれば、管理者として実行されます（CLI と同じモデルです）。別の OS ユーザーとして実行される別プロセスは、別のデーモンおよび別のスコープに対応します。

> **現在、リモート/TCP の MCP トランスポートは存在しません。** `kb mcp` には `--daemon-url` や `--token` オプションがなく、サーバーをリモートデーモンに向けることはできません。リモートホストを操作するには、**そのホスト上で**（SSH セッション経由またはコンテナ内で）MCP サーバーを実行して現地のローカルソケットに到達させ、エージェントの OS レベルのアクセス範囲を適切に制限してください。

エージェントの権限は期待されるスコープに合わせてください。ローカルソケットへのアクセスは実質的に管理者権限となるため、最も強力な制御手段は、MCP サーバーを**どこで**実行し、**どの**ホストのデーモンに到達できるようにするかです。

## 一般的なエージェントワークフロー {#common-agent-workflows}

### 「Xは何をしますか？」 {#what-does-x-do}

1. `kb.repo_map` → 全体像の把握
2. `kb.query "X"` → 関連エントリの検索
3. `kb.get_api "X"` または `kb.get_module "X"` → 詳細の取得
4. エージェントが結果に基づいて回答

### 「プラットフォームは正常ですか？」 {#is-the-platform-healthy}

1. `apps.status` → デーモン概要
2. `health.check` → 複合ヘルスチェック
3. `metrics.get` → CPU/メモリの集計値
4. `apps.logs` → 最近のエラーのフィルタリング
5. エージェントが要約

### 「失敗しているデプロイを修正して」 {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（および稼働中スタックの状態には `stack.status`） → 失敗内容の特定
2. `apps.logs <appName> --level error --grep deploy` → コンテキストの確認
3. `kb.get_gotchas <appName>` → 既知の問題の確認
4. `apps.inspect <appName>` → 稼働状態の確認
5. エージェントが修正案を提示し、オペレーターが確認

### 「新しいアプリのひな形を作成して」 {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 標準的なひな形
2. `kb.get_module "<related-app>"` → 類似の例
3. エージェントがファイルを生成し、オペレーターがレビュー

## コストとレイテンシ {#cost-and-latency}

- デーモンへの**ツール呼び出し**は実質的に無料です（UnixソケットRPC）。
- セマンティック検索を伴う **KBクエリ**は埋め込みモデルをロードするため、コールドスタート時に1〜2秒かかりますが、以降のクエリは1秒未満で完了します。
- **MCPサーバー自体**は軽量です（常駐メモリは約50〜100 MB）。

エージェントセッションの常駐コンパニオンとして実行してください。プロンプトごとに再起動すると、顕著なレイテンシが発生します。

## アンチパターン {#anti-patterns}

- よく考えずに**本番デーモンソケットの隣でMCPサーバーを実行すること**。ローカルソケットへのアクセスは管理者権限と同等です。現在MCPサーフェスにはトークンごとのロールスコープ設定がないため、サーバーは開発・ステージングホストに配置するか、破壊的なツールをオペレーターの確認必須にしてください。
- MCPベースのコードレビューの前にCIで **`kb index` をスキップすること**。KBが古いと、エージェントが自信満々に誤った回答をする原因になります。
- **複数のアクションをアトミックに実行するツール**。エージェントは部分的な成功をリトライできず、デーモンが中途半端に適用された状態になってしまいます。
- **事前に一覧を取得せずに変更を行うツール**。エージェントは、操作前に現在の状態を確認できるほうが適切に動作します。
- **汎用的な「SQL実行」/「コマンド実行」ツール**。影響範囲が広すぎ、監査が難しく、エージェントにとっても正しく使うのが困難です。ドメイン特化型の狭いツールの方が優れています。

## 関連項目 {#see-also}

- [CLI / ナレッジベース](./cli.md#knowledge-base-mcp)
- [設定](./configuration.md) — デーモン設定
- [デーモン / 認証フロー](./daemon.md#auth-flow) — ローカルUnixソケットの信頼モデル
- [ベストプラクティス](./best-practices.md)
