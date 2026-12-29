---
id: "ja/lumen/overview"
slug: "/ja/docs/lumen/overview"
title: "Lumen 概要"
description: "Lumen を使用して静的ドキュメントサイトを構築し、公開物に必要なパッケージを選択します。"
locale: "ja"
canonicalId: "lumen/overview"
canonicalSha256: "ed3d95d6f8827c51"
---

# Lumen {#lumen}

Lumen は、Omnitron のドキュメントコンパイラおよび公開システムです。Markdown および PDX ドキュメントのコーパスを、静的 HTML、ローカル検索インデックス、Markdown ミラー、およびエージェントが読み取り可能なエクスポートに変換します。型付きドキュメントツリーとコーパスグラフにより、これらの出力がルート、見出し、参照、およびアクセスメタデータと関連付けられます。

製品ドキュメントサイト、エンジニアリングナレッジベース、あるいは読みやすいページと構造化された再利用の両方を必要とする技術出版物などに活用できます。React アイランドにより、有用な箇所へインタラクティブなサンプルを追加できます。このウェブサイトでも Prism コンポーネントを用いてこの仕組みを採用しており、通常のドキュメントはインタラクティブなコントロールが読み込まれる前からそのまま読むことができます。

## 解決したい疑問から始める {#start-with-the-question-you-need-to-answer}

| 疑問 | 次に読むページ |
| --- | --- |
| ソースファイルからブラウザ表示までの間に何が行われますか？ | [アーキテクチャ](./architecture.md) で、パース、検証、射影、レンダリング、アクティベーションの流れを解説しています |
| どの機能がそのまま使えて、どこにアプリケーション側の実装が必要ですか？ | [ユースケース](./use-cases.md) で、静的公開と認証付きサービスの違いを整理しています |
| 他のドキュメントツールと比較してどう異なりますか？ | [技術比較](./comparison.md) で、レンダリング、オーサリング、検索、運用コストを検証しています |
| 実際に操作できる機能にはどのようなものがありますか？ | [ショーケース](./showcase.md) に動作するサンプルと実行境界の説明を掲載しています |
| ページはどのように記述しますか？ | [オーサリング](./authoring.md) で、ディレクティブ、型付きサンプル、数式、プレイグラウンドを解説しています |

## 境界を選択する {#choose-the-boundary}

| パッケージ | 責務 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX パース、型付きノード、HTML/Markdown/Typst 変換、シンタックスハイライト、数式およびダイアグラムのサポート |
| `@omnitron-dev/lumen` | コーパスグラフ、検証ゲート、静的生成、および CLI |
| `@omnitron-dev/lumen-ui` | ドキュメントレイアウト、ローカル検索 UI、および選択的にアクティベートされるアイランド向けの共有 React コンテキスト |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan アプリケーション内で Netron 経由で公開されるドキュメントサービス、アクセス射影、リビジョン対応編集、および HTTP MCP アダプター |
| `@omnitron-dev/lumen-migrate` | Docusaurus コンテンツの変換およびルート・アンカーの比較 |

Prism は React コンポーネントシステム、デザイントークン、およびリサーチ・ドキュメント用コントロールを提供し、Lumen はドキュメントと公開のライフサイクルを提供します。両者の役割は相互補完的です。

静的ビルドには Titan サーバーは不要です。アプリケーションで認証付きのドキュメントサービスが必要になった場合のみ Titan-Lumen を追加してください。公開された静的アーティファクトはそのファイルを受け取った誰もが読み取れるため、特権付きビルドにはそれに応じたホスティング境界が必要です。

## ドキュメントサイトを構築する {#build-a-document-site}

1 つのドキュメントと 1 つの設定ファイルから始めましょう。ソースディレクトリによってドキュメントのルートが決まります。デフォルトのルートルールでは、`docs/intro.md` は `/docs/intro` になります。

:::filetree{title="エンジニアリングマニュアル"}
- `docs/` — 公開ドキュメントソース
  - `intro.md` — 最初のページ
- `lumen.config.ts` — ビルド設定
:::

入力ディレクトリと出力ディレクトリを明示的に設定します（`defineLumenConfig` のデフォルト値は、`outDir` が `'dist'`、`url` が `'http://localhost:3000'`、`baseUrl` が `'/'`、`trailingSlash` が `false`、`theme.defaultMode` が `'dark'` です）。

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'dist',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check [--root <dir>] [--json | --format json] [--strict] [--gates <names>]
lumen build [--root <dir>] [--outDir <dir>]
lumen dev   [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen serve [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen pdf   --outDir <dir> [--root <dir>]
lumen types --outDir <dir> [--root <dir>]   # emits lumen-corpus.d.ts (LumenDocumentId, LumenRoutePath, LumenMathObjectId)
lumen mcp   --stdio [--root <dir>]
```

主な `lumen.config.ts` オプション（`LumenUserConfigSchema`）：`title`、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`clientEntry`、`documentIndex`、`islands`、`examples`（`sources`、`language`、`labels`）、`stylesheets`、`sidebars`（`collapsed`/`href` を持つ `doc`/`link`/`category`）、`katexMacros`、`locales`、`defaultLocale`、`theme`（`defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes`、および `pdf: { paperSections }`。

`build` は、出力を公開する前に無効なルートや壊れた内部リンクを拒否します。`serve` は既存のビルドをプレビューするものであり、バックエンドを起動したりサイトをデプロイしたりはしません。`dev` は監視対象のコンテンツを再ビルドし、ローカルプレビューをリロードします。ビルド設定を変更した後は再起動してください。

## コーパスを読み取り再利用する {#read-and-reuse-the-corpus}

すべての公開ドキュメントには Markdown ミラーが存在します。[このページの Markdown 版](/ja/docs/lumen/overview.md)、[エージェント向けインデックス](https://omnitron.dev/llms.txt)、および[完全な公開コーパス](https://omnitron.dev/llms-full.txt)は、サイトと同じ公開射影から生成されています。

HTML ページと並べて Markdown ミラーを開き、見出しを比較してみてください。エージェント向けインデックスは個々のドキュメントにリンクしており、完全な公開コーパスは単一のダウンロードを必要とするクライアント向けにそれらを結合したものです。

静的ビルドのデフォルトの閲覧対象（audience）は匿名（anonymous）です。制限付きドキュメントおよびセクションは、HTML、検索インデックス、またはエージェント向けエクスポートが生成される前に射影によって除外されます。公開コンテンツやクライアント props にシークレット情報を含めないでください。

## ローカル MCP アクセス {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

公式 MCP SDK が `search_corpus`、`get_document`、および `lumen_inspect_ast` を提供します。リソースパスはコーパス相対（例：`lumen://corpus/docs/intro.md`）です。ローカルエンドポイントは匿名射影のみを公開するため、制限付きドキュメントやセクションは検索結果、リソース、AST 出力には含まれません。存在しないコーパスや無効なコーパスは起動時に拒否されます。

プロセスを起動する側がこのローカル信頼境界を管理します。呼び出し元が指定したロールによってアクセスが付与されることはありません。Netron 経由の認証付きライブ呼び出しには Titan-Lumen のアダプターを使用してください。両アダプターは分離された Node 専用の `@omnitron-dev/lumen-ast/mcp` エントリポイント（`createLumenMcpServer`、`registerLumenMcp`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）を共有しており、AST ルートおよびブラウザ用エントリはサーバー SDK をインポートしません。診断出力は stderr に送られ、トランスポートは改行が到着する前であっても 1 MiB のバッファ上限を超える入力を検知すると接続を閉じます。

`createLumenMcpServer(corpus, identity)` は、サーバー全体に `maxToolInputElements: 128` の制限を持つスタンドアロンの `McpServer` を構築します。アプリケーションがすでに独自のツール、リソース、およびホスト側 `maxToolInputElements` を備えた `McpServer` を所有している場合は、`server.connect(transport)` の**前**に `registerLumenMcp(server, corpus)` を呼び出してください（接続後に呼び出すと例外がスローされます）。

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

各 Lumen ツール（`search_corpus`、`get_document`、`lumen_inspect_ast`）は、厳格な Zod バリデーションの前に独自の再帰的 128 要素引数上限を適用しつつ、`tools/list` の正確な JSON Schema を保持します（ホスト側の `maxToolInputElements` がそれより低い場合はそちらが先に適用されます。トランスポートのバイト数制限は別途設定されます）。`registerLumenMcp` は、ツール名 `search_corpus`、`get_document`、`lumen_inspect_ast`、リソーステンプレート `'corpus'`、および URI プレフィックス `lumen://corpus/` を予約します。名前の競合が発生した場合（同じサーバーに 2 つ目のコーパスを登録しようとした場合を含む）、その呼び出し中に追加されたすべてのエントリをロールバックし、既存のサーバー機能およびハンドラーを変更せずに残します。ホストアプリケーションは引き続き、認証、トランスポートのセットアップ、シャットダウン、およびサーバーごとに 1 つの認可済みコーパス射影を提供する責務を負います。

## プログラマティックなコーパス・ビルド API {#programmatic-corpus-and-build-api}

Lumen を直接組み込むサイトやツールは、コーパスグラフ、検証ゲート、静的ビルダー、および CLI ランナーをプログラムから呼び出すことができます。

| エントリポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

### 数学論文と代替証明 {#mathematical-publications}

`CorpusGraph` は、複数の版（edition）やロケールにわたって公開された数学的主張（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`）を追跡し、ソースドキュメントが置換または削除されたときに裏付け（support）を再計算できます。

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

制限された閲覧対象に対して `getMathSupport` を確認する前に `projectCorpus(graph, { roles })` をクエリし、除外されたソースが証明の裏付けを提供できないようにしてください。複数の版で同じアンカーを共有している場合は `resolveMathRef(anchor, docId)` を使用します。

## 現在の境界 {#current-boundaries}

CLI には、動作する静的生成、コーパスチェック、公開エクスポート、ローカル MCP、PDF エクスポート、および生成された識別子型が備わっています。より高度なサービスは個別の統合として提供されます。Titan-Lumen はアプリケーション内で設定する必要があり、エディターコンポーネント単体では永続化サービスは作成されません。

ロケールメタデータ、翻訳の鮮度（staleness）チェック、およびロケールごとの Pagefind インデックス作成が組み込まれています（ICU 日本語セグメンテーションが利用可能な場合のロケールごとのタイトルインデックスおよび検証済み日本語セグメンテーションテーブルを含みます）。一方で、翻訳作成ワークフロー、ロケール切り替え UI、およびドキュメントのバージョニングは引き続きサイトレベルの統合領域です。多言語検索の動作は明示的に検証してください。同様に、コードフェンスはテスト済みのプログラムではありません。`codeExamplesGate` は空のトップレベルサンプルをチェックし、Twoslash は明示的にマークされたフェンスのみを解析します。[検証の境界](./architecture.md#what-checks-prove)も参照してください。

## 関連項目 {#continue}

- [アーキテクチャと検証](./architecture.md)
- [デプロイの選択肢とユースケース](./use-cases.md)
- [技術比較](./comparison.md)
- [動作するショーケース](./showcase.md)
- [オーサリングリファレンス](./authoring.md)
- [このサイトのビルド](./this-site.md)
- [公開パッケージの正確なエクスポート一覧](../reference/api-index.mdx)
