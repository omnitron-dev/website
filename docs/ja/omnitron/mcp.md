---
sidebar_position: 15
id: "ja/omnitron/mcp"
slug: "/ja/docs/omnitron/mcp"
title: "MCP + ナレッジベース"
description: "Model Context Protocol による AI エージェント統合 — kb および管理ツール。"
locale: "ja"
canonicalId: "omnitron/mcp"
canonicalSha256: "7a96ace1f055a34c"
---

# MCP + ナレッジベース {#mcp-knowledge-base}

Omnitron には、AI エージェント（Claude、IDE アシスタント、CI ボット、コードレビューエージェントなど）に対して **2 つのサーフェス** を公開する Model Context Protocol サーバーが同梱されています。

1. **ナレッジベース** — コードベース全体に対するセマンティック検索および全文検索、さらに API サーフェス、モジュール、パターン、注意点（gotchas）への構造化アクセスを提供します。
2. **管理プレーン** — 実装された MCP ツールカタログを通じて、アプリ、インフラ、監視、シークレット、バックアップ、デプロイ、パイプラインを操作します。CLI 専用操作は引き続き CLI 専用です。

`apps/omnitron/src/mcp/` および `apps/omnitron/src/commands/kb.ts` に基づいて検証されています。

現在の stdio 管理サーバーは、デーモン所有者の管理用 Unix ソケット経由で接続します。信頼されたローカルエージェントホストでのみ使用してください。そのホストで表示ツールをフィルタリングしても、サーバー側の委任にはなりません。マルチユーザー Console にエージェントを組み込む前に、[エージェントと委任操作](./agents.md) を参照してください。

## サーバーの起動 {#starting-the-server}

```bash
omnitron kb mcp
```

これだけです。サーバーは stdio（MCP ワイヤフォーマット）上で動作し、クライアントがストリームを閉じるまで実行し続けます。エージェントホストの設定では通常、次のように接続します。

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

正確な設定はホスト（Claude Desktop、IDE プラグイン、カスタムエージェント）によって異なります。

## エージェントから見えるもの {#what-the-agent-sees}

利用可能な状態に応じて条件付きで登録される 2 つのサーフェスがあります。

| ツールグループ | 必要な条件 | 利用不可の場合 |
| ---------- | -------- | ---------------- |
| `kb.*` | KB がインデックス済み（`omnitron kb index`） | "Run `omnitron kb index` first" |
| `apps.*` | デーモンが実行中 | "Run `omnitron up` to start the daemon" |
| `infra.*` | デーモンが実行中 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | デーモンが実行中 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | デーモンが実行中 | （同上） |

依存関係が利用できない場合、対応するツール名は **UNAVAILABLE** スタブとして表示されたままになります。呼び出すと、デーモンの起動方法や KB のインデックス作成方法を説明するエラーが返されます。データ不足が成功時の空の結果として返されることはありません。

## KB ツール {#kb-tools}

| ツール | 用途 |
| ---- | ------- |
| `kb.query` | コードナレッジに対するセマンティック＋全文のハイブリッド検索。自由形式の質問向け。 |
| `kb.get_api` | クラス / インターフェース / 型の API サーフェス — シグネチャ、デコレーター、メンバー、継承関係 |
| `kb.get_module` | モジュール情報：概要、仕様、依存先、被依存先、注意点 |
| `kb.repo_map` | 圧縮されたアーキテクチャマップ（2〜5K トークン）。**状況把握にはまずここから始めてください。** |
| `kb.get_pattern` | コード付きの特定の名前付き開発パターン 1 件 |
| `kb.list_patterns` | 利用可能なすべてのパターン |
| `kb.get_gotchas` | 既知の落とし穴と重要な警告（不慣れなコードを変更する前に必須） |
| `kb.search_symbols` | 名前または種類によるクラス / インターフェース / 型の検索 |
| `kb.dependencies` | モジュールの依存関係グラフ — 依存先 + 被依存先 |
| `kb.index` | エージェントから（インクリメンタルまたはフルの）再インデックスをトリガー |
| `kb.status` | インデックスの健全性とエントリ数 |

通常、エージェントは変更を加える前に、まず `kb.repo_map`（状況把握）、次に `kb.query`（検索）、そして `kb.get_api`（シグネチャの確認）の順に進めます。

## 管理ツール — apps {#management-tools--apps}

| ツール | 効果 |
| ---- | ------ |
| `apps.list` | 管理対象アプリのインベントリ |
| `apps.start` | 名前を指定してアプリを起動 |
| `apps.stop` | アプリを停止（グレースフル + オプションで強制停止） |
| `apps.restart` | 停止 + 起動 |
| `apps.status` | デーモン全体の概要 |
| `apps.logs` | ログの末尾取得（行数 + レベル + grep） |
| `apps.scale` | 再起動まで、`name` 内の明示的な `process` プールを `count` インスタンスにリサイズ |
| `apps.inspect` | アプリの詳細診断 |

`apps.scale` には `name`、`process`、および正の整数 `count` の 3 つのフィールドすべてが必要です。変更対象は既存の宣言済みプールのみであり、クラシックアプリケーションおよびシングルトンでは拒否されます。返される `ProcessInfoDto.processes` には、選択したプールの観測されたサイズが含まれます。設定自体は変更されず、再起動すると初期サイズに戻り、その後に自動スケーリングによって調整される場合があります。現在のオーナーは `processPoolResize@1` をサポートしている必要があり、バックエンドのみの更新ではそのオーナーはアップグレードされません。RPC の結果が不明な場合は、リトライする前にプロセスを調査してください。

## 管理ツール — infra {#management-tools--infra}

| ツール | 効果 |
| ---- | ------ |
| `infra.status` | インフラストラクチャ全体の状態：コンテナ、イメージ、ポート、ヘルス |
| `infra.containers` | 管理対象コンテナのインベントリ |
| `infra.connection` | 論理サービス用に解決されたホスト / ポート / 認証情報 |
| `infra.start` / `infra.stop` | 管理対象コンテナ 1 つを起動または停止 |
| `infra.logs` | コンテナ 1 つのログを末尾から取得 |
| `infra.log_stats` | ログ取り込みカウンター（保存済み、ドロップ済み、バッファ中） |

> `infra.psql` や `infra.redis` は存在しません。以前は両方がここに記載されており、どちらも存在しない RPC を呼び出していました。任意の SQL 文や Redis コマンドを実行するサービスは存在せず、エージェントの対話相手から到達可能なそのようなサービスを追加するかどうかは、埋めるべきギャップではなく運用者が判断すべき事項です。ホスト上で影響範囲がコマンド入力者本人に限定される `omnitron infra psql` を使用してください。
>
> プロビジョニング（`infra.up` / `infra.down`）も同様に CLI 専用です。スタック全体のコンテナを起動・停止するため、デフォルトでエージェントに渡すものではありません。

## 管理ツール — monitoring {#management-tools--monitoring}

| ツール | 効果 |
| ---- | ------ |
| `monitoring.snapshot` | 上限付きのメトリクス、アラートサマリー、取り込み損失エビデンス。部分的なソースは明示されます |
| `metrics.series` | 明示的なアプリ / メトリクス名と上限付きの履歴ウィンドウ |
| `alerts.active` | 発火中のアラートを承認せずに最大 100 件読み取り |
| `health.check` | 1 つのアプリのアクティブプローブ、または `app` 省略時はプラットフォーム全体 |
| `metrics.get` | 集計メトリクススナップショット |
| `metrics.app` | アプリごとのメトリクス |
| `logs.query` | 保存済みログ。全文検索フィルターは `search`、`limit` / `offset` でページング |
| `logs.tail` | 最新のエントリを古い順に取得 — 準リアルタイム監視向けのポーリング用 |
| `logs.stats` | 保存済みレコード数の正確なカウント。大規模アーカイブをスキャンする可能性があるため、頻繁なポーリングは避けてください |

## 管理ツール — コントロールプレーン {#management-tools--control-plane}

| ツール | 効果 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | スタックのライフサイクル |
| `project.list` / `project.scan` / `project.apps` | プロジェクトレジストリ |
| `secret.list` / `secret.get` / `secret.set` | シークレット管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | データベースバックアップ |
| `deploy.history` | 保持されているレガシーなアプリ操作レコード。デプロイは明示的な `release` を指定した `stack.start` で実行します |
| `fleet.status` / `fleet.summary` | フリートノードとカウント |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod + スケーリング |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理者向け Xec オートメーション。`pipeline.run` および `pipeline.prepare` には、レビュー済み定義からの `expectedRevision` が必要です |

意図的に提供されていないもの：`stack.create`（スタック作成は `omnitron stack create` で行い、誤るとインフラが取り残された状態になります）、`deploy.build`、`cluster.status`、`fleet.health`、および 2 つの `webapp.*` ツール — コンソールはローカルで Docker を実行する CLI コマンドによって管理されており、背後にサービスが存在しないためです。

ライブカタログとしては、登録された `tools/list` のレスポンスを使用してください。これは、このプロセスが利用可能なデーモンおよび KB サービスに依存します。型付きハンドラーは、すべての CLI コマンドにサービスエンドポイントがあると仮定するのではなく、既存の RPC メソッドを呼び出します。

制限事項、権限、キャンセル動作については、[上限付き監視エビデンス](./observability.md#bounded-queries-and-agent-evidence) および [Xec オートメーション](./automation.md) を参照してください。

## KB インデックスのライフサイクル {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

インデックスは `~/.omnitron/kb.db`（SurrealKV）に保存されます。スキーマ：

- **Symbols** — クラス、インターフェース、型、関数、列挙型
- **Modules** — 概要、依存関係、注意点を含むパッケージ
- **Patterns** — 標準的な開発レシピ
- **Gotchas** — モジュールごとの既知の落とし穴
- **Docs** — シンボルと並べてインデックス化された長文 Markdown

ハイブリッド検索では以下を組み合わせます：
- 名前 + ドキュメントに対する全文 BM25 検索
- 「自由形式の質問」向けのセマンティック埋め込み（利用可能な場合）

どちらのインデックスも `omnitron kb index` の実行中に更新されます。

## モノレポ向けインデックス作成戦略 {#indexing-strategy-for-a-monorepo}

再インデックスはデフォルトでインクリメンタル（マニフェストキャッシュ済み）であるため、一連の編集後に単純な `omnitron kb index` を実行するコストは低く抑えられます。pre-commit フックに組み込むか、パブリックサーフェスを変更したときに手動で実行してください。CI や本番環境での読み取り向けには以下を使用します：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

フル再インデックスは冪等かつ上限が定められており、大規模なコードベースであっても通常は数分で完了します。

`OMNITRON_ROOT` 環境変数でインデックス対象のルートを指定します（デフォルトは `cwd`）。プロジェクトディレクトリの外部から MCP サーバーを実行する場合に便利です。

## ツールの作成（MCP の拡張） {#tool-authoring-extend-mcp}

ツールは `apps/omnitron/src/mcp/tool-groups/` 配下に配置されます。各グループはファクトリをエクスポートします：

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

`kb mcp` コマンド（`apps/omnitron/src/commands/kb.ts`）に登録します：

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

ツール定義のインターフェースは `IMcpToolDef`（`apps/omnitron/src/mcp/types.ts` 内）です。既存のグループファクトリ（`createKbTools`、`createAppsTools` など）はすべて、関連するクライアントやサービスを緩やかに型付けされた `any` として受け取ります。ハンドラーは生のオブジェクトまたは文字列を返します。`McpBridge` がそれを `JSON.stringify` し、`{ content: [...] }` エンベロープでラップするため、自分でそのエンベロープを構築しないでください（二重エンコードになってしまいます）。

`description` フィールドは、**エージェントがそのツールを呼び出すかどうかを判断するために読む情報**です。具体的に記述してください。

## エージェントから呼び出し可能なツールのベストプラクティス {#best-practices-for-agent-callable-tools}

- **アトミックな操作。** 1 ツール、1 結果 — 「デプロイ + スケール + 再起動」を 1 つのツールにまとめないでください。
- **可能な限り冪等に。** エージェントは一時的な障害時にリトライするため、非冪等なツールは二重実行バグの原因になります。
- **厳格な入力スキーマ。** `required` や `enum` 制約を備えた JSON スキーマにより、エージェントの失敗モードを狭められます。
- **分かりやすいエラー。** ツールが失敗した場合は、エージェントが回復できるよう明確なメッセージを返してください（例：`"App not found. Available: api, worker, scheduler."`）。
- **読み取り後書き込みパターン。** すべての `do` 操作に対して `list` / `status` を公開してください。エージェントは実行前に確認します。
- **危険な副作用を制限する。** 永続データを変更または上書きするツール（`backup.restore`、`stack.stop`）では、明示的な確認フラグまたはレビュー済みダイジェストを必須にする必要があります。

## 認証モデル {#auth-model}

MCP サーバーは **ローカル Unix ソケットの信頼を継承します**。`kb mcp` コマンドは接続フラグを受け取らず、常に `~/.omnitron/daemon.sock` と通信するローカルデーモンクライアント（`createDaemonClient()`）を構築します。エージェントプロセスがそのソケットに到達できれば、管理者として実行されます（CLI と同じモデル）。別の OS ユーザーとして実行されている別のプロセスは、別のデーモンに接続され、別のスコープになります。

> **現在、リモート / TCP の MCP トランスポートはありません。** `kb mcp` には `--daemon-url` や `--token` オプションがないため、サーバーをリモートデーモンに向けることはできません。リモートホストを操作するには、**そのホスト上で**（SSH セッション経由またはそのコンテナ内で）MCP サーバーを実行して現地のローカルソケットに到達させ、それに応じてエージェントの OS レベルのアクセス権を制限してください。

エージェントの権限は期待されるスコープに合わせてください。ローカルソケットへのアクセスは実質的に管理者権限となるため、最も強力な制御手段は、MCP サーバーを**どこで**実行し、**どの**ホストのデーモンに到達できるようにするかです。

## 一般的なエージェントのワークフロー {#common-agent-workflows}

### 「X は何をするのか？」 {#what-does-x-do}

1. `kb.repo_map` → 全体像の把握
2. `kb.query "X"` → 関連エントリの検索
3. `kb.get_api "X"` または `kb.get_module "X"` → 詳細の取得
4. エージェントが結果に基づいて回答

### 「プラットフォームは正常か？」 {#is-the-platform-healthy}

1. `apps.status` → デーモンの概要
2. `health.check` → 複合ヘルスチェック
3. `metrics.get` → CPU/メモリの集計値
4. `apps.logs` → 最近のエラーのフィルタリング
5. エージェントが要約

### 「失敗しているデプロイを修正する」 {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（およびライブスタックの状態を確認する `stack.status`）→ 失敗箇所の特定
2. `apps.logs <appName> --level error --grep deploy` → コンテキストの確認
3. `kb.get_gotchas <appName>` → 既知の問題の確認
4. `apps.inspect <appName>` → ライブ状態の確認
5. エージェントが修正案を提示し、オペレーターが確認

### 「新しいアプリをスキャフォールドする」 {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 標準のスキャフォールド
2. `kb.get_module "<related-app>"` → 類似の例
3. エージェントがファイルを生成し、オペレーターがレビュー

## コストとレイテンシ {#cost-and-latency}

- デーモンへの**ツール呼び出し**は実質的にコストゼロです（Unix ソケット RPC）。
- セマンティック検索を伴う **KB クエリ**は埋め込みモデルを読み込むため、コールドスタート時に 1〜2 秒加算されます。以降のクエリは 1 秒未満です。
- **MCP サーバー自体**は軽量です（常駐メモリは約 50〜100 MB）。

エージェントセッションに常駐するコンパニオンとして起動したままにしてください。プロンプトのたびに再起動すると、顕著なレイテンシが発生します。

## アンチパターン {#anti-patterns}

- よく考えずに**本番デーモンソケットの隣で MCP サーバーを実行すること**。ローカルソケットへのアクセスは管理者権限と同等です。現在 MCP サーフェスにはトークン単位のロールスコープがないため、開発／ステージングホストに限定するか、破壊的なツールの実行にはオペレーターの確認を必須にしてください。
- MCP ベースのコードレビュー前に CI で **`kb index` をスキップすること**。KB が古いと、エージェントが自信満々に誤った回答をしてしまいます。
- **複数のアクションをアトミックに実行するツール**。エージェントが部分的な成功をリトライできず、デーモンに中途半端に適用された状態が残ってしまいます。
- **事前に一覧取得せずに変更を行うツール**。エージェントは、アクションを実行する前に現在の状態を確認できるほうが適切に動作します。
- **汎用的な「SQL を実行」／「コマンドを実行」ツール**。影響範囲が広く、監査が困難で、エージェントが正しく使用することも難しくなります。範囲を絞ったドメイン固有のツールの方が優れています。

## 関連項目 {#see-also}

- [CLI / ナレッジベース](./cli.md#knowledge-base-mcp)
- [設定](./configuration.md) — デーモン設定
- [デーモン / 認証フロー](./daemon.md#auth-flow) — ローカル Unix ソケットの信頼モデル
- [ベストプラクティス](./best-practices.md)
