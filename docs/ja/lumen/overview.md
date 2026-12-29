---
id: "ja/lumen/overview"
slug: "/ja/docs/lumen/overview"
title: "Lumen の概要"
description: "Lumen を使用して静的ドキュメントサイトを構築し、公開物に必要なパッケージを選択します。"
locale: "ja"
canonicalId: "lumen/overview"
canonicalSha256: "7ab9cb53ee60c56d"
---

# Lumen {#lumen}

Lumen は Omnitron のドキュメントコンパイラおよびパブリッシングシステムです。Markdown や PDX ドキュメントのコーパスを、静的 HTML、ローカル検索インデックス、Markdown ミラー、およびエージェントが読み取り可能なエクスポートへと変換します。型付きドキュメントツリーとコーパスグラフが、それらの出力をルート、見出し、参照、およびアクセスメタデータに結び付けます。

製品のドキュメントサイト、エンジニアリングナレッジベース、あるいは読みやすいページと構造化された再利用の双方を必要とする技術文書などに活用できます。React アイランドにより、必要な箇所に対話的なサンプルを追加できます。このウェブサイトでも Prism コンポーネントを用いてこの方式を採用しており、通常のドキュメントは対話型コントロールが読み込まれる前から閲覧可能な状態を維持します。

## 解決したい疑問から始める {#start-with-the-question-you-need-to-answer}

| 疑問 | 次に読むページ |
| --- | --- |
| ソースファイルからブラウザ表示までの間に何が起きますか？ | [アーキテクチャ](./architecture.md) では解析、チェック、プロジェクション、レンダリング、アクティベーションの流れを解説しています |
| そのまま使える機能と、アプリケーション側の実装が必要な機能はどれですか？ | [ユースケース](./use-cases.md) では静的公開と認証付きサービスを整理しています |
| 他のドキュメントツールと比較してどう異なりますか？ | [技術比較](./comparison.md) ではレンダリング、オーサリング、検索、運用コストを検証しています |
| 実際にどのような対話操作を試せますか？ | [ショーケース](./showcase.md) には動作するサンプルとその実行境界の説明が含まれています |
| ページはどのように記述しますか？ | [オーサリング](./authoring.md) ではディレクティブ、型付きサンプル、数式、プレイグラウンドを扱っています |

## 境界の選択 {#choose-the-boundary}

| パッケージ | 責務 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX の解析、型付きノード、HTML/Markdown/Typst 変換、ハイライト表示、数式およびダイアグラムのサポート |
| `@omnitron-dev/lumen` | コーパスグラフ、検証ゲート、静的生成および CLI |
| `@omnitron-dev/lumen-ui` | ドキュメントレイアウト、ローカル検索 UI、および選択的にアクティベートされるアイランド向けの共有 React コンテキスト |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan アプリケーション内で Netron 経由で公開されるドキュメントサービス、アクセスプロジェクション、リビジョン対応編集、および HTTP MCP アダプター |
| `@omnitron-dev/lumen-migrate` | Docusaurus コンテンツの変換およびルート/アンカーの比較 |

Prism は React コンポーネントシステム、デザイントークン、およびリサーチ/ドキュメント向けコントロールを提供し、Lumen はドキュメントと公開のライフサイクルを提供します。両者の役割は相互補完的です。

静的ビルドに Titan サーバーは不要です。Titan-Lumen は、アプリケーションで認証付きドキュメントサービスが必要な場合にのみ追加してください。公開用の静的成果物は、そのファイルを受け取った誰もが読み取れるため、特権的なビルドにはそれに応じたホスティング境界が必要です。

## ドキュメントサイトの構築 {#build-a-document-site}

1 つのドキュメントと 1 つの設定ファイルから始めましょう。ソースディレクトリによってドキュメントのルートが決まります。デフォルトのルートルールでは、`docs/intro.md` が `/docs/intro` になります。

:::filetree{title="エンジニアリングマニュアル"}
- `docs/` — 公開ドキュメントソース
  - `intro.md` — 最初のページ
- `lumen.config.ts` — ビルド設定
:::

入力ディレクトリと出力ディレクトリを明示的に設定します（`defineLumenConfig` のデフォルト値は、`outDir` が `'dist'`、`url` が `'http://localhost:3000'`、`baseUrl` が `'/'`、`trailingSlash` が `false`、`theme.defaultMode` が `'dark'` です）：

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

主な `lumen.config.ts` オプション（`LumenUserConfigSchema`）：`title`、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`onBrokenLinks`、`onBrokenAnchors`、`clientEntry`、`documentIndex`、`islands`、`examples`（`sources`、`language`、`labels`）、`stylesheets`、`sidebars`（`collapsed`/`href` を持つ `doc`/`link`/`category`）、`katexMacros`、`locales`、`defaultLocale`、`theme`（`defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes`、および `pdf: { paperSections }`。

`build` は出力を公開する前に、無効なルートや壊れた内部リンクを拒否します。`serve` は既存のビルドをプレビューするためのものであり、バックエンドを起動したりサイトをデプロイしたりはしません。`dev` は監視対象のコンテンツを再ビルドしてローカルプレビューをリロードします。ビルド設定を変更した後は再起動してください。

## コーパスの読み取りと再利用 {#read-and-reuse-the-corpus}

すべての公開ドキュメントには Markdown ミラーが存在します。[Markdown 版のこのページ](/ja/docs/lumen/overview.md)、[エージェントインデックス](https://omnitron.dev/llms.txt)、および[完全な公開コーパス](https://omnitron.dev/llms-full.txt) は、サイトと同じ公開プロジェクションから生成されます。

HTML ページと並べて Markdown ミラーを開き、見出しを比較してみてください。エージェントインデックスは個々のドキュメントにリンクしています。完全なコーパスは、1 回のダウンロードで一括取得したいクライアント向けにそれらを結合したものです。

静的ビルドのデフォルトの閲覧対象（audience）は匿名（anonymous）です。制限されたドキュメントやセクションは、HTML、検索インデックス、またはエージェント向けエクスポートが生成される前にプロジェクションによって除外されます。公開コンテンツやクライアントプロパティには機密情報を含めないでください。

## ローカル MCP アクセス {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

公式 MCP SDK は `search_corpus`、`get_document`、および `lumen_inspect_ast` を提供します。リソースパスはコーパス相対であり、たとえば `lumen://corpus/docs/intro.md` のようになります。ローカルエンドポイントは匿名プロジェクションのみを公開するため、制限されたドキュメントやセクションは検索結果、リソース、AST 出力には含まれません。また、起動時にコーパスが欠落している場合や無効な場合は拒否します。

このローカルの信頼境界は起動元のプロセスが所有します。呼び出し元から渡されたロールによってアクセス権が付与されることはありません。Netron 経由で認証済みのライブ呼び出しを行う場合は、Titan-Lumen のアダプターを使用してください。両方のアダプターは分離された Node 専用の `@omnitron-dev/lumen-ast/mcp` エントリポイント（`createLumenMcpServer`、`registerLumenMcp`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）を共有しており、AST ルートやブラウザ用エントリはサーバー SDK をインポートしません。診断情報は stderr に出力され、トランスポートは改行が到着する前であっても 1 MiB のバッファ上限を超える入力を閉じます。

`createLumenMcpServer(corpus, identity)` は、サーバー全体の上限である `maxToolInputElements: 128` を備えたスタンドアロンの `McpServer` を構築します。アプリケーションがすでに独自の `McpServer`（独自のツール、リソース、およびホスト側の `maxToolInputElements` を含む）を所有している場合は、`server.connect(transport)` の**前**に `registerLumenMcp(server, corpus)` を呼び出してください（接続後に呼び出すと例外がスローされます）：

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

各 Lumen ツール（`search_corpus`、`get_document`、`lumen_inspect_ast`）は、`tools/list` の正確な JSON Schema を保持したまま、厳格な Zod バリデーションの前に独自の再帰的 128 要素引数上限を適用します（ホスト側の `maxToolInputElements` がより低い場合はそちらが先に適用され、トランスポートのバイト上限は別途設定されます）。`registerLumenMcp` はツール名 `search_corpus`、`get_document`、`lumen_inspect_ast`、リソーステンプレート `'corpus'`、および `lumen://corpus/` URI プレフィックスを予約します。名前の競合が発生した場合（同じサーバーに 2 つ目のコーパスを登録しようとした場合を含む）、その呼び出し中に追加されたすべてのエントリをロールバックし、既存のサーバー機能とハンドラーはそのまま維持します。ホストアプリケーションは、認証、トランスポートのセットアップ、シャットダウン、およびサーバーごとに 1 つの認可済みコーパスプロジェクションを供給する責務を引き続き担います。

## プログラマティックなコーパスおよびビルド API {#programmatic-corpus-and-build-api}

Lumen を直接組み込むサイトやツールは、そのコーパスグラフ、検証ゲート、静的ビルダー、および CLI ランナーをプログラムから呼び出すことができます：

| エントリポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

`CorpusGraph` はエディションやロケールをまたいで公開された数学的主張（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`）を追跡し、ソースドキュメントが置換または削除されるたびに裏付け（support）を再計算できます：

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

制限された閲覧対象に対して `getMathSupport` を確認する前に `projectCorpus(graph, { roles })` をクエリし、除外されたソースが証明の裏付けとして供給されないようにしてください。複数のエディションが同じアンカーを共有している場合は `resolveMathRef(anchor, docId)` を使用してください。

## 現在の境界 {#current-boundaries}

CLI には、動作する静的生成、コーパスチェック、公開エクスポート、ローカル MCP、PDF エクスポート、および生成された識別子型が備わっています。より高度なサービスは個別の統合として提供されており、Titan-Lumen はアプリケーション内で設定する必要があり、エディターコンポーネント単体では永続化サービスは作成されません。

ロケールメタデータ、翻訳の鮮度チェック、およびロケールごとの Pagefind インデックス作成は組み込まれています（ロケールごとのタイトルインデックスや、ICU の日本語セグメンテーションが存在する場合の検証済み日本語セグメンテーションテーブルを含む）が、翻訳作成ワークフロー、ロケール切り替え UI、およびドキュメントのバージョニングはサイトレベルの統合のままとなっています。多言語検索は明示的に検証してください。同様に、コードフェンスはテスト済みのプログラムではありません。`codeExamplesGate` は空のトップレベルサンプルをチェックし、Twoslash は明示的にマークされたフェンスのみを解析します。詳細は[検証の境界](./architecture.md#what-checks-prove)を参照してください。

## 関連項目 {#continue}

- [アーキテクチャと検証](./architecture.md)
- [デプロイの選択肢とユースケース](./use-cases.md)
- [技術比較](./comparison.md)
- [動作するショーケース](./showcase.md)
- [オーサリングリファレンス](./authoring.md)
- [このサイトのビルド](./this-site.md)
- [公開パッケージの正確なエクスポート一覧](../reference/api-index.mdx)
