---
sidebar_position: 6
id: "ja/utilities/kb"
slug: "/ja/docs/utilities/kb"
title: "ナレッジベース (kb)"
description: "ナレッジベースフレームワーク — コードインテリジェンスとセマンティック検索。"
locale: "ja"
canonicalId: "utilities/kb"
canonicalSha256: "b2676b9caa170972"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript コードベースから構造化された知識を抽出・インデックス化・検索するためのナレッジベースフレームワークです。Omnitron の MCP サーバー（`omnitron kb mcp`）を支えており、エージェントがスタックの他の部分と同じプリミティブを使ってコードベースを推論できるようにします。

`packages/kb/src/` に対して検証済みです。

## 主な機能 {#what-it-does}

- TypeScript パッケージから構造化された知識（シンボル、モジュール、パターン、注意点、ドキュメント）を**抽出**します。
- 抽出した内容をハイブリッドの全文検索＋セマンティックストアに**インデックス化**します。
- 自然言語による質問や、正確なシンボル／パターン検索で**クエリ**します。

ディスク上の `.ts` ファイルから「X を行うための標準的な方法を見つける」という回答までをミリ秒単位でエンドツーエンドに実現します。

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

## エントリータイプ {#entry-types}

| タイプ | 内容 | 例 |
| ---- | ---- | ------- |
| **Symbol** | クラス、インターフェース、型、関数、列挙型 | `TitanError`, `IUserService`, `cuid()` |
| **Module** | パッケージまたは機能モジュール | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | 標準的な開発レシピ | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | 既知の落とし穴と重要な警告 | "Don't await inside @PostConstruct" |
| **Spec** | 仕様ドキュメント | "Payments engine spec v0.2" |
| **Doc** | 長文の Markdown ドキュメント | README、CONTRIBUTING、設計ドキュメント |

各エントリーには、id、type、name、summary、body、related（相互参照）、source-location（ファイル＋行）が含まれます。

## パッケージごとの設定 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

各パッケージは、`kb/kb.config.ts` ファイルから独自の抽出ルールを提供します：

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
});
```

`defineKnowledge` は妥当なデフォルト値（`symbols: true`、標準デコレーターセット、`entryPoints: ['src/index.ts']`、`specs: './specs'`）を補完します。（`relationships` は設定型に存在しますが、`v0.4.47` ではディスカバリーやインデックス作成では読み込まれません。）ディスカバリーはワークスペース内のすべての `kb/kb.config.ts` を探索し、インデクサーが結果を中央ストアに統合します。

## CLI {#cli}

```bash
# Build / rebuild the index:
omnitron kb index               # incremental reindex
omnitron kb index --full        # ignore cached manifests; reindex everything

# Inspect the index:
omnitron kb status

# Test a query (hybrid full-text + semantic):
omnitron kb query "how do I expose a service over Netron with auth"

# Start the MCP server:
omnitron kb mcp                 # stdio MCP for AI agents
```

*（注：`--watch` は CLI オプション解析で受け付けられ、型上にも `IKbModuleConfig.watchMode` が存在しますが、`v0.4.47` ではウォッチモードは実装されていません。`omnitron kb index` は 1 回だけ再インデックスを実行して終了します。）*

→ エージェント統合の詳細については、[Omnitron MCP ページ](../omnitron/mcp.md)を参照してください。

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
const matches    = await kb.searchSymbols('Auth', 'class');
const moduleInfo = await kb.getModule('packages/titan-auth');
const deps       = await kb.getDependencies('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` は `builtinSpecs` と `usePrebuilt` も受け付けます。`IQueryOptions.includeScores`、`IQueryResult.scores`、`IKbModuleConfig.watchMode`、および `IKbModuleConfig.additionalSpecs` は型上では宣言されていますが、`v0.4.47` では `NOT IMPLEMENTED` とマークされている点に注意してください。ルートエクスポートには `SpecsManager` と `SpecsParser` も含まれます。

戻り値の形式は MCP ツールのレスポンスと対応しています。[Omnitron MCP](../omnitron/mcp.md#kb-tools) を参照してください。

## ストアバックエンド {#store-backends}

| バックエンド | 使用場面 | 備考 |
| ------- | ---- | ----- |
| **SurrealKV**（デフォルト） | ローカル・シングルユーザー | ファイルベース；再起動後も維持されます |
| **SurrealDB**（リモート） | チーム共有インデックス | 稼働中の SurrealDB インスタンスが必要です |
| **In-memory** | CI／テスト | 揮発性 |

ストアインターフェース（`IKbStore`）はプラガブルであり、型ごとの upsert メソッドに加えてハイブリッド `query` を備えています：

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
  listPatterns(): Promise<IPatternDoc[]>;
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

`SurrealKbStore`（`@omnitron-dev/kb/surreal` から提供）は同梱されている唯一の実装です（`surrealdb` はオプションのピア依存関係であるため、`SurrealKbStore` を使用する場合はインストールしてください）。任意のバックエンドストアに kb を接続するには、`IKbStore` を実装します。SurrealDB スキーマを直接初期化または検査する用途向けに、`@omnitron-dev/kb/surreal` は `KB_SCHEMA` と `getVectorIndexSchema(dimensions)` もエクスポートしています。

## Titan DI 統合とサブパスエクスポート {#titan-di-and-subpaths}

Titan 上で動作するアプリケーションでは、`@omnitron-dev/kb/titan` のトークン（`KB_CONFIG`、`KB_STORE`、`KB_SERVICE`）を通じて `KnowledgeBase` または `KnowledgeBaseService` インスタンスを登録できます：

```typescript
import os from 'node:os';
import path from 'node:path';
import { Module } from '@omnitron-dev/titan/decorators';
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';
import { KB_SERVICE } from '@omnitron-dev/kb/titan';

const store = new SurrealKbStore({
  // Resolve home paths explicitly — `~` is not expanded automatically.
  url: `surrealkv://${path.join(os.homedir(), '.omnitron', 'kb.db')}`,
});
const kb = new KnowledgeBase({ store, root: process.cwd() });

@Module({
  providers: [[KB_SERVICE, { useValue: kb }]],
  exports: [KB_SERVICE],
})
export class KbAppModule {}
```

:::note{title="`v0.4.47` における `KnowledgeBaseModule.forRoot` の互換性"}
`@omnitron-dev/kb/titan` は `KnowledgeBaseModule.forRoot(...)` もエクスポートしていますが、これはクラスコンストラクタではなく `module: 'KnowledgeBaseModule'`（文字列）を設定します。Titan の `ModuleRegistry` は `DynamicModule.module` にクラスコンストラクタを要求するため（ただし Nexus は `{ provide, useValue }` プロバイダーオブジェクトをサポートしています）、上記のように `[TOKEN, { useValue }]` で `KnowledgeBase` / `SurrealKbStore` を直接登録してください。
:::

このパッケージには `kb-extract` CLI バイナリも同梱されており、パッケージルートから `KnowledgeBase` とともに `Indexer`、`SpecsManager`、`SpecsParser` をエクスポートしています。

より低レベルの抽出および仕様ツールは、専用のサブパスで公開されています：

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` およびパッケージマニフェスト探索ヘルパー |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## ハイブリッド検索 {#hybrid-search}

各エントリーにつき 2 つのインデックスがあります：

| インデックス | ドライバー | ユースケース |
| ----- | ------ | -------- |
| **BM25 全文検索** | SurrealKV ネイティブ | 完全一致／部分一致の名前検索、キーワードクエリ |
| **セマンティック埋め込み** | オプション（設定されたモデルに依存） | 自由形式の質問、言い換え検索 |

デフォルトのクエリは両方を実行し、結果を統合してランキングします。純粋なキーワードクエリは埋め込みなしで動作しますが、セマンティック対応クエリには埋め込みモデルの接続が必要です。

### 埋め込みモデルの設定 {#embedding-model-setup}

`KnowledgeBase` のデフォルトは `NullEmbeddingProvider`（セマンティックベクトルなし）です。セマンティック検索を有効にするには、実際のプロバイダーを渡してください。埋め込みプロバイダーは `@omnitron-dev/kb/embeddings` サブパスにあります：

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

同梱されているプロバイダーは `NullEmbeddingProvider`（デフォルト、パッケージルートからもエクスポート）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider`、および `VoyageEmbeddingProvider` です。実際のプロバイダーがない場合、セマンティック検索は何も実行しません（ノーオペレーション）が、全文検索は引き続き動作します。

## ディスカバリー {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` は `reindex()` の実行中にこれを内部で実行します。コンストラクタは組み込みの横断仕様へのパスを受け取り、`discover(workspaceRoot)` メソッドは手動で列挙することなくワークスペース内のすべての `kb/kb.config.ts` を検出します。

## 直接利用が適しているケース {#when-youd-use-this-directly}

- 標準の kb ベースの上にプロジェクト固有のツールを備えた**カスタム MCP サーバーの構築**。
- KB エントリーからプログラム的に**ドキュメントを生成**する場合。
- **内部検索 UI** — kb クエリを検索ボックスにパイプ接続する。
- **アーキテクチャレポート** — 「what depends on titan-auth」をクエリして依存関係グラフを生成する。

ほとんどのユーザーにとっては、`omnitron kb mcp` CLI で十分です。

## パフォーマンス {#performance}

| 操作 | 時間 |
| -- | ---- |
| 1,000 ソースファイルのインデックス作成（フル） | 約 10〜30 秒 |
| 変更された 1 ファイルのインクリメンタル再インデックス | 約 50〜200 ms |
| 全文検索クエリ | 10 ms 未満 |
| セマンティッククエリ（埋め込みあり） | コールド時 約 50〜200 ms、ウォーム時 50 ms 未満 |
| MCP サーバー起動（コールド） | 約 1〜3 秒 |
| MCP ツール呼び出し（ウォーム） | 約 10〜50 ms |

主なコストは埋め込みモデルであり、残りはほぼ無視できるレベルです。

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

人間向けのクエリもエージェント向けのクエリも同一のストア（アーティファクト）から提供されており、別の「エージェント API」は存在しません。

## 関連項目 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — このパッケージの上に構築されたエージェント統合
- [Omnitron / CLI ナレッジベース](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` コマンド
- [common](./common.md) — kb が内部で使用するユーティリティプリミティブ
