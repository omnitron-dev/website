---
sidebar_position: 6
id: "ja/utilities/kb"
slug: "/ja/docs/utilities/kb"
title: "ナレッジベース（kb）"
description: "コードインテリジェンスとセマンティック検索を備えたナレッジベースフレームワーク。"
locale: "ja"
canonicalId: "utilities/kb"
canonicalSha256: "f2baf841bf6a5927"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript コードベースから構造化されたインテリジェンスを抽出、インデックス化、およびクエリするためのナレッジベースフレームワークです。Omnitron の MCP サーバー（`omnitron kb mcp`）の基盤として動作し、エージェントがスタックの他の部分と同じプリミティブを使用してコードベースを推論できるようにします。

`packages/kb/src/` に対して検証済みです。

## 機能概要 {#what-it-does}

- TypeScript パッケージから構造化ナレッジ（シンボル、モジュール、パターン、注意点、ドキュメント）を**抽出**します。
- 抽出した情報をハイブリッドの全文検索＋セマンティックストアに**インデックス化**します。
- 自然言語による質問や正確なシンボル／パターンのルックアップで**クエリ**を実行します。

ディスク上の `.ts` ファイルから「X を行うための標準的な方法を見つける」といった回答の取得までを、エンドツーエンドで数ミリ秒のうちに行います。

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
| **Gotcha** | 既知の落とし穴＋重要な警告 | "Don't await inside @PostConstruct" |
| **Spec** | 仕様ドキュメント | "Payments engine spec v0.2" |
| **Doc** | 長文の Markdown | README、CONTRIBUTING、設計ドキュメント |

各エントリーには、id、type、name、summary、body、related（相互参照）、source-location（ファイル＋行）が含まれます。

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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` は適切なデフォルト値（`symbols: true`、標準デコレーターセット、`entryPoints: ['src/index.ts']`、`specs: './specs'`）を補完します。ディスカバリーはワークスペース内のすべての `kb/kb.config.ts` を走査し、インデクサーがその結果を中央ストアにマージします。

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

戻り値の形式は MCP ツールのレスポンスと一致します — [Omnitron MCP](../omnitron/mcp.md#kb-tools) を参照してください。

## ストアバックエンド {#store-backends}

| バックエンド | 用途 | 備考 |
| ------- | ---- | ----- |
| **SurrealKV**（デフォルト） | ローカルのシングルユーザー向け | ファイルベース。再起動後も永続化 |
| **SurrealDB**（リモート） | チーム共有インデックス向け | 稼働中の SurrealDB インスタンスが必要 |
| **インメモリ** | CI / テスト向け | 揮発性 |

ストアインターフェース（`IKbStore`）はプラガブルであり、タイプ固有の upsert メソッドとハイブリッドな `query` を備えています。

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

`SurrealKbStore`（`@omnitron-dev/kb/surreal` から提供）が唯一同梱されている実装です（`surrealdb` はオプショナルなピア依存関係であるため、`SurrealKbStore` を使用する場合はインストールしてください）。任意のバックエンドストアに向けて kb を接続するには、`IKbStore` を実装してください。`@omnitron-dev/kb/surreal` は、SurrealDB スキーマを直接初期化または検査する際に利用できる `KB_SCHEMA` と `getVectorIndexSchema(dimensions)` もエクスポートしています。

## Titan DI 統合とサブパスエクスポート {#titan-di-and-subpaths}

Titan 上で動作するアプリケーションは、`@omnitron-dev/kb/titan` を通じてナレッジベースを直接登録できます。

```typescript
import os from 'node:os';
import path from 'node:path';
import { Module } from '@omnitron-dev/titan/decorators';
import {
  KnowledgeBaseModule,
  KnowledgeBaseService,
  KB_SERVICE,
  KB_STORE,
  KB_CONFIG,
} from '@omnitron-dev/kb/titan';

@Module({
  imports: [
    KnowledgeBaseModule.forRoot({
      // Resolve home paths explicitly — `forRoot` passes `surrealkv://${dbPath}`
      // verbatim without expanding `~`.
      dbPath: path.join(os.homedir(), '.omnitron', 'kb.db'),
      root: process.cwd(),
      autoIndex: true,
    }),
  ],
})
export class KbAppModule {}
```

`KnowledgeBaseModule.forRoot` は、`KB_CONFIG`、`KB_STORE`（`SurrealKbStore` をバックエンドとする）、および `KB_SERVICE`（`KnowledgeBaseService`）をシングルトンとして登録します。このパッケージには `kb-extract` CLI バイナリも含まれており、パッケージルートからは `KnowledgeBase` とともに `Indexer` もエクスポートされています。

より低レベルな抽出および仕様関連のツール群は、専用のサブパスで公開されています。

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` およびパッケージマニフェスト検出ヘルパー |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## ハイブリッド検索 {#hybrid-search}

エントリーごとに 2 つのインデックスが用意されています。

| インデックス | ドライバー | ユースケース |
| ----- | ------ | -------- |
| **BM25 全文検索** | SurrealKV ネイティブ | 完全一致／部分一致の名前検索、キーワードクエリ |
| **セマンティックエンベディング** | オプション（構成されたモデルに依存） | 自由形式の質問、言い換え表現 |

デフォルトのクエリは両方を実行し、結果を統合してランキングします。純粋なキーワードクエリはエンベディングなしでも動作しますが、セマンティック対応のクエリにはエンベディングモデルの接続が必要です。

### エンベディングモデルのセットアップ {#embedding-model-setup}

`KnowledgeBase` のデフォルトは `NullEmbeddingProvider`（セマンティックベクトルなし）です。セマンティック検索を有効にするには、実際のプロバイダーを渡してください。エンベディングプロバイダーは `@omnitron-dev/kb/embeddings` サブパスに配置されています。

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

同梱されているプロバイダーは、`NullEmbeddingProvider`（デフォルト、パッケージルートからもエクスポート）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider`、および `VoyageEmbeddingProvider` です。実際のプロバイダーを指定しない場合、セマンティック検索は何も行いませんが、全文検索は引き続き動作します。

## ディスカバリー {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` は `reindex()` の実行中にこれを内部で呼び出します。コンストラクターは組み込みの横断的仕様（cross-cutting specs）へのパスを受け取り、`discover(workspaceRoot)` メソッドは手動で列挙することなくワークスペース内のすべての `kb/kb.config.ts` を検出します。

## 直接利用するケース {#when-youd-use-this-directly}

- 標準の kb ベースの上にプロジェクト固有のツールを備えた**カスタム MCP サーバーの構築**。
- KB エントリーからの**ドキュメントのプログラマティックな生成**。
- **内部検索 UI** — kb クエリを検索ボックスに接続します。
- **アーキテクチャレポート** — 「what depends on titan-auth」のようなクエリを実行して依存関係グラフを生成します。

ほとんどのユーザーにとっては、`omnitron kb mcp` CLI で十分です。

## パフォーマンス {#performance}

| 操作 | 時間 |
| -- | ---- |
| 1,000 個のソースファイルのインデックス作成（フル） | 約 10〜30 秒 |
| 変更された 1 ファイルのインクリメンタル再インデックス | 約 50〜200 ミリ秒 |
| 全文検索クエリ | 10 ミリ秒未満 |
| セマンティッククエリ（エンベディングあり） | コールド時 約 50〜200 ミリ秒、ウォーム時 50 ミリ秒未満 |
| MCP サーバー起動（コールド） | 約 1〜3 秒 |
| MCP ツール呼び出し（ウォーム） | 約 10〜50 ミリ秒 |

支配的なコストはエンベディングモデルであり、それ以外の処理の負荷はほぼ無視できます。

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

ストアは人間とエージェント双方のクエリにサービスを提供する同一の成果物であり、独立した「エージェント用 API」は存在しません。

## 関連項目 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — このパッケージの上に構築されたエージェント統合
- [Omnitron / CLI ナレッジベース](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` コマンド
- [common](./common.md) — kb が内部で使用するユーティリティプリミティブ
