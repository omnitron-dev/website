---
sidebar_position: 6
id: "ja/utilities/kb"
slug: "/ja/docs/utilities/kb"
title: "kb（ナレッジベース）"
description: "コードインテリジェンスとセマンティック検索を備えたナレッジベースフレームワークです。"
locale: "ja"
canonicalId: "utilities/kb"
canonicalSha256: "7d5d37fce2df8cbd"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript コードベースから構造化されたインテリジェンスを抽出、インデックス化、およびクエリするためのナレッジベースフレームワークです。Omnitron の MCP サーバー（`omnitron kb mcp`）の基盤となっており、エージェントはスタックの他の部分と同じプリミティブを使用してコードベースを推論できます。

`packages/kb/src/` に対して検証済みです。

## 主な機能 {#what-it-does}

- TypeScript パッケージから構造化知識（シンボル、モジュール、パターン、注意点、ドキュメント）を**抽出**します。
- 抽出したデータをハイブリッドの全文検索＋セマンティック検索ストアに**インデックス化**します。
- 自然言語による質問や、正確なシンボル／パターン検索で**クエリ**を実行します。

エンドツーエンドで、ディスク上の `.ts` ファイルから「X を行うための標準的な方法を見つける」といった回答をミリ秒単位で返します。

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
| ---- | ---- | ------- |
| **Symbol** | クラス、インターフェース、型、関数、列挙型 | `TitanError`, `IUserService`, `cuid()` |
| **Module** | パッケージまたは機能モジュール | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | 標準的な開発レシピ | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | 既知の落とし穴と重要な警告 | "Don't await inside @PostConstruct" |
| **Spec** | 仕様ドキュメント | "Payments engine spec v0.2" |
| **CodeChunk** (`chunk`) | 検索／埋め込み用のソースコードチャンク | 抽出されたファイル／セクションのスニペット |

クエリ可能な `IKnowledgeEntry` レコードは、`id`、`kind`（`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`）、`module`、`title`、`content`、`tags`、および `tokens` を保持します（`filePath` と `line` は `ISymbolDoc` に格納されます）。

## パッケージごとの設定 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

各パッケージは、`kb/kb.config.ts` ファイルから独自の抽出ルールを提供します。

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

`defineKnowledge` は適切なデフォルト値（`symbols: true`、標準デコレーターセット、`entryPoints: ['src/index.ts']`、`specs: './specs'`）を補完します（`relationships` は設定型に存在しますが、`v0.4.48` ではディスカバリやインデックス化によって読み取られません）。ディスカバリはワークスペース内のすべての `kb/kb.config.ts` を走査し、インデクサーがその結果を中央ストアにマージします。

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

*（注: `--watch` は CLI オプション解析で受け付けられ、`IKbModuleConfig.watchMode` も型に存在しますが、`v0.4.48` ではウォッチモードは実装されていません。`omnitron kb index` は 1 回の再インデックスを実行して終了します。）*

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
const moduleInfo = await kb.getModule('titan-auth');       // config.module from kb/kb.config.ts
const deps       = await kb.getDependencies('titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` は `builtinSpecs` と `usePrebuilt` も受け付けます。`IQueryOptions.includeScores`、`IQueryResult.scores`、`IKbModuleConfig.watchMode`、および `IKbModuleConfig.additionalSpecs` は型上には宣言されていますが、`v0.4.48` では `NOT IMPLEMENTED` としてマークされている点にご注意ください。ルートエクスポートには `SpecsManager` と `SpecsParser` も含まれます。

戻り値の形式は MCP ツールのレスポンスと一致しています。詳細は [Omnitron MCP](../omnitron/mcp.md#kb-tools) を参照してください。

## ストアバックエンド {#store-backends}

| バックエンド | 用途 | 備考 |
| ------- | ---- | ----- |
| **SurrealKV**（デフォルト） | ローカル・シングルユーザー | ファイルベース、再起動後もデータを保持 |
| **SurrealDB**（リモート） | 共有チームインデックス | 稼働中の SurrealDB インスタンスが必要 |
| **In-memory** | CI / テスト | 揮発性 |

ストアインターフェース（`IKbStore`）はプラガブルであり、型固有の upsert メソッドとハイブリッドな `query` を備えています。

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

`SurrealKbStore`（`@omnitron-dev/kb/surreal` から提供）が唯一の標準実装です（`surrealdb` はオプションのピア依存関係であるため、`SurrealKbStore` を使用する場合はインストールしてください）。任意のバックエンドストアに kb を接続するには、`IKbStore` を実装します。SurrealDB スキーマを直接初期化または検査する場合は、`@omnitron-dev/kb/surreal` から `KB_SCHEMA` と `getVectorIndexSchema(dimensions)` もエクスポートされています。

## Titan DI 統合とサブパスエクスポート {#titan-di-and-subpaths}

Titan 上で動作するアプリケーションは、`@omnitron-dev/kb/titan` のトークン（`KB_CONFIG`、`KB_STORE`、`KB_SERVICE`）を通じて `KnowledgeBase` または `KnowledgeBaseService` インスタンスを登録できます。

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

:::note{title="`v0.4.48` における `KnowledgeBaseModule.forRoot` の互換性"}
`@omnitron-dev/kb/titan` は `KnowledgeBaseModule.forRoot(...)` もエクスポートしていますが、これは `DynamicModule.module` にクラスコンストラクタではなく文字列 `'KnowledgeBaseModule'` を設定します。Titan の `ModuleRegistry` は `DynamicModule.module` にクラスコンストラクタを必要とするため（Nexus は `{ provide, useValue }` プロバイダーオブジェクトをサポートしていますが）、上記のように `[TOKEN, { useValue }]` を使って `KnowledgeBase` / `SurrealKbStore` を直接登録してください。
:::

このパッケージは `kb-extract` CLI バイナリも同梱しており、パッケージルートから `KnowledgeBase` とともに `Indexer`、`SpecsManager`、`SpecsParser` をエクスポートしています。

低レベルの抽出および仕様関連のツールは、専用のサブパスで公開されています。

| エントリポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` およびパッケージマニフェストのディスカバリヘルパー |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## ハイブリッド検索 {#hybrid-search}

`SurrealKbStore.query()` には 2 つの検索パスがあります。

| 検索パス | ドライバー | ユースケース |
| ----------- | ------ | -------- |
| **部分文字列フィルター** | `spec`、`symbol`、`gotcha`、`pattern` に対する `string::contains` | 大文字・小文字を区別しないキーワード検索および完全／部分シンボル一致 |
| **セマンティック埋め込み** | `spec` に対するオプションの HNSW コサイン KNN（`SurrealKbStore` に `embeddingDimension` が必要） | 自由形式の質問、言い換え検索 |

デフォルトでは、`query()` は `spec`、`symbol`、`gotcha`、`pattern`（`chunk` は除く）に対して大文字・小文字を区別しない部分文字列マッチングを実行し、その後オプションで `spec` から重複排除された HNSW コサイン類似度の一致結果を、統合スコアによる再ランキングなしで追加します（`v0.4.48` には BM25 全文検索インデックスはありません）。純粋なキーワードクエリは埋め込みなしで動作しますが、セマンティック一致には埋め込みプロバイダーと、`SurrealKbStore` 上の一致する `embeddingDimension` の両方が必要です。

### 埋め込みモデルのセットアップ {#embedding-model-setup}

`KnowledgeBase` のデフォルトは `NullEmbeddingProvider`（セマンティックベクトルなし）です。セマンティック検索を有効にするには、`@omnitron-dev/kb/embeddings` から実際のプロバイダーを渡し、**かつ** `SurrealKbStore` に `embeddingDimension` を設定して、`store.initialize()` が HNSW ベクトルインデックスを作成するようにします。

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const store = new SurrealKbStore({
  url:                'surrealkv://./.omnitron/kb.db',
  embeddingDimension: embeddings.dimension,
});

const kb = new KnowledgeBase({ store, root: process.cwd(), embeddings });
```

同梱されているプロバイダーは、`NullEmbeddingProvider`（デフォルト、パッケージルートからもエクスポート）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider`、および `VoyageEmbeddingProvider` です。実際のプロバイダーがない場合、セマンティック検索は何も行いませんが、全文検索は引き続き機能します。

## ディスカバリ {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` は `reindex()` の実行中にこれを内部で実行します。コンストラクタは組み込みの横断的仕様（cross-cutting specs）へのパスを受け取り、`discover(workspaceRoot)` メソッドは手動でリストアップしなくてもワークスペース内のすべての `kb/kb.config.ts` を検出します。

## 直接利用するケース {#when-youd-use-this-directly}

- 標準の kb ベースの上にプロジェクト固有のツールを備えた**カスタム MCP サーバーの構築**。
- KB エントリからのプログラムによる**ドキュメント生成**。
- **内部検索 UI** — kb クエリを検索ボックスに接続。
- **アーキテクチャレポート** — 「what depends on titan-auth」をクエリして依存関係グラフを生成。

ほとんどのユーザーにとっては、`omnitron kb mcp` CLI で十分です。

## パフォーマンス {#performance}

| 操作 | 時間 |
| -- | ---- |
| 1,000 ソースファイルのインデックス作成（フル） | 約 10〜30 秒 |
| 変更された 1 ファイルのインクリメンタル再インデックス | 約 50〜200 ms |
| 全文クエリ | 10 ms 未満 |
| セマンティッククエリ（埋め込みあり） | コールド時 約 50〜200 ms、ウォーム時 50 ms 未満 |
| MCP サーバー起動（コールド） | 約 1〜3 秒 |
| MCP ツール呼び出し（ウォーム） | 約 10〜50 ms |

埋め込みモデルが主なコストであり、その他の処理はほぼゼロコストです。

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

ストアは人間とエージェントの両方のクエリに対応する同一のアーティファクトであり、個別の「エージェント API」は存在しません。

## 関連項目 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — このパッケージ上に構築されたエージェント統合
- [Omnitron / CLI ナレッジベース](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` コマンド
- [common](./common.md) — kb が内部で使用するユーティリティプリミティブ
