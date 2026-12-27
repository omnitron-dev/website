---
sidebar_position: 6
id: "ja/utilities/kb"
slug: "/ja/docs/utilities/kb"
title: "ナレッジベース (kb)"
description: "ナレッジベースフレームワーク — コードインテリジェンス + セマンティック検索。"
locale: "ja"
canonicalId: "utilities/kb"
canonicalSha256: "2ef79f704acf7e0d"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScriptコードベースから構造化されたインテリジェンスを抽出、インデックス化、クエリするためのナレッジベースフレームワークです。OmnitronのMCPサーバー（`omnitron kb mcp`）の基盤となっており、エージェントがスタックの他の部分と同じプリミティブを使用してコードベースを推論できるようになります。

`packages/kb/src/` に対して検証済みです。

## 主な機能 {#what-it-does}

- TypeScriptパッケージから構造化されたナレッジ（シンボル、モジュール、パターン、注意点、ドキュメント）を**抽出**します。
- 抽出したデータを全文検索とセマンティック検索を組み合わせたハイブリッドストアに**インデックス化**します。
- 自然言語での質問や、正確なシンボル／パターン検索による**クエリ**を実行します。

ディスク上の `.ts` ファイルから「Xを行うための標準的な方法を探す」といった質問への回答まで、エンドツーエンドで数ミリ秒のうちに処理します。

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

## エントリーの種類 {#entry-types}

| 種類 | 内容 | 例 |
| ---- | ---- | --- |
| **Symbol** | クラス、インターフェース、型、関数、enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | パッケージまたは機能モジュール | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | 標準的な開発レシピ | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | 既知の落とし穴と重要な警告 | "@PostConstruct 内で await しない" |
| **Spec** | 仕様ドキュメント | "決済エンジン仕様 v0.2" |
| **Doc** | 長文のMarkdownドキュメント | README、CONTRIBUTING、設計ドキュメント |

各エントリーは id、type、name、summary、body、related（相互参照）、source-location（ファイル＋行番号）で構成されます。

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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` は適切なデフォルト値（`symbols: true`、標準のデコレーターセット、`entryPoints: ['src/index.ts']`、`specs: './specs'`）を補完します。ディスカバリー機能はワークスペース内のすべての `kb/kb.config.ts` を探索し、インデクサーがその結果を中央ストアに統合します。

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

→ エージェント連携の詳細は、[Omnitron MCPページ](../omnitron/mcp.md)で詳しく解説しています。

## プログラマティックAPI {#programmatic-api}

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
| **SurrealKV**（デフォルト） | ローカル・シングルユーザー | ファイルベース。再起動後もデータが保持されます |
| **SurrealDB**（リモート） | チーム共有インデックス | 稼働中のSurrealDBインスタンスが必要です |
| **インメモリ** | CI / テスト | 揮発性 |

ストアインターフェース（`IKbStore`）はプラガブルであり、型固有のupsertメソッドとハイブリッドな `query` を備えています：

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

標準で提供されている実装は `SurrealKbStore`（`@omnitron-dev/kb/surreal`）のみです。任意のバックエンドストアを使用したい場合は `IKbStore` を実装してください。`@omnitron-dev/kb/surreal` は、SurrealDBスキーマを直接初期化または検査するための `KB_SCHEMA` と `getVectorIndexSchema(dimensions)` もエクスポートしています。

## Titan DI連携とサブパスエクスポート {#titan-di-and-subpaths}

Titan上で動作するアプリケーションは、`@omnitron-dev/kb/titan` を通じてナレッジベースを直接登録できます：

```typescript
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
      dbPath: '~/.omnitron/kb.db',
      root: process.cwd(),
      autoIndex: true,
    }),
  ],
})
export class KbAppModule {}
```

`KnowledgeBaseModule.forRoot` は、`KB_CONFIG`、`KB_STORE`（`SurrealKbStore` ベース）、および `KB_SERVICE`（`KnowledgeBaseService`）をシングルトンとして登録します。

より低レベルの抽出ツールや仕様管理ツールは、専用のサブパスで公開されています：

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## ハイブリッド検索 {#hybrid-search}

エントリーごとに2つのインデックスが作成されます：

| インデックス | ドライバー | ユースケース |
| ----- | ------ | -------- |
| **BM25全文検索** | SurrealKVネイティブ | 完全一致・部分一致の名前検索、キーワードクエリ |
| **セマンティック埋め込み** | オプション（設定されたモデルに依存） | 自由形式の質問、言い換え表現 |

デフォルトのクエリは両方を実行し、結果を統合してランキングします。純粋なキーワードクエリは埋め込みモデルなしでも動作しますが、意味を考慮したセマンティック検索には埋め込みモデルの設定が必要です。

### 埋め込みモデルのセットアップ {#embedding-model-setup}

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

同梱されているプロバイダーは、`NullEmbeddingProvider`（デフォルト、パッケージルートからもエクスポート）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider`、および `VoyageEmbeddingProvider` です。実際のプロバイダーを設定しない場合、セマンティック検索は何も行いませんが、全文検索は引き続き動作します。

## ディスカバリー {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` は `reindex()` の実行中に内部でこれを呼び出します。コンストラクターは組み込みの横断的仕様へのパスを受け取り、`discover(workspaceRoot)` メソッドは手動でリストアップすることなくワークスペース内のすべての `kb/kb.config.ts` を検出します。

## 直接利用するケース {#when-youd-use-this-directly}

- 標準のkb基盤の上にプロジェクト固有のツールを備えた**カスタムMCPサーバーの構築**。
- KBエントリーからのプログラムによる**ドキュメント生成**。
- **社内検索UI** — kbクエリを検索ボックスに連携します。
- **アーキテクチャレポート** — 「titan-authに依存しているものは何か」といったクエリで依存関係グラフを生成します。

ほとんどのユーザーにとっては、`omnitron kb mcp` CLIだけで十分です。

## パフォーマンス {#performance}

| 操作 | 所要時間 |
| -- | ---- |
| 1,000ソースファイルのインデックス作成（フル） | 約10〜30秒 |
| 変更された1ファイルの増分再インデックス作成 | 約50〜200 ms |
| 全文検索クエリ | 10 ms未満 |
| セマンティッククエリ（埋め込みあり） | コールド時 約50〜200 ms、ウォーム時 50 ms未満 |
| MCPサーバー起動（コールド） | 約1〜3秒 |
| MCPツール呼び出し（ウォーム） | 約10〜50 ms |

処理時間の大部分は埋め込みモデルによるものであり、それ以外の処理コストはほぼゼロです。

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

このストアは人間とエージェントの両方のクエリに応答する単一の成果物であり、別途「エージェント専用API」を用意する必要はありません。

## 関連項目 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — このパッケージの上に構築されたエージェント連携機能
- [Omnitron / CLIナレッジベース](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` コマンド
- [common](./common.md) — kbが内部で使用するユーティリティプリミティブ
