---
sidebar_position: 15
id: "ja/omnitron/mcp"
slug: "/ja/docs/omnitron/mcp"
title: "MCP + ナレッジベース"
description: "Model Context Protocol による AI エージェント統合 — ナレッジベースおよび管理ツール。"
locale: "ja"
canonicalId: "omnitron/mcp"
canonicalSha256: "b52a8eb557c65cff"
---

# MCP + ナレッジベース {#mcp-knowledge-base}

Omnitron には、AI エージェント（Claude、IDE アシスタント、CI ボット、コードレビューエージェント）に対して**2 つのサーフェス**を公開する Model Context Protocol サーバーが同梱されています。

1. **ナレッジベース** — コードベース全体に対するセマンティック検索および全文検索と、API サーフェス、モジュール、パターン、落とし穴（gotcha）への構造化アクセスを提供します。
2. **管理プレーン** — 実装された MCP ツールカタログを通じて、アプリ、インフラ、監視、シークレット、バックアップ、デプロイ、パイプラインを操作します。CLI 専用の操作は引き続き CLI のみで利用できます。

`apps/omnitron/src/mcp/` および `apps/omnitron/src/commands/kb.ts` に基づいて検証済みです。

現在の stdio 管理サーバーは、デーモン所有者の管理用 Unix ソケット経由で接続します。信頼できるローカルのエージェントホストでのみ使用してください。そのホスト側で表示されるツールをフィルタリングしても、サーバー側の委任にはなりません。マルチユーザー Console にエージェントを組み込む前に、[エージェントと委任された操作](./agents.md)を参照してください。

## サーバーの起動 {#starting-the-server}

```bash
omnitron kb mcp
```

これだけです。サーバーは stdio（MCP のワイヤフォーマット）上で動作し、クライアントがストリームを閉じるまで稼働し続けます。エージェントホストの設定では、通常次のように接続します。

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

正確な設定方法はホスト（Claude Desktop、IDE プラグイン、カスタムエージェント）によって異なります。

## エージェントが参照できる機能 {#what-the-agent-sees}

利用可能な環境に応じて、2 つのサーフェスが条件付きで登録されます。

| ツールグループ | 必要な条件 | 利用不可時のメッセージ |
| ---------- | -------- | ---------------- |
| `kb.*` | KB のインデックス作成済み（`omnitron kb index`） | 「先に `omnitron kb index` を実行してください」 |
| `apps.*` | デーモン稼働中 | 「`omnitron up` を実行してデーモンを起動してください」 |
| `infra.*` | デーモン稼働中 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | デーモン稼働中 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | デーモン稼働中 | （同上） |

依存先が利用できない場合、対応するツール名は **UNAVAILABLE** スタブとして表示されたままになります。その状態で呼び出すと、デーモンの起動方法または KB のインデックス作成方法を説明するエラーが返されます。データの欠落が、空の成功結果として返されることはありません。

## KB ツール {#kb-tools}

| ツール | 目的 |
| ---- | ------- |
| `kb.query` | コード知識に対するセマンティック＋全文のハイブリッド検索。自由形式の質問向けです。 |
| `kb.get_api` | クラス / インターフェース / 型の API サーフェス（シグネチャ、デコレーター、メンバー、継承関係） |
| `kb.get_module` | モジュール情報（概要、仕様、依存先、依存元、落とし穴） |
| `kb.repo_map` | 圧縮されたアーキテクチャマップ（2〜5K トークン）。**全体把握にはまずこちらを使用します。** |
| `kb.get_pattern` | 名前付きの開発パターン 1 件（コード付き） |
| `kb.list_patterns` | 利用可能なすべてのパターン一覧 |
| `kb.get_gotchas` | 既知の落とし穴と重要な警告（不慣れなコードを変更する前に必須） |
| `kb.search_symbols` | 名前または種類によるクラス / インターフェース / 型の検索 |
| `kb.dependencies` | モジュールの依存関係グラフ（依存先＋依存元） |
| `kb.index` | エージェントから再インデックス（増分またはフル）をトリガー |
| `kb.status` | インデックスの健全性、エントリ数、最終インデックス作成タイムスタンプ |

通常、エージェントは変更を加える前に `kb.repo_map`（全体把握）、次に `kb.query`（探索）、その後に `kb.get_api`（シグネチャ確認）の順で進めます。

## 管理ツール — apps {#management-tools--apps}

| ツール | 効果 |
| ---- | ------ |
| `apps.list` | 管理対象アプリの一覧 |
| `apps.start` | 名前を指定してアプリを起動 |
| `apps.stop` | アプリを停止（グレースフル停止＋任意の強制終了） |
| `apps.restart` | 停止＋起動 |
| `apps.status` | デーモン全体の概要 |
| `apps.logs` | ログの末尾取得（行数＋ログレベル＋grep） |
| `apps.scale` | 再起動まで `name` 内の明示的な `process` プールのインスタンス数を `count` にリサイズ |
| `apps.inspect` | アプリの詳細診断 |

`apps.scale` には `name`、`process`、および正の整数 `count` の 3 つのフィールドがすべて必要です。変更できるのは宣言済みの既存プールのみであり、クラシックアプリケーションおよびシングルトンでは拒否されます。返される `ProcessInfoDto.processes` には、選択されたプールの観測されたサイズが含まれます。設定ファイル自体は変更されず、再起動すると初期サイズに戻り、その後オートスケーリングによってサイズが調整される場合があります。現在のオーナーは `processPoolResize@1` をサポートしている必要があり、バックエンドのみの更新ではそのオーナーはアップグレードされません。RPC の結果が不明な場合は、リトライする前にプロセスを調査してください。

## 管理ツール — infra {#management-tools--infra}

| ツール | 効果 |
| ---- | ------ |
| `infra.status` | インフラ全体の状態（コンテナ、イメージ、ポート、ヘルス） |
| `infra.containers` | 管理対象コンテナの一覧 |
| `infra.connection` | 論理サービス向けに解決されたホスト / ポート / 認証情報 |
| `infra.start` / `infra.stop` | 管理対象コンテナ 1 台の起動または停止 |
| `infra.logs` | コンテナ 1 台のログ末尾取得 |
| `infra.log_stats` | ログ取り込みカウンター（保存済み、ドロップ、バッファ中） |

> `infra.psql` や `infra.redis` は存在しません。以前はここに記載されていましたが、どちらも存在しない RPC を呼び出していました。任意の SQL 文や Redis コマンドを実行するサービスは存在せず、エージェントと対話できる誰でも到達可能な形でそのようなサービスを追加するかどうかは、埋めるべきギャップではなく運用者が判断すべき事項です。ホスト上では、影響範囲がコマンドを入力する本人に限定される `omnitron infra psql` を使用してください。
>
> プロビジョニング（`infra.up` / `infra.down`）も同様に CLI 専用です。スタック全体のコンテナを起動・停止する操作であるため、デフォルトでエージェントに委ねるべきものではありません。

## 管理ツール — monitoring {#management-tools--monitoring}

| ツール | 効果 |
| ---- | ------ |
| `monitoring.snapshot` | 範囲指定されたメトリクス、アラートサマリー、および取り込み欠損のエビデンス（部分的なソースは明示されます） |
| `metrics.series` | 明示的なアプリ名・メトリクス名と範囲指定された過去ウィンドウ |
| `alerts.active` | 確認応答（acknowledge）を行わずに発火中のアラートを最大 100 件読み取り |
| `health.check` | 1 つのアプリに対するアクティブプローブ（`app` 省略時はプラットフォーム全体） |
| `metrics.get` | 集計メトリクスのスナップショット |
| `metrics.app` | アプリごとのメトリクス |
| `logs.query` | 保存済みログ。全文フィルタは `search`、`limit` / `offset` でページング |
| `logs.tail` | 最新エントリを古い順で取得 — 準リアルタイム取得のためのポーリング向け |
| `logs.stats` | 保存済みレコード数の正確な集計（大規模アーカイブをスキャンする場合があるため、頻繁なポーリングは避けてください） |

## 管理ツール — コントロールプレーン {#management-tools--control-plane}

| ツール | 効果 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | スタックのライフサイクル管理 |
| `project.list` / `project.scan` / `project.apps` | プロジェクトレジストリ |
| `secret.list` / `secret.get` / `secret.set` | シークレット管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | データベースバックアップ |
| `deploy.history` | 保持されているレガシーなアプリ操作レコード。デプロイは明示的な `release` を指定して `stack.start` で実行します |
| `fleet.status` / `fleet.summary` | フリートノードと台数集計 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod の確認とスケーリング |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理者向け Xec 自動化。`pipeline.run` と `pipeline.prepare` にはレビュー済み定義の `expectedRevision` が必要です |

意図的に提供されていないツールもあります：`stack.create`（スタック作成は `omnitron stack create` で行い、誤るとインフラが孤立状態になります）、`deploy.build`、`cluster.status`、`fleet.health`、および 2 つの `webapp.*` ツール（Console はローカルで Docker を実行する CLI コマンドによって管理されており、背後にサービスが存在しないためです）。

ライブカタログとしては、登録済みの `tools/list` レスポンスを使用してください。内容は、このプロセスから利用可能なデーモンおよび KB サービスによって決まります。型付きハンドラーは、すべての CLI コマンドにサービスエンドポイントが存在すると仮定するのではなく、既存の RPC メソッドを呼び出します。

上限、権限、およびキャンセル動作については、[範囲指定された監視エビデンス](./observability.md#bounded-queries-and-agent-evidence)および [Xec 自動化](./automation.md)を参照してください。

## KB インデックスのライフサイクル {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

インデックスは `~/.omnitron/kb.db`（SurrealKV）に保存されます。スキーマ構成は次のとおりです。

- **Symbols** — クラス、インターフェース、型、関数、列挙型
- **Modules** — 概要、依存関係、落とし穴を含むパッケージ情報
- **Patterns** — 標準的な開発レシピ
- **Gotchas** — モジュールごとの既知の落とし穴
- **Docs** — シンボルとあわせてインデックス化される長文 Markdown ドキュメント

ハイブリッド検索は以下を組み合わせます。
- 名前とドキュメントに対する全文 BM25 検索
- 「自由形式の質問」に対応するセマンティック埋め込み（利用可能な場合）

どちらのインデックスも `omnitron kb index` の実行時に更新されます。

## モノレポ向けのインデックス戦略 {#indexing-strategy-for-a-monorepo}

再インデックスはデフォルトで増分更新（マニフェストキャッシュ利用）となるため、一連の編集後にそのまま `omnitron kb index` を実行しても負荷は低く抑えられます。pre-commit フックに組み込むか、公開サーフェスを変更した際に手動で実行してください。CI や本番環境での読み取り向けには、次のコマンドを使用します。

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

フル再インデックスはべき等かつ所要時間に上限があり、大規模なコードベースでも通常は数分で完了します。

`OMNITRON_ROOT` 環境変数でインデックス対象のルートを指定できます（デフォルトは `cwd`）。プロジェクトディレクトリ外から MCP サーバーを実行する場合に便利です。

## ツールの作成（MCP の拡張） {#tool-authoring-extend-mcp}

ツールは `apps/omnitron/src/mcp/tool-groups/` 配下に配置します。各グループはファクトリ関数をエクスポートします。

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

ツール定義のインターフェースは `IMcpToolDef`（`apps/omnitron/src/mcp/types.ts`）です。既存のグループファクトリ（`createKbTools`、`createAppsTools` など）はすべて、関連するクライアントやサービスを緩く型付けされた `any` として受け取ります。ハンドラーは生のオブジェクトまたは文字列を返します。`McpBridge` がそれを `JSON.stringify` して `{ content: [...] }` エンベロープでラップするため、ハンドラー側でそのエンベロープを構築しないでください（二重エンコードになります）。

`description` フィールドは、**エージェントがそのツールを呼び出すかどうかを判断するために読む情報**です。具体的に記述してください。

## エージェントから呼び出し可能なツールのベストプラクティス {#best-practices-for-agent-callable-tools}

- **アトミックな操作にする。** 1 ツールにつき 1 つの結果とし、「deploy + scale + restart」を 1 つのツールにまとめないでください。
- **可能な限りべき等にする。** エージェントは一時的な失敗時にリトライするため、非べき等なツールは二重実行バグの原因になります。
- **厳格な入力スキーマを定義する。** `required` や `enum` 制約付きの JSON スキーマを使うことで、エージェントの失敗パターンを絞り込めます。
- **分かりやすいエラーを返す。** ツールが失敗した場合は、エージェントがリカバリできるよう明確なメッセージを返してください（例：`"App not found. Available: api, worker, scheduler."`）。
- **読み取り後に書き込むパターンを用意する。** すべての変更操作（`do`）に対して `list` / `status` を公開し、エージェントが実行前に状態を確認できるようにします。
- **危険な副作用に歯止めをかける。** 永続データを変更または上書きするツール（`backup.restore`、`stack.stop`）では、明示的な確認フラグまたはレビュー済みダイジェストの指定を必須にするべきです。

## 認証モデル {#auth-model}

MCP サーバーは**ローカルの Unix ソケットの信頼モデルを継承**します。`kb mcp` コマンドには接続用フラグがなく、常に `~/.omnitron/daemon.sock` と通信するローカルデーモンクライアント（`createDaemonClient()`）を構築します。エージェントプロセスがそのソケットに到達できる場合、管理者権限で実行されます（CLI と同じモデルです）。別の OS ユーザーとして実行されている別プロセスからは、別のデーモンに接続され、別のスコープになります。

> **現時点ではリモート / TCP の MCP トランスポートはありません。** `kb mcp` には `--daemon-url` や `--token` オプションがなく、サーバーはリモートのデーモンを指定できません。リモートホストを操作するには、**そのホスト上で**（SSH セッション経由またはコンテナ内で）MCP サーバーを実行してその場のローカルソケットに到達させ、それに応じてエージェントの OS レベルのアクセス権を制限してください。

エージェントの権限は、想定されるスコープに合わせてください。ローカルソケットへのアクセスは実質的に管理者権限と同等であるため、最も強力な制御手段は MCP サーバーを*どこで*実行し、*どの*ホストのデーモンに到達させるかという点にあります。

## 一般的なエージェントワークフロー {#common-agent-workflows}

### 「X は何をしますか？」 {#what-does-x-do}

1. `kb.repo_map` → 全体構成を把握
2. `kb.query "X"` → 関連エントリを検索
3. `kb.get_api "X"` または `kb.get_module "X"` → 詳細を取得
4. エージェントが結果に基づいて回答

### 「プラットフォームは正常ですか？」 {#is-the-platform-healthy}

1. `apps.status` → デーモン概要
2. `health.check` → 複合ヘルスチェック
3. `metrics.get` → CPU/メモリの集計値
4. `apps.logs` → 最近のエラーをフィルタリング
5. エージェントが要約

### 「失敗しているデプロイを修復して」 {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（およびライブスタック状態を確認するための `stack.status`） → 失敗箇所を特定
2. `apps.logs <appName> --level error --grep deploy` → コンテキストを取得
3. `kb.get_gotchas <appName>` → 既知の問題を確認
4. `apps.inspect <appName>` → ライブ状態を確認
5. エージェントが修正案を提示し、オペレーターが承認

### 「新しいアプリの雛形を作成して」 {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 標準の雛形を取得
2. `kb.get_module "<related-app>"` → 類似の例を参照
3. エージェントがファイルを生成し、オペレーターがレビュー

## コストとレイテンシ {#cost-and-latency}

- デーモンへの**ツール呼び出し**は実質的に無料です（Unix ソケット RPC）。
- セマンティック検索を伴う **KB クエリ**は埋め込みモデルを読み込むため、コールドスタート時は 1〜2 秒加算されますが、それ以降のクエリは 1 秒未満で完了します。
- **MCP サーバー自体**は軽量です（常駐メモリ約 50〜100 MB）。

エージェントセッションの常駐コンパニオンとして実行してください。プロンプトのたびに再起動すると、顕著なレイテンシが発生します。

## アンチパターン {#anti-patterns}

- 深く考えずに**本番環境のデーモンソケットの隣で MCP サーバーを実行すること**。ローカルソケットへのアクセスには管理者権限が付与されます。現在 MCP サーフェスにはトークン単位のロールスコープ制限がないため、サーバーは開発・ステージングホスト上に配置するか、破壊的なツールの実行前にオペレーターの確認を挟むようにしてください。
- MCP ベースのコードレビュー前に **CI で `kb index` をスキップすること**。古い KB を参照すると、エージェントは自信満々に誤った回答をするようになります。
- **複数のアクションをアトミックに実行するツール。** 部分的に成功した場合にエージェントがリトライできず、デーモンが中途半端な適用状態に陥ります。
- **事前に一覧取得を行わずに状態を変更するツール。** エージェントは、操作前に現在の状態を確認できた方が適切に動作します。
- **汎用的な「SQL 実行」／「コマンド実行」ツール。** 影響範囲が広く、監査が困難で、エージェントが正しく使用することも難しくなります。用途を絞ったドメイン固有のツールの方が優れています。

## 関連項目 {#see-also}

- [CLI / ナレッジベース](./cli.md#knowledge-base-mcp)
- [設定](./configuration.md) — デーモン設定
- [デーモン / 認証フロー](./daemon.md#auth-flow) — ローカル Unix ソケットの信頼モデル
- [ベストプラクティス](./best-practices.md)
