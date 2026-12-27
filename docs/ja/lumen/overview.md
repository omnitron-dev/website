---
id: "ja/lumen/overview"
slug: "/ja/docs/lumen/overview"
title: "Lumen 概要"
description: "Lumen を使用して静的ドキュメントサイトを構築し、公開物に必要なパッケージを選択します。"
locale: "ja"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen は Omnitron のドキュメントコンパイラ兼パブリッシングシステムです。Markdown および PDX ドキュメントのコーパスを、静的 HTML、ローカル検索インデックス、Markdown ミラー、およびエージェントが読み取り可能なエクスポートに変換します。型付きドキュメントツリーとコーパスグラフが、これらの出力をルート、見出し、参照、およびアクセスメタデータに結び付けます。

製品ドキュメントサイト、エンジニアリングナレッジベース、あるいは読みやすいページと構造化された再利用の双方を必要とする技術文書などに活用できます。React アイランドは、役立つ箇所にインタラクティブなサンプルを追加します。このウェブサイトでも Prism コンポーネントを用いてその方式を採用しており、通常のドキュメントはインタラクティブなコントロールが読み込まれる前から読めるようになっています。

## まず確認したい質問から始める {#start-with-the-question-you-need-to-answer}

| 質問 | 次の参照先 |
| --- | --- |
| ソースファイルからブラウザに表示されるまでの間に何が行われますか？ | [アーキテクチャ](./architecture.md) で、パース、検証、射影、レンダリング、アクティベーションの流れを解説しています |
| そのまま使える機能と、アプリケーション側の実装が必要な部分はどれですか？ | [ユースケース](./use-cases.md) で、静的パブリッシングと認証付きサービスを整理しています |
| 他のドキュメントツールと比較してどう異なりますか？ | [技術比較](./comparison.md) で、レンダリング、オーサリング、検索、運用コストを検証しています |
| 実際に操作できる機能には何がありますか？ | [ショーケース](./showcase.md) に動作するサンプルを掲載し、その実行境界を説明しています |
| ページはどのように記述しますか？ | [オーサリング](./authoring.md) で、ディレクティブ、型付きサンプル、数式、プレイグラウンドを解説しています |

## 境界を選択する {#choose-the-boundary}

| パッケージ | 責務 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX パース、型付きノード、HTML/Markdown/Typst 変換、シンタックスハイライト、数式および図表のサポート |
| `@omnitron-dev/lumen` | コーパスグラフ、検証ゲート、静的サイト生成および CLI |
| `@omnitron-dev/lumen-ui` | ドキュメントレイアウト、ローカル検索 UI、および選択的にアクティベートされるアイランド向けの共有 React コンテキスト |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan アプリケーション内で Netron 経由で公開されるドキュメントサービス、アクセス射影、リビジョン対応編集、および HTTP MCP アダプター |
| `@omnitron-dev/lumen-migrate` | Docusaurus コンテンツの変換およびルート・アンカーの比較 |

Prism は React コンポーネントシステム、デザイントークン、およびリサーチ・ドキュメント用コントロールを提供し、Lumen はドキュメントとパブリケーションのライフサイクルを提供します。両者の役割は相互補完的です。

静的ビルドには Titan サーバーは不要です。Titan-Lumen は、アプリケーションで認証付きドキュメントサービスが必要な場合にのみ追加してください。公開用の静的成果物はファイルを受け取った誰もが閲覧できるため、特権的なビルドにはそれに応じたホスティング境界が必要です。

## ドキュメントサイトを構築する {#build-a-document-site}

まずは 1 つのドキュメントと 1 つの設定ファイルから始めます。ソースディレクトリによってドキュメントのルートが決まります。デフォルトのルートルールでは、`docs/intro.md` は `/docs/intro` になります。

:::filetree{title="エンジニアリングマニュアル"}
- `docs/` — 公開ドキュメントのソース
  - `intro.md` — 最初のページ
- `lumen.config.ts` — ビルド設定
:::

入力ディレクトリと出力ディレクトリを明示的に指定します：

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` は、出力を公開する前に無効なルートや壊れた内部リンクを拒否します。`serve` は既存のビルドをプレビューするためのものであり、バックエンドを起動したりサイトをデプロイしたりはしません。`dev` は監視対象のコンテンツを再ビルドし、ローカルプレビューを再読み込みします。ビルド設定を変更した後は再起動してください。

## コーパスを参照・再利用する {#read-and-reuse-the-corpus}

すべての公開ドキュメントには Markdown ミラーが用意されています。[このページの Markdown 版](/ja/docs/lumen/overview.md)、[エージェントインデックス](https://omnitron.dev/llms.txt)、および[完全な公開コーパス](https://omnitron.dev/llms-full.txt)は、サイトと同じ公開射影から生成されます。

HTML ページの横に Markdown ミラーを開いて見出しを比較してみてください。エージェントインデックスは個々のドキュメントにリンクしています。完全なコーパスは、1 回のダウンロードで全体を必要とするクライアント向けにそれらを結合したものです。

静的ビルドのデフォルトの閲覧対象は匿名（anonymous）です。制限付きのドキュメントやセクションは、HTML、検索インデックス、またはエージェント向けエクスポートが生成される前に射影によって除外されます。公開コンテンツやクライアント props にはシークレットを含めないでください。

## ローカル MCP アクセス {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

公式 MCP SDK が `search_corpus`、`get_document`、および `lumen_inspect_ast` を提供します。リソースパスはコーパス相対であり、たとえば `lumen://corpus/docs/intro.md` のようになります。ローカルエンドポイントは匿名射影のみを公開するため、制限付きのドキュメントやセクションは検索結果、リソース、AST 出力のいずれにも含まれません。起動時にコーパスが欠落している場合や無効な場合は拒否されます。

このローカル信頼境界は起動元のプロセスが所有します。呼び出し元から渡されたロールによってアクセス権が付与されることはありません。Netron 経由の認証付きライブ呼び出しには Titan-Lumen のアダプターを使用してください。両アダプターは Node 専用の独立した `@omnitron-dev/lumen-ast/mcp` エントリポイント（`createLumenMcpServer`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）を共有しており、AST ルートやブラウザ用エントリポイントではサーバー SDK をインポートしません。診断情報は stderr に出力され、トランスポートは改行が到着する前であっても 1 MiB のバッファ上限を超える入力をクローズします。

## プログラムによるコーパスおよびビルド API {#programmatic-corpus-and-build-api}

Lumen を直接組み込むサイトやツールからは、コーパスグラフ、検証ゲート、静的ビルダー、および CLI ランナーをプログラムから呼び出すことができます：

| エントリポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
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

### 数学文書および証明の代替案 {#mathematical-publications}

`CorpusGraph` は、公開された数学的主張（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`）を版やロケールをまたいで追跡し、ソースドキュメントが置換または削除されるたびに根拠（サポート）を再計算できます：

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

制限付きの閲覧対象に対して `getMathSupport` を確認する前に `projectCorpus(graph, { roles })` をクエリし、除外されたソースが証明の根拠として使われないようにしてください。また、複数の版が同じアンカーを共有している場合は `resolveMathRef(anchor, docId)` を使用してください。

## 現在の境界 {#current-boundaries}

CLI には、動作する静的サイト生成、コーパスチェック、公開エクスポート、ローカル MCP、PDF エクスポート、および生成された識別子型が備わっています。より高度なサービスは個別の統合として提供されます。Titan-Lumen はアプリケーション内で設定する必要があり、エディタコンポーネント単体で永続化サービスが作成されることはありません。

ロケールメタデータ、翻訳の鮮度（staleness）チェック、およびロケールごとの Pagefind インデックス作成は組み込まれています（ロケールごとのタイトルインデックスや、ICU 日本語セグメンテーションが存在する場合の検証済み日本語分かち書きテーブルを含む）。一方、翻訳オーサリングのワークフロー、ロケール切り替え UI（chrome）、およびドキュメントのバージョニングはサイトレベルの統合として残されています。多言語検索の動作は明示的に検証してください。同様に、コードフェンスはテスト済みのプログラムではありません。`codeExamplesGate` は空のトップレベルサンプルをチェックし、Twoslash は明示的にマークされたコードフェンスのみを解析します。詳細は[検証の境界](./architecture.md#what-checks-prove)を参照してください。

## 関連項目 {#continue}

- [アーキテクチャと検証](./architecture.md)
- [デプロイ構成の選択とユースケース](./use-cases.md)
- [技術比較](./comparison.md)
- [動作するショーケース](./showcase.md)
- [オーサリングリファレンス](./authoring.md)
- [このサイトのビルド](./this-site.md)
- [公開パッケージの正確なエクスポート一覧](../reference/api-index.mdx)
