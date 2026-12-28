---
id: "ja/lumen/overview"
slug: "/ja/docs/lumen/overview"
title: "Lumen 概要"
description: "Lumen を使用して静的ドキュメントサイトを構築し、公開に必要なパッケージを選択します。"
locale: "ja"
canonicalId: "lumen/overview"
canonicalSha256: "d65402ba680f1221"
---

# Lumen {#lumen}

Lumen は、Omnitron のドキュメントコンパイラおよび公開システムです。Markdown および PDX ドキュメントのコーパスを、静的 HTML、ローカル検索インデックス、Markdown ミラー、およびエージェントが読み取り可能なエクスポートに変換します。型付けされたドキュメントツリーとコーパスグラフにより、これらの出力がルート、見出し、参照、およびアクセスメタデータと結び付けられます。

製品ドキュメントサイト、エンジニアリングナレッジベース、あるいは読みやすいページと構造化された再利用の双方を必要とする技術出版物にご利用いただけます。React アイランドにより、有用な箇所に対話的なサンプルを追加できます。このウェブサイトも Prism コンポーネントを用いてこの方式を採用しており、通常のドキュメントは対話型コントロールの読み込み前でも閲覧可能です。

## 解決したい疑問から始める {#start-with-the-question-you-need-to-answer}

| 疑問 | 次の参照先 |
| --- | --- |
| ソースファイルからブラウザまでの間で何が行われますか？ | [アーキテクチャ](./architecture.md)では、解析、チェック、プロジェクション、レンダリング、およびアクティベーションの流れを解説します |
| どの部分がすぐに使えて、どの部分にアプリケーション側の実装が必要ですか？ | [ユースケース](./use-cases.md)では、静的公開と認証済みサービスを切り分けて説明します |
| 他のドキュメントツールと比べてどうですか？ | [技術比較](./comparison.md)では、レンダリング、オーサリング、検索、および運用コストを比較検討します |
| 実際に何を操作できますか？ | [ショーケース](./showcase.md)には動作するサンプルが掲載されており、それぞれの実行境界を説明しています |
| ページはどのように記述しますか？ | [オーサリング](./authoring.md)では、ディレクティブ、型付きサンプル、数式、およびプレイグラウンドを扱います |

## 境界を選択する {#choose-the-boundary}

| パッケージ | 責務 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX の解析、型付きノード、HTML/Markdown/Typst 変換、ハイライト表示、数式およびダイアグラムのサポート |
| `@omnitron-dev/lumen` | コーパスグラフ、検証ゲート、静的生成、および CLI |
| `@omnitron-dev/lumen-ui` | ドキュメントレイアウト、ローカル検索 UI、および選択的にアクティベートされるアイランド用の共有 React コンテキスト |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan アプリケーションにおける Netron 公開のドキュメントサービス、アクセスプロジェクション、リビジョン対応編集、および HTTP MCP アダプター |
| `@omnitron-dev/lumen-migrate` | Docusaurus コンテンツの変換およびルート/アンカーの比較 |

Prism は React コンポーネントシステム、デザイントークン、およびリサーチ/ドキュメント用コントロールを提供し、Lumen はドキュメントと公開のライフサイクルを提供します。両者の役割は相補的です。

静的ビルドには Titan サーバーは不要です。アプリケーションで認証済みドキュメントサービスが必要な場合にのみ、Titan-Lumen を追加してください。公開用の静的成果物はそのファイルを受け取った誰もが閲覧できるため、権限が必要なビルドには対応するホスティング境界が必要です。

## ドキュメントサイトを構築する {#build-a-document-site}

1 つのドキュメントと 1 つの設定ファイルから始めましょう。ソースディレクトリによってドキュメントのルートが決まります。デフォルトのルート規則では、`docs/intro.md` は `/docs/intro` になります。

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

主な `lumen.config.ts` オプション（`LumenUserConfigSchema`）：`title`、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`clientEntry`、`documentIndex`、`islands`、`examples`（`sources`、`language`、`labels`）、`stylesheets`、`sidebars`（`collapsed`/`href` を含む `doc`/`link`/`category`）、`katexMacros`、`locales`、`defaultLocale`、`theme`（`defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes`、および `pdf: { paperSections }`。

`build` は出力を公開する前に、無効なルートや壊れた内部リンクを拒否します。`serve` は既存のビルドをプレビューするものであり、バックエンドの起動やサイトのデプロイは行いません。`dev` は監視対象のコンテンツを再ビルドし、ローカルプレビューをリロードします。ビルド設定を変更した後は再起動してください。

## コーパスを読み取り、再利用する {#read-and-reuse-the-corpus}

すべての公開ドキュメントには Markdown ミラーが用意されています。[このページの Markdown 版](/ja/docs/lumen/overview.md)、[エージェントインデックス](https://omnitron.dev/llms.txt)、および[完全な公開コーパス](https://omnitron.dev/llms-full.txt)は、サイトと同じ公開プロジェクションから生成されます。

HTML ページの隣に Markdown ミラーを開き、見出しを比較してみてください。エージェントインデックスは個々のドキュメントへリンクしており、完全なコーパスは単一のダウンロードを必要とするクライアント向けにそれらを結合しています。

デフォルトの静的対象者は匿名ユーザーです。制限付きのドキュメントやセクションは、HTML、検索、またはエージェント用エクスポートが生成される前にプロジェクションによって除外されます。公開コンテンツやクライアントプロパティにシークレットを含めないでください。

## ローカル MCP アクセス {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

公式 MCP SDK は `search_corpus`、`get_document`、および `lumen_inspect_ast` を提供します。リソースパスはコーパス相対であり、たとえば `lumen://corpus/docs/intro.md` のようになります。ローカルエンドポイントは匿名プロジェクションのみを公開するため、制限付きのドキュメントおよびセクションは検索、リソース、および AST 出力から除外されます。また、起動時にコーパスが欠落している場合や無効な場合は拒否します。

起動元のプロセスがこのローカルの信頼境界を所有します。呼び出し元から渡されたロールによってアクセス権が付与されることはありません。Netron 経由で認証済みのライブ呼び出しを行う場合は、Titan-Lumen のアダプターを使用してください。両アダプターは、分離された Node 専用の `@omnitron-dev/lumen-ast/mcp` エントリーポイント（`createLumenMcpServer`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）を共有しており、AST のルートおよびブラウザ用エントリーはサーバー SDK をインポートしません。診断出力は stderr に送られ、トランスポートは改行が到着する前であっても 1 MiB のバッファ上限を超える入力を閉じます。

## プログラムによるコーパスおよびビルド API {#programmatic-corpus-and-build-api}

Lumen を直接組み込むサイトやツールでは、コーパスグラフ、検証ゲート、静的ビルダー、および CLI ランナーをプログラムから呼び出すことができます：

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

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

### 数学的出版物と証明の代替案 {#mathematical-publications}

`CorpusGraph` は、複数の版やロケールにまたがって公開された数学的主張（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`）を追跡し、ソースドキュメントが置換または削除されるたびにサポートを再計算できます：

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

制限付きの対象者に対して `getMathSupport` を確認する前に `projectCorpus(graph, { roles })` をクエリし、除外されたソースが証明のサポートを提供できないようにしてください。複数の版が同じアンカーを共有している場合は、`resolveMathRef(anchor, docId)` を使用してください。

## 現在の境界 {#current-boundaries}

CLI には、動作する静的生成、コーパスチェック、公開エクスポート、ローカル MCP、PDF エクスポート、および生成される識別子型が備わっています。より高度なサービスは個別の統合となり、Titan-Lumen はアプリケーション内で設定する必要があり、エディターコンポーネント単体では永続化サービスは作成されません。

ロケールメタデータ、翻訳の鮮度チェック、およびロケールごとの Pagefind インデックス作成は組み込まれていますが（ICU 日本語セグメンテーションが存在する場合のロケール別タイトルインデックスおよび検証済み日本語セグメンテーションテーブルを含む）、翻訳オーサリングワークフロー、ロケールスイッチャーの UI クローム、およびドキュメントのバージョニングはサイトレベルの統合のままです。多言語検索は明示的に検証してください。同様に、コードフェンスはテスト済みのプログラムではありません。`codeExamplesGate` は空のトップレベルサンプルをチェックするものであり、Twoslash は明示的にマークされたフェンスのみを解析します。[検証の境界](./architecture.md#what-checks-prove)をご参照ください。

## 関連項目 {#continue}

- [アーキテクチャと検証](./architecture.md)
- [デプロイの選択肢とユースケース](./use-cases.md)
- [技術比較](./comparison.md)
- [動作するショーケース](./showcase.md)
- [オーサリングリファレンス](./authoring.md)
- [このサイトのビルド](./this-site.md)
- [正確な公開パッケージエクスポート](../reference/api-index.mdx)
