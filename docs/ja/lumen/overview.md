---
id: "ja/lumen/overview"
slug: "/ja/docs/lumen/overview"
title: "Lumen の概要"
description: "Lumen を使って静的ドキュメントサイトを構築し、公開物に必要なパッケージを選択します。"
locale: "ja"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen は Omnitron のドキュメントコンパイラ兼パブリッシングシステムです。Markdown および PDX ドキュメントのコーパスを、静的 HTML、ローカル検索インデックス、Markdown ミラー、およびエージェントが読み取り可能なエクスポートに変換します。型付きドキュメントツリーとコーパスグラフにより、これらの出力がルート、見出し、参照、およびアクセスメタデータと結び付けられます。

製品ドキュメントサイト、エンジニアリングナレッジベース、あるいは読みやすいページと構造化された再利用の両方を必要とする技術公開物にご利用いただけます。React アイランドは、役立つ箇所に対話型のサンプルを追加します。このウェブサイトでは Prism コンポーネントを使用してその仕組みを採用しており、通常のドキュメントは対話型コントロールが読み込まれる前でも読むことができます。

## 答えたい疑問から始める {#start-with-the-question-you-need-to-answer}

| 疑問 | 次に読むページ |
| --- | --- |
| ソースファイルからブラウザまでの間で何が行われますか？ | [アーキテクチャ](./architecture.md)では、解析、チェック、プロジェクション、レンダリング、およびアクティベーションの流れを解説しています |
| どの機能がすぐに使え、どの部分にアプリケーション側の作業が必要ですか？ | [ユースケース](./use-cases.md)では、静的公開と認証付きサービスを切り分けています |
| 他のドキュメントツールと比較してどうですか？ | [技術比較](./comparison.md)では、レンダリング、オーサリング、検索、および運用コストを検証しています |
| 実際にどのような対話操作ができますか？ | [ショーケース](./showcase.md)では、動作するサンプルを掲載し、その実行境界を説明しています |
| ページはどのように記述しますか？ | [オーサリング](./authoring.md)では、ディレクティブ、型付きサンプル、数式、およびプレイグラウンドを扱っています |

## 境界を選択する {#choose-the-boundary}

| パッケージ | 責務 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX の解析、型付きノード、HTML/Markdown/Typst 変換、ハイライト表示、数式およびダイアグラムのサポート |
| `@omnitron-dev/lumen` | コーパスグラフ、検証ゲート、静的生成および CLI |
| `@omnitron-dev/lumen-ui` | ドキュメントレイアウト、ローカル検索 UI、および選択的に有効化されるアイランド向けの共有 React コンテキスト |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan アプリケーション内の Netron 公開ドキュメントサービス、アクセスプロジェクション、リビジョン対応編集、および HTTP MCP アダプター |
| `@omnitron-dev/lumen-migrate` | Docusaurus コンテンツの変換およびルート・アンカーの比較 |

Prism は React コンポーネントシステム、デザイントークン、およびリサーチ・ドキュメント用コントロールを提供し、Lumen はドキュメントと公開のライフサイクルを提供します。両者の役割は相互補完的です。

静的ビルドに Titan サーバーは不要です。アプリケーションで認証付きドキュメントサービスが必要な場合にのみ Titan-Lumen を追加してください。公開用の静的アーティファクトはそのファイルを受け取った誰もが読み取れるため、特権付きビルドには適切なホスティング境界が必要です。

## ドキュメントサイトを構築する {#build-a-document-site}

1 つのドキュメントと 1 つの設定ファイルから始めましょう。ソースディレクトリによってドキュメントのルートが決まります。デフォルトのルート規則では、`docs/intro.md` は `/docs/intro` になります。

:::filetree{title="エンジニアリングマニュアル"}
- `docs/` — 公開ドキュメントのソース
  - `intro.md` — 最初のページ
- `lumen.config.ts` — ビルド設定
:::

入力ディレクトリと出力ディレクトリを明示的に設定します（`defineLumenConfig` のデフォルトでは、`outDir` は `'dist'`、`url` は `'http://localhost:3000'`、`baseUrl` は `'/'`、`trailingSlash` は `false`、`theme.defaultMode` は `'dark'` になります）。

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

主な `lumen.config.ts` オプション（`LumenUserConfigSchema`）は次のとおりです。`title`、`titleTemplate`（`{title}` を 1 つと `{site}` を最大 1 つ含むブラウザタブの書式。例: `'{title} · {site}'`。`<h1>`、`og:title`、および Markdown ミラーは変更しません）、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`onBrokenLinks`、`onBrokenAnchors`、`clientEntry`、`documentIndex`、`islands`、`examples`（`sources`、`language`、`labels`）、`stylesheets`、`sidebars`（`collapsed`/`href` を持つ `doc`/`link`/`category`）、`katexMacros`、`locales`、`defaultLocale`、`llmsFull`（デフォルトは `{ mode: 'single' }`。または `{ mode: 'split', maxBytes }` を指定すると、サイズ上限付きの `llms-full/<locale>/NNNN.txt` パートを持つ言語別 `llms-full.txt` カタログを出力します）、`theme`（`defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes`、および `pdf: { paperSections }`。

`build` は出力を公開する前に無効なルートやリンク切れの内部リンクを拒否します。`serve` は既存のビルドをプレビューするものであり、バックエンドの起動やサイトのデプロイは行いません。`dev` は監視対象のコンテンツを再ビルドし、ローカルプレビューをリロードします。ビルド設定を変更した後は再起動してください。

## コーパスを読み取り、再利用する {#read-and-reuse-the-corpus}

すべての公開ドキュメントには Markdown ミラーがあります。[このページの Markdown 版](/ja/docs/lumen/overview.md)、[エージェントインデックス](https://omnitron.dev/llms.txt)、および[公開コーパス全体](https://omnitron.dev/llms-full.txt)は、サイトと同じ公開プロジェクションから生成されます。

HTML ページと並べて Markdown ミラーを開き、見出しを比較してみてください。エージェントインデックスは個々のドキュメント（および分割モードが有効な場合は `llms-full.txt` カタログ）にリンクします。デフォルトでは、`llms-full.txt` は表示可能なすべてのドキュメントを 1 つのファイルに結合します。`llmsFull: { mode: 'split', maxBytes }` を指定すると、`llms-full.txt` は各ドキュメントを分割せずに保ったまま、サイズ上限付きの `llms-full/<locale>/0001.txt` パートへリンクする言語別の Markdown カタログになります。

デフォルトの静的オーディエンスは匿名（anonymous）です。制限付きのドキュメントおよびセクションは、HTML、検索、またはエージェント向けエクスポートが生成される前にプロジェクションによって除外されます。公開コンテンツやクライアント props にシークレットを含めないでください。

## ローカル MCP アクセス {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

公式 MCP SDK は `search_corpus`、`get_document`、および `lumen_inspect_ast` を提供します。リソースパスはコーパス相対であり、たとえば `lumen://corpus/docs/intro.md` のようになります。ローカルエンドポイントは匿名プロジェクションのみを公開し、制限付きのドキュメントおよびセクションは検索、リソース、および AST 出力から除外されます。起動時にコーパスが欠落しているか無効な場合は拒否します。

このローカルの信頼境界は起動元のプロセスが所有します。呼び出し元から渡されたロールによってアクセス権が付与されることはありません。Netron を経由した認証付きライブ呼び出しには Titan-Lumen のアダプターを使用してください。どちらのアダプターも分離された Node 専用エントリーポイント `@omnitron-dev/lumen-ast/mcp`（`createLumenMcpServer`、`registerLumenMcp`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）を共有しており、AST ルートやブラウザ用エントリーはサーバー SDK をインポートしません。診断情報は stderr に出力され、トランスポートは改行が到達する前であっても 1 MiB のバッファ上限を超える入力を閉じます。

`createLumenMcpServer(corpus, identity)` は、サーバー全体で `maxToolInputElements: 128` の上限を持つスタンドアロンの `McpServer` を構築します。アプリケーションがすでに独自のツール、リソース、およびホスト側の `maxToolInputElements` を備えた `McpServer` を所有している場合は、`server.connect(transport)` の**前**に `registerLumenMcp(server, corpus)` を呼び出してください（接続後に呼び出すと例外がスローされます）。

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

各 Lumen ツール（`search_corpus`、`get_document`、`lumen_inspect_ast`）は、厳密な `tools/list` JSON Schema を保持したまま、厳格な Zod バリデーションの前に独自の再帰的 128 要素引数上限を適用します（ホスト側の `maxToolInputElements` がより低い場合はそちらが先に適用され、トランスポートのバイト数上限は別途設定されます）。`registerLumenMcp` は、ツール名 `search_corpus`、`get_document`、`lumen_inspect_ast`、リソーステンプレート `'corpus'`、および URI プレフィックス `lumen://corpus/` を予約します。名前の競合が発生した場合（同じサーバーに 2 つ目のコーパスを登録しようとした場合を含む）、その呼び出し中に追加されたすべてのエントリをロールバックし、既存のサーバー機能とハンドラーはそのまま維持します。認証、トランスポートのセットアップ、シャットダウン、およびサーバーごとに 1 つの認可済みコーパスプロジェクションを提供することは、引き続きホストアプリケーションの責務です。

## プログラマティックなコーパスおよびビルド API {#programmatic-corpus-and-build-api}

Lumen を直接組み込むサイトやツールは、コーパスグラフ、検証ゲート、静的ビルダー、および CLI ランナーをプログラムから呼び出すことができます。

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenLlmsFullConfigSchema`, `LumenLlmsFullConfig`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateLlmsFullFiles`, `LlmsFullFiles`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

### 数学的公開物と代替証明 {#mathematical-publications}

`CorpusGraph` は、版やロケールをまたいで公開された数学的主張（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`）を追跡し、ソースドキュメントが置き換えまたは削除されるたびに裏付け（support）を再計算できます。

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

制限付きオーディエンスに対して `getMathSupport` を確認する前に `projectCorpus(graph, { roles })` をクエリし、除外されたソースが証明の裏付けを提供しないようにしてください。複数の版で同じアンカーが共有されている場合は `resolveMathRef(anchor, docId)` を使用してください。

## 現在の境界 {#current-boundaries}

CLI には、動作する静的生成、コーパスチェック、公開エクスポート、ローカル MCP、PDF エクスポート、および生成された識別子型が備わっています。より高度なサービスは個別の統合となります。Titan-Lumen はアプリケーション内で設定する必要があり、エディターコンポーネント単体で永続化サービスが作成されるわけではありません。

ロケールメタデータ、翻訳の陳腐化チェック、およびロケールごとの Pagefind インデックス作成（ロケール別のタイトルインデックスや、ICU 日本語セグメンテーションが存在する場合の検証済み日本語セグメンテーションテーブルを含む）は組み込まれていますが、翻訳オーサリングのワークフロー、ロケール切り替え UI（chrome）、およびドキュメントのバージョニングはサイトレベルの統合のままです。多言語検索の動作は明示的に検証してください。同様に、コードフェンスはテスト済みのプログラムではありません。`codeExamplesGate` は空のトップレベルサンプルをチェックし、Twoslash は明示的にマークされたフェンスのみを解析します。詳細は[検証の境界](./architecture.md#what-checks-prove)を参照してください。

## 関連項目 {#continue}

- [アーキテクチャと検証](./architecture.md)
- [デプロイの選択肢とユースケース](./use-cases.md)
- [技術比較](./comparison.md)
- [動作するショーケース](./showcase.md)
- [オーサリングリファレンス](./authoring.md)
- [このサイトのビルド](./this-site.md)
- [公開パッケージの正確なエクスポート一覧](../reference/api-index.mdx)
