---
sidebar_position: 15
id: "ja/omnitron/mcp"
slug: "/ja/docs/omnitron/mcp"
title: "MCP + ナレッジベース"
description: "Model Context Protocol による AI エージェント統合 — kb と管理ツール。"
locale: "ja"
canonicalId: "omnitron/mcp"
canonicalSha256: "9ae9bdbb8291a087"
---

# MCP + ナレッジベース {#mcp-knowledge-base}

Omnitron には、AI エージェント（Claude、IDE アシスタント、CI ボット、コードレビューエージェント）向けに**2 つのサーフェス**を公開する Model Context Protocol サーバーが同梱されています。

1. **ナレッジベース** — コードベース全体に対するセマンティック検索と全文検索に加え、API サーフェス、モジュール、パターン、注意点への構造化されたアクセスを提供します。
2. **管理プレーン** — 実装された MCP ツールカタログを通じて、アプリ、インフラ、監視、シークレット、バックアップ、デプロイ、パイプラインを操作します。CLI 専用操作は引き続き CLI のみとなります。

`apps/omnitron/src/mcp/` および `apps/omnitron/src/commands/kb.ts` に対して検証済みです。

現在の stdio 管理サーバーは、デーモン所有者の管理用 Unix ソケット経由で接続します。信頼できるローカルのエージェントホストでのみ使用してください。そのホスト内で表示されるツールをフィルタリングしても、サーバー側の委任にはなりません。マルチユーザー Console にエージェントを組み込む前に、[エージェントと委任操作](./agents.md)を参照してください。

## サーバーの起動 {#starting-the-server}

```bash
omnitron kb mcp
```

これだけです。サーバーは stdio（MCP ワイヤフォーマット）上で動作し、クライアントがストリームを閉じるまで稼働し続けます。エージェントホストの設定では通常、次のように接続します。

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

| ツールグループ | 必須条件 | 利用不可時のメッセージ |
| ---------- | -------- | ---------------- |
| `kb.*` | KB がインデックス済み（`omnitron kb index`） | "Run `omnitron kb index` first" |
| `apps.*` | デーモンが稼働中 | "Run `omnitron up` to start the daemon" |
| `infra.*` | デーモンが稼働中 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | デーモンが稼働中 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | デーモンが稼働中 | （同上） |

依存関係が利用できない場合でも、対応するツール名は **UNAVAILABLE** スタブとして表示されたままになります。呼び出すと、デーモンの起動方法または KB のインデックス作成方法を説明するエラーが返されます。データの欠落が正常な空の結果として返されることはありません。

## KB ツール {#kb-tools}

| ツール | 目的 |
| ---- | ------- |
| `kb.query` | コードナレッジに対するセマンティック + 全文のハイブリッド検索。自由形式の質問向け。 |
| `kb.get_api` | クラス / インターフェース / 型の API サーフェス — シグネチャ、デコレーター、メンバー、継承関係 |
| `kb.get_module` | モジュール情報：概要、仕様、依存先、被依存先、注意点 |
| `kb.repo_map` | 圧縮されたアーキテクチャマップ（2〜5K トークン）。**全体把握はここから始めてください。** |
| `kb.get_pattern` | コード付きの特定の名前付き開発パターン 1 件 |
| `kb.list_patterns` | 利用可能なすべてのパターン |
| `kb.get_gotchas` | 既知の落とし穴と重要な警告（不慣れなコードを変更する前に必須） |
| `kb.search_symbols` | 名前または種類によるクラス / インターフェース / 型の検索 |
| `kb.dependencies` | モジュールの依存関係グラフ — 依存先 + 被依存先 |
| `kb.index` | エージェントから再インデックス（増分またはフル）をトリガー |
| `kb.status` | インデックスの健全性、エントリ数、最終インデックス作成タイムスタンプ |

エージェントは通常、変更を加える前に `kb.repo_map`（全体把握）、次に `kb.query`（検索）、そして `kb.get_api`（シグネチャ検証）の順に進めます。

## 管理ツール — apps {#management-tools--apps}

| ツール | 効果 |
| ---- | ------ |
| `apps.list` | 管理対象アプリのインベントリ |
| `apps.start` | 名前を指定してアプリを起動 |
| `apps.stop` | アプリを停止（グレースフル + オプションで強制停止） |
| `apps.restart` | 停止 + 起動 |
| `apps.status` | デーモン全体の概要 |
| `apps.logs` | ログの末尾取得（行数 + レベル + grep） |
| `apps.scale` | `name` 内の明示的な `process` プールを再起動まで `count` インスタンスにリサイズ |
| `apps.inspect` | アプリの詳細な診断情報 |

`apps.scale` には `name`、`process`、および正の整数 `count` の 3 つのフィールドがすべて必要です。既存の宣言済みプールのみを変更し、クラシックアプリケーションやシングルトンでは拒否されます。返される `ProcessInfoDto.processes` には、選択されたプールの観測されたサイズが含まれます。設定自体は変更されず、再起動すると初期サイズに戻り、その後は自動スケーリングによって調整される場合があります。現在の所有者は `processPoolResize@1` をサポートしている必要があり、バックエンドのみの更新ではその所有者はアップグレードされません。RPC の結果が不明な場合は、再試行する前にプロセスを検査してください。

## 管理ツール — infra {#management-tools--infra}

| ツール | 効果 |
| ---- | ------ |
| `infra.status` | インフラストラクチャの完全な状態：コンテナ、イメージ、ポート、ヘルス |
| `infra.containers` | 管理対象コンテナのインベントリ |
| `infra.connection` | 論理サービス向けに解決されたホスト / ポート / 認証情報 |
| `infra.start` / `infra.stop` | 管理対象コンテナ 1 つを起動または停止 |
| `infra.logs` | コンテナ 1 つのログ末尾を取得 |
| `infra.log_stats` | ログ取り込みカウンター（保存済み、ドロップ済み、バッファ中） |

> `infra.psql` や `infra.redis` は存在しません。以前はここに記載されており、どちらも存在しない RPC を呼び出していました。任意の SQL 文や Redis コマンドを実行するサービスはなく、エージェントとやり取りする誰もが到達できる形でそのようなサービスを追加するかどうかは、埋めるべきギャップではなく運用者が判断すべき事項です。影響範囲がコマンドを入力する本人にとどまるホスト上で、`omnitron infra psql` を使用してください。
>
> プロビジョニング（`infra.up` / `infra.down`）も同様に CLI 専用です。スタック全体のコンテナを起動・停止する操作であり、デフォルトでエージェントに委ねるべきものではありません。

## 管理ツール — monitoring {#management-tools--monitoring}

| ツール | 効果 |
| ---- | ------ |
| `monitoring.snapshot` | 境界付きメトリクス、アラートサマリー、取り込み損失のエビデンス（部分的なソースは明示されます） |
| `metrics.series` | 明示的なアプリ / メトリクス名と境界付き履歴ウィンドウ |
| `alerts.active` | 確認応答（ack）せずに最大 100 件の発報中アラートを読み取り |
| `health.check` | 1 つのアプリのアクティブプローブ、または `app` 省略時はプラットフォーム全体 |
| `metrics.get` | 集約メトリクススナップショット |
| `metrics.app` | アプリごとのメトリクス |
| `logs.query` | 保存済みログ。全文フィルタは `search`、`limit` / `offset` でページング |
| `logs.tail` | 最新のエントリを古い順で取得 — 準リアルタイム監視向けのポーリング用 |
| `logs.stats` | 保存済みレコード数の正確な集計。大きなアーカイブをスキャンする可能性があるため、頻繁なポーリングは避けてください |

## 管理ツール — コントロールプレーン {#management-tools--control-plane}

| ツール | 効果 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | スタックのライフサイクル |
| `project.list` / `project.scan` / `project.apps` | プロジェクトレジストリ |
| `secret.list` / `secret.get` / `secret.set` | シークレット管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | データベースバックアップ |
| `deploy.history` | 保持されているレガシーなアプリ操作レコード。デプロイは明示的な `release` を指定して `stack.start` から行います |
| `fleet.status` / `fleet.summary` | フリートノードと台数 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod とスケーリング |
| `pipeline.list` / `pipeline.run` / `pipeline.status` | 管理者向け Xec 自動化。run にはレビュー済み定義からの `expectedRevision` が必要です |

意図的に提供されていないものとして、`stack.create`（スタック作成は `omnitron stack create` で行い、誤るとインフラが孤立状態になります）、`deploy.build`、`cluster.status`、`fleet.health`、および 2 つの `webapp.*` ツールがあります — Console はローカルで Docker を実行する CLI コマンドによって管理されており、背後にサービスが存在しないためです。

ライブカタログとしては登録済みの `tools/list` レスポンスを使用してください。これは、このプロセスが利用できるデーモンおよび KB サービスに依存します。型付きハンドラーは、すべての CLI コマンドにサービスエンドポイントがあると仮定するのではなく、既存の RPC メソッドを呼び出します。

制限、権限、キャンセル動作については、[境界付き監視エビデンス](./observability.md#bounded-queries-and-agent-evidence)および[Xec 自動化](./automation.md)を参照してください。

## KB インデックスのライフサイクル {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

インデックスは `~/.omnitron/kb.db`（SurrealKV）に保存されます。スキーマ：

- **Symbols** — クラス、インターフェース、型、関数、列挙型
- **Modules** — 概要、依存関係、注意点を含むパッケージ
- **Patterns** — 標準的な開発レシピ
- **Gotchas** — モジュールごとの既知の落とし穴
- **Docs** — シンボルと並べてインデックス化される長文 Markdown

ハイブリッド検索では次を組み合わせます：
- 名前 + ドキュメントに対する全文検索 BM25
- 「自由形式の質問」向けのセマンティック埋め込み（利用可能な場合）

どちらのインデックスも `omnitron kb index` の実行中に更新されます。

## モノレポ向けのインデックス戦略 {#indexing-strategy-for-a-monorepo}

再インデックスはデフォルトで増分方式（マニフェストキャッシュ済み）であるため、一連の編集後に通常の `omnitron kb index` を実行するコストは低く抑えられます — pre-commit フックに組み込むか、パブリックサーフェスを変更した際に手動で実行してください。CI / 本番読み取り向けには次のコマンドを使用します：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

フル再インデックスはべき等で時間・処理量が抑えられており、大規模なコードベースでも通常は数分で完了します。

`OMNITRON_ROOT` 環境変数でインデックス対象のルートを指定します（デフォルトは `cwd`）。プロジェクトディレクトリの外から MCP サーバーを実行する場合に便利です。

## ツールの作成（MCP の拡張） {#tool-authoring-extend-mcp}

ツールは `apps/omnitron/src/mcp/tool-groups/` 配下に配置します。各グループはファクトリをエクスポートします：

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

ツール定義のインターフェースは `IMcpToolDef`（`apps/omnitron/src/mcp/types.ts` 内）です。既存のグループファクトリ（`createKbTools`、`createAppsTools` など）は、いずれも関連するクライアントやサービスを緩やかに型付けされた `any` として受け取ります。ハンドラーは生のオブジェクトまたは文字列を返します — `McpBridge` がそれを `JSON.stringify` して `{ content: [...] }` エンベロープでラップするため、エンベロープを自前で構築しないでください（二重エンコードになります）。

`description` フィールドは、**エージェントがそのツールを呼び出すかどうかを判断するために読む情報**です。具体的に記述してください。

## エージェントから呼び出せるツールのベストプラクティス {#best-practices-for-agent-callable-tools}

- **アトミックな操作。** 1 ツールにつき 1 つの結果 — 「デプロイ + スケール + 再起動」を 1 つのツールにまとめないでください。
- **可能な限りべき等に。** エージェントは一時的な失敗時に再試行するため、非べき等なツールは二重実行のバグを引き起こします。
- **厳格な入力スキーマ。** `required` や `enum` 制約を備えた JSON スキーマにより、エージェントの失敗パターンを絞り込めます。
- **説明的なエラー。** ツールが失敗した場合は、エージェントがリカバリできるよう明確なメッセージを返してください（例：「App not found. Available: api, worker, scheduler.」）。
- **参照してから変更（Read-then-write）パターン。** すべての `do` 操作に対して `list` / `status` を公開してください — エージェントは実行前に状態を確認します。
- **危険な副作用を制限する。** データを破壊するツール（`infra.down --volumes`、`backup.restore`）では、明示的な確認フラグを必須にしてください。

## 認証モデル {#auth-model}

MCP サーバーは**ローカル Unix ソケットの信頼を継承**します。`kb mcp` コマンドは接続フラグを取らず、常に `~/.omnitron/daemon.sock` と通信するローカルデーモンクライアント（`createDaemonClient()`）を構築します。エージェントプロセスがそのソケットに到達できれば、管理者として実行されます（CLI と同じモデル）。別の OS ユーザーとして実行される別のプロセスは、別のデーモンに接続され、別のスコープになります。

> **現在、リモート / TCP の MCP トランスポートはありません。** `kb mcp` には `--daemon-url` や `--token` オプションがなく、サーバーをリモートデーモンに向けることはできません。リモートホストを操作するには、**そのホスト上で**（SSH セッション経由またはそのコンテナ内で）MCP サーバーを実行して現地のローカルソケットに到達させ、それに応じてエージェントの OS レベルのアクセス権を制限してください。

エージェントの権限は、想定されるスコープに合わせてください。ローカルソケットへのアクセスは実質的に管理者権限となるため、最も強力な制御手段は、MCP サーバーを**どこで**実行し、**どの**ホストのデーモンに到達できるかを限定することです。

## 一般的なエージェントワークフロー {#common-agent-workflows}

### 「X は何をするものですか？」 {#what-does-x-do}

1. `kb.repo_map` → 全体把握
2. `kb.query "X"` → 関連エントリを検索
3. `kb.get_api "X"` または `kb.get_module "X"` → 詳細を確認
4. エージェントが結果をもとに回答

### 「プラットフォームは健全ですか？」 {#is-the-platform-healthy}

1. `apps.status` → デーモン概要
2. `health.check` → 複合ヘルスチェック
3. `metrics.get` → CPU / メモリ集約値
4. `apps.logs` → 最近のエラーフィルタ
5. エージェントが要約

### 「この失敗しているデプロイを修正して」 {#fix-this-failing-deploy}

1. `deploy.status <runId>` → 何が失敗したか確認
2. `apps.logs <appName> --level error --grep deploy` → コンテキスト取得
3. `kb.get_gotchas <appName>` → 既知の問題を確認
4. `apps.inspect <appName>` → ライブ状態を確認
5. エージェントが修正案を提示し、運用者が承認

### 「新しいアプリの雛形を作成して」 {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 標準スキャフォールドを取得
2. `kb.get_module "<related-app>"` → 類似例を確認
3. エージェントがファイルを生成し、運用者がレビュー

## コストとレイテンシ {#cost-and-latency}

- デーモンへの **ツール呼び出し** のコストは実質的にゼロです（Unix ソケット RPC）。
- セマンティック検索を伴う **KB クエリ** では埋め込みモデルが読み込まれます — コールドスタート時は 1〜2 秒かかりますが、それ以降のクエリは 1 秒未満で完了します。
- **MCP サーバー自体** は軽量です（常駐メモリは約 50〜100 MB）。

エージェントセッションの常駐コンパニオンとして実行してください。プロンプトごとに再起動すると、明らかなレイテンシが増加します。

## アンチパターン {#anti-patterns}

- 深く考えずに **本番環境のデーモンソケットの隣で MCP サーバーを実行すること**。ローカルソケットへのアクセスは管理者権限になります — 現在 MCP サーフェスにはトークンごとのロールスコープ設定がないため、サーバーは dev/staging ホスト上に配置するか、破壊的なツールにはオペレーターの確認を挟むようにしてください。
- MCP ベースのコードレビューの前に CI で **`kb index` をスキップすること**。古い KB を使うと、エージェントが誤った内容を自信満々に回答してしまいます。
- **複数のアクションをアトミックに実行するツール。** エージェントは部分的な成功をリトライできず、デーモンに中途半端な適用状態が残ってしまいます。
- **先に一覧表示を行わずに状態を変更するツール。** エージェントは、操作前に現在の状態を確認できるほうが適切に動作します。
- **汎用的な「SQL 実行」／「コマンド実行」ツール。** 影響範囲が広く、監査が困難で、エージェントが正しく使うのも難しくなります。用途を絞ったドメイン固有のツールのほうが優れています。

## 関連項目 {#see-also}

- [CLI / ナレッジベース](./cli.md#knowledge-base-mcp)
- [設定](./configuration.md) — デーモン設定
- [デーモン / 認証フロー](./daemon.md#auth-flow) — ローカル Unix ソケットの信頼モデル
- [ベストプラクティス](./best-practices.md)
