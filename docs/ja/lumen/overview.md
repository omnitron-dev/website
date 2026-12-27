---
id: "ja/lumen/overview"
slug: "/ja/docs/lumen/overview"
title: "Lumen の概要"
description: "Lumen を使って静的ドキュメントサイトを構築し、パブリケーションに必要なパッケージを選択します。"
locale: "ja"
canonicalId: "lumen/overview"
canonicalSha256: "b495f1ddf145d77c"
---

# Lumen {#lumen}

Lumen は Omnitron のドキュメントコンパイラおよびパブリッシングシステムです。Markdown および PDX ドキュメントのコーパスを、静的 HTML、ローカル検索インデックス、Markdown ミラー、およびエージェントが読み取り可能なエクスポートに変換します。型付きドキュメントツリーとコーパスグラフが、これらの出力をルート、見出し、参照、およびアクセスメタデータに結び付けます。

製品ドキュメントサイト、エンジニアリングナレッジベース、あるいは読みやすいページと構造化された再利用の両方を必要とする技術パブリケーションにご利用いただけます。React アイランドは、役立つ箇所にインタラクティブな例を追加します。このウェブサイトでも Prism コンポーネントでその方式を採用しており、インタラクティブコントロールが読み込まれる前でも通常のドキュメントとして読むことができます。

## 解決したい課題から始める {#start-with-the-question-you-need-to-answer}

| 質問 | 次に読むページ |
| --- | --- |
| ソースファイルからブラウザまでの間で何が行われますか？ | [アーキテクチャ](./architecture.md)では、パース、チェック、プロジェクション、レンダリング、アクティベーションの流れを解説します |
| どの機能がすぐに使え、どの部分にアプリケーション開発が必要ですか？ | [ユースケース](./use-cases.md)では、静的パブリッシングと認証付きサービスを区別して説明します |
| 他のドキュメントツールと比べてどうですか？ | [技術比較](./comparison.md)では、レンダリング、オーサリング、検索、運用コストを検証します |
| 実際に何をインタラクティブに操作できますか？ | [ショーケース](./showcase.md)には動作する実例が含まれており、その実行境界を説明します |
| ページはどのように記述しますか？ | [オーサリング](./authoring.md)では、ディレクティブ、型付きサンプル、数式、プレイグラウンドを扱います |

## 境界を選択する {#choose-the-boundary}

| パッケージ | 責務 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX パース、型付きノード、HTML/Markdown/Typst 変換、シンタックスハイライト、数式およびダイアグラムのサポート |
| `@omnitron-dev/lumen` | コーパスグラフ、検証ゲート、静的生成および CLI |
| `@omnitron-dev/lumen-ui` | ドキュメントレイアウト、ローカル検索 UI、および選択的にアクティベートされるアイランド向けの共有 React コンテキスト |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan アプリケーションにおける Netron 公開のドキュメントサービス、アクセスプロジェクション、リビジョン対応編集、および HTTP MCP アダプター |
| `@omnitron-dev/lumen-migrate` | Docusaurus コンテンツの変換およびルート/アンカーの比較 |

Prism は React コンポーネントシステム、デザイントークン、およびリサーチ/ドキュメントコントロールを提供し、Lumen はドキュメントおよびパブリケーションのライフサイクルを提供します。両者の役割は相互補完的です。

静的ビルドには Titan サーバーは不要です。アプリケーションが認証付きドキュメントサービスを必要とする場合にのみ Titan-Lumen を追加してください。公開用の静的アーティファクトはそのファイルを受け取った誰もが読み取れるため、特権的なビルドにはそれに応じたホスティング境界が必要です。

## ドキュメントサイトを構築する {#build-a-document-site}

1 つのドキュメントと 1 つの設定ファイルから始めましょう。ソースディレクトリによってドキュメントのルートが決まります。デフォルトのルートルールでは、`docs/intro.md` は `/docs/intro` になります。

:::filetree{title="エンジニアリングマニュアル"}
- `docs/` — 公開ドキュメントソース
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

`build` は出力を公開する前に、無効なルートやリンク切れの内部リンクを拒否します。`serve` は既存のビルドをプレビューします（バックエンドの起動やサイトのデプロイは行いません）。`dev` は監視対象のコンテンツを再ビルドし、ローカルプレビューを再読み込みします。ビルド設定を変更した後は再起動してください。

## コーパスの読み取りと再利用 {#read-and-reuse-the-corpus}

すべての公開ドキュメントには Markdown ミラーが存在します。[このページの Markdown 版](/ja/docs/lumen/overview.md)、[エージェントインデックス](https://omnitron.dev/llms.txt)、および[完全な公開コーパス](https://omnitron.dev/llms-full.txt)は、サイトと同じ公開プロジェクションから生成されます。

HTML ページの横に Markdown ミラーを開いて見出しを比較してみてください。エージェントインデックスは個々のドキュメントへリンクしており、完全なコーパスは一度のダウンロードで済ませたいクライアント向けにそれらを結合しています。

デフォルトの静的オーディエンスは匿名（anonymous）です。制限付きのドキュメントやセクションは、HTML、検索、またはエージェントエクスポートが生成される前にプロジェクションによって除外されます。公開コンテンツやクライアント props にシークレットを含めないでください。

## ローカル MCP アクセス {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

公式 MCP SDK は `search_corpus`、`get_document`、および `lumen_inspect_ast` を提供します。リソースパスはコーパス相対であり、たとえば `lumen://corpus/docs/intro.md` のようになります。ローカルエンドポイントは匿名プロジェクションのみを公開するため、制限付きのドキュメントやセクションは検索、リソース、および AST 出力には含まれません。また、コーパスが欠落している場合や無効な場合は起動時に拒否します。

このローカルの信頼境界は起動元のプロセスが所有するため、呼び出し元が渡したロールによってアクセス権が付与されることはありません。Netron 経由の認証済みライブ呼び出しには Titan-Lumen のアダプターを使用してください。どちらのアダプターも Node 専用に分離された `@omnitron-dev/lumen-ast/mcp` エントリポイント（`createLumenMcpServer`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）を共有しており、AST ルートやブラウザエントリはサーバー SDK をインポートしません。診断出力は stderr に送られ、1 MiB のバッファ上限を超える入力があった場合、トランスポートは改行が到着する前であっても入力を閉じます。

## プログラマティックなコーパスおよびビルド API {#programmatic-corpus-and-build-api}

Lumen を直接組み込むサイトやツールは、コーパスグラフ、検証ゲート、静的ビルダー、および CLI ランナーをプログラマティックに呼び出すことができます：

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

## 現在の境界 {#current-boundaries}

CLI には、動作する静的生成、コーパスチェック、公開エクスポート、ローカル MCP、PDF エクスポート、および生成される識別子型が備わっています。より高度なサービスは個別の統合として提供されます。Titan-Lumen はアプリケーション内で設定する必要があり、エディターコンポーネント単体では永続化サービスは作成されません。

ロケールメタデータ、翻訳の鮮度チェック、およびロケールごとの Pagefind インデックス作成は組み込まれています（ICU の日本語セグメンテーションが存在する場合のロケールごとのタイトルインデックスおよび検証済み日本語セグメンテーションテーブルを含みます）。一方で、翻訳オーサリングワークフロー、ロケールスイッチャーの UI クローム、およびドキュメントのバージョニングはサイトレベルの統合として残されています。多言語検索の動作は明示的に検証してください。同様に、コードフェンスはテスト済みのプログラムではありません。`codeExamplesGate` は空のトップレベルサンプルをチェックし、Twoslash は明示的にマークされたフェンスのみを解析します。詳細は[検証境界](./architecture.md#what-checks-prove)を参照してください。

## 関連項目 {#continue}

- [アーキテクチャと検証](./architecture.md)
- [デプロイの選択肢とユースケース](./use-cases.md)
- [技術比較](./comparison.md)
- [動作するショーケース](./showcase.md)
- [オーサリングリファレンス](./authoring.md)
- [このサイトのビルド](./this-site.md)
- [公開パッケージの正確なエクスポート一覧](../reference/api-index.mdx)
