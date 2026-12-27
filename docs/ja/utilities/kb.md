---
sidebar_position: 6
id: "ja/utilities/kb"
slug: "/ja/docs/utilities/kb"
title: "ナレッジベース（kb）"
description: "ナレッジベースフレームワーク — コードインテリジェンスとセマンティック検索。"
locale: "ja"
canonicalId: "utilities/kb"
canonicalSha256: "ce92c5823ed286c1"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScriptコードベースから構造化されたインテリジェンスを抽出、インデックス化、クエリするためのナレッジベースフレームワークです。OmnitronのMCPサーバー（`omnitron kb mcp`）を支えており、エージェントがスタックの他の部分と同じプリミティブを使用してコードベースを推論できるようにします。

`packages/kb/src/` で検証済みです。

## 機能概要 {#what-it-does}

- TypeScriptパッケージから構造化ナレッジ（シンボル、モジュール、パターン、注意点、ドキュメント）を**抽出**します。
- 抽出したデータをハイブリッドの全文検索＋セマンティックストアに**インデックス化**します。
- 自然言語での質問や正確なシンボル／パターンのルックアップによって**クエリ**を実行します。

ディスク上の `.ts` ファイルから「Xを行うための標準的な方法を見つける」という回答までを、エンドツーエンドで数ミリ秒以内に実現します。

## アーキテクチャ {#architecture}

```mermaid
flowchart LR
  TS[TypeScript source files]
  Manifest[kb/kb.config.ts<br/>per-package]
  Extr[Extractors<br/>symbols, specs, gotchas, patterns]
  Embed[Embeddings<br/>optional]
  Store[(SurrealKV store<br/>~/.omnitron/kb.db)]
  Q[Query API]
  CLI[omnitron kb ...]
  MCP[MCP server]

  TS --> Extr
  Manifest --> Extr
  Extr --> Embed
  Extr --> Store
  Embed --> Store
  Store --> Q
  Q --> CLI
  Q --> MCP
```

## エントリの種類 {#entry-types}

| 種類 | 内容 | 例 |
| ---- | ---- | --- |
| **Symbol** | クラス、インターフェース、型、関数、enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | パッケージまたは機能モジュール | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | 標準的な開発レシピ | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | 既知の落とし穴＋重要な警告 | "Don't await inside @PostConstruct"（`@PostConstruct` 内で await しない） |
| **Spec** | 仕様ドキュメント | 「決済エンジン仕様 v0.2」 |
| **Doc** | 長文のMarkdownドキュメント | README、CONTRIBUTING、設計ドキュメント |

各エントリには、id、type、name、summary、body、related（相互参照）、source-location（ファイル＋行番号）が含まれます。

## パッケージごとの設定 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

各パッケージは、`kb/kb.config.ts` ファイルを通じて独自の抽出ルールを提供します。

```typescript
// packages/titan/kb/kb.config.ts
import { defineKnowledge } from '@omnitron-dev/kb';

export default defineKnowledge({
  module: 'titan',
  name: 'Titan Framework',
  tags: ['di', 'modules', 'lifecycle'],
  extract: {
    symbols: true,                                   // or an array of entry points
    decorators: ['Injectable', 'Module', 'Inject'],
    entryPoints: ['src/index.ts'],
  },
  specs: './specs',
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` は適切なデフォルト値（`symbols: true`、標準デコレータセット、`entryPoints: ['src/index.ts']`、`specs: './specs'`）を補完します。ディスカバリはワークスペース内のすべての `kb/kb.config.ts` を走査し、インデクサーがその結果を中央ストアに統合します。

## CLI {#cli}

```bash
# Build / rebuild the index:
omnitron kb index --full        # ignore cached manifests; reindex everything
omnitron kb index --watch       # incremental + watch for file changes

# Inspect the index:
omnitron kb status

# Test a query (hybrid full-text + semantic):
omnitron kb query "how do I expose a service over Netron with auth"

# Start the MCP server:
omnitron kb mcp                 # stdio MCP for AI agents
```

→ エージェント連携の詳細は [Omnitron MCP ページ](../omnitron/mcp.md)で解説しています。

## プログラマティック API {#programmatic-api}

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';   // store lives on a subpath

const store = new SurrealKbStore({ url: 'surrealkv://./.omnitron/kb.db' });
const kb    = new KnowledgeBase({ store, root: process.cwd() });
await kb.initialize();

// Build:
await kb.reindex({ full: false });   // { indexed, skipped }

// Query (question is a positional string; options are optional):
const results = await kb.query(
  'how do I make a service stream events to the browser',
  { maxResults: 10, scope: 'titan' },
);

// Direct lookups:
const api        = await kb.getApi('TitanAuthModule');     // ISymbolDoc | null
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

戻り値の形式はMCPツールのレスポンスと一致しています。詳細は [Omnitron MCP](../omnitron/mcp.md#kb-tools) を参照してください。

## ストアバックエンド {#store-backends}

| バックエンド | 用途 | 備考 |
| ------- | ---- | ----- |
| **SurrealKV**（デフォルト） | ローカル・シングルユーザー向け | ファイルベース。再起動後もデータが保持されます |
| **SurrealDB**（リモート） | チーム共有インデックス向け | 稼働中の SurrealDB インスタンスが必要です |
| **In-memory** | CI／テスト向け | 揮発性です |

ストアインターフェース（`IKbStore`）はプラガブルであり、型ごとの upsert メソッドに加えてハイブリッドな `query` を備えています。

```typescript
interface IKbStore {
  initialize(): Promise<void>;
  upsertModule(m: IModuleInfo): Promise<void>;
  upsertSymbols(s: ISymbolDoc[]): Promise<void>;
  upsertSpecs(s: ISpecDoc[]): Promise<void>;
  upsertChunks(c: ICodeChunk[]): Promise<void>;
  upsertGotchas(g: IGotchaDoc[]): Promise<void>;
  upsertPatterns(p: IPatternDoc[]): Promise<void>;
  upsertDependencies(d: IDependency[]): Promise<void>;
  query(question: string, embedding: number[] | null, options: IQueryOptions): Promise<IQueryResult>;
  getSymbol(name: string): Promise<ISymbolDoc | null>;
  getModule(path: string): Promise<IModuleInfo | null>;
  getGotchas(modulePath?: string): Promise<IGotchaDoc[]>;
  getPattern(name: string): Promise<IPatternDoc | null>;
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

同梱されている実装は `SurrealKbStore`（`@omnitron-dev/kb/surreal` から提供）のみです。任意のバックエンドストアを使用したい場合は `IKbStore` を実装してください。

## ハイブリッド検索 {#hybrid-search}

エントリごとに2つのインデックスを保持します。

| インデックス | ドライバー | ユースケース |
| ----- | ------ | -------- |
| **BM25 全文検索** | SurrealKV ネイティブ | 完全一致／部分一致の名前検索、キーワードクエリ |
| **セマンティック埋め込み** | オプション（設定されたモデルに依存） | 自由形式の質問、言い換え表現の検索 |

デフォルトのクエリは両方を実行し、結果を統合してランク付けします。純粋なキーワードクエリは埋め込みなしで動作しますが、セマンティックを考慮したクエリには埋め込みモデルの設定が必要です。

### 埋め込みモデルのセットアップ {#embedding-model-setup}

`KnowledgeBase` のデフォルトは `NullEmbeddingProvider`（セマンティックベクトルなし）です。セマンティック検索を有効にするには、実際のプロバイダーを渡してください。埋め込みプロバイダーは `@omnitron-dev/kb/embeddings` サブパスに含まれています。

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

同梱されているプロバイダーは `NullEmbeddingProvider`（デフォルト、パッケージルートからもエクスポートされています）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider`、`VoyageEmbeddingProvider` です。実際のプロバイダーが設定されていない場合、セマンティック検索は何も行いませんが、全文検索は引き続き機能します。

## ディスカバリ {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` は `reindex()` の実行中に内部でこれを呼び出します。コンストラクタは組み込みの横断的仕様（specs）へのパスを受け取り、`discover(workspaceRoot)` メソッドは手動で列挙することなくワークスペース内のすべての `kb/kb.config.ts` を検出します。

## 直接使用する場面 {#when-youd-use-this-directly}

- **カスタム MCP サーバーの構築** — 標準の kb ベースの上にプロジェクト固有のツールを追加する場合。
- **ドキュメントの自動生成** — KB エントリからプログラムによってドキュメントを生成する場合。
- **社内検索 UI** — kb クエリを検索ボックスに連携させる場合。
- **アーキテクチャレポート** — 「titan-auth に依存しているものは何か」をクエリして依存関係グラフを生成する場合。

ほとんどのユーザーにとっては、`omnitron kb mcp` CLI で十分です。

## パフォーマンス {#performance}

| 操作 | 所要時間 |
| -- | ---- |
| 1,000 個のソースファイルのインデックス化（フル） | 約 10〜30 秒 |
| 変更された 1 ファイルのインクリメンタル再インデックス | 約 50〜200 ms |
| 全文検索クエリ | 10 ms 未満 |
| セマンティッククエリ（埋め込みあり） | コールド時 約 50〜200 ms、ウォーム時 50 ms 未満 |
| MCP サーバー起動（コールド） | 約 1〜3 秒 |
| MCP ツール呼び出し（ウォーム） | 約 10〜50 ms |

処理コストの大部分は埋め込みモデルによるもので、それ以外の処理はほぼゼロに近いコストです。

## スタック内での位置づけ {#where-it-sits-in-the-stack}

```mermaid
flowchart LR
  Source[packages/**/*.ts]
  Source --> Kb[kb framework<br/>extract + index]
  Kb --> Store[(~/.omnitron/kb.db)]
  Store --> Mcp[omnitron kb mcp<br/>MCP server]
  Store --> CLI[omnitron kb query]
  Mcp --> Agents[Claude, IDE assistants, CI agents]
  CLI --> Operator[Operator at the terminal]
```

このストアは、人間とエージェントの双方のクエリに応答する単一のアーティファクトであり、個別の「エージェント用 API」は存在しません。

## 関連項目 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — このパッケージの上に構築されたエージェント連携機能
- [Omnitron / CLI ナレッジベース](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` コマンド
- [common](./common.md) — kb が内部で使用するユーティリティプリミティブ
