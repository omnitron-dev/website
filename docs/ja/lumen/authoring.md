---
id: "ja/lumen/authoring"
slug: "/ja/docs/lumen/authoring"
title: "Lumenでのドキュメント執筆"
description: "リンク、タブ、実行可能な例、数式、図を含むLumenページの作成方法を解説します。"
locale: "ja"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# Lumenでのドキュメント執筆 {#authoring-with-lumen}

ドキュメントは静的HTMLとして有用な状態を保ちます。読者が結果を検査する際にインタラクションが役立つ箇所に、アイランドを追加します。

## 安定したルートと見出し {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

先頭にスラッシュを付けると、`slug` は絶対サイトルートになります。相対スラッグはドキュメントのディレクトリから解決されます。`index.md` は親ルートを使用します。`id` はコーパスやサイドバー内でドキュメントを識別する名前であり、公開ルートとは別個に管理されます。

他のページや外部の読者がリンクに依存する場合は、明示的な見出しIDを使用してください。自動生成された見出しが重複する場合は、一意の数値サフィックスが付与されます。明示的なIDの重複はエラーになります。

## 単一のソース、複数のリーダー {#one-source-multiple-readers}

:::note{title="契約を可視化する"}
状態の所有権、前提条件、障害時の挙動、クリーンアップを例の近くに記述してください。検索およびエージェント向けエクスポートは、同じ公開ドキュメントツリーを参照します。
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

図の下にある **Diagram source** を開くと、Mermaidの入力を確認できます。これはブラウザーがレンダリングするものと同じ入力です。

Mermaid図は、ELKレイアウトを含め、実際のブラウザーエンジンを使用して描画されます。静的HTMLには読み取り可能な図のソースが保持されます。クライアントは `MermaidDiagram` を登録し、アイランドが表示領域に入ったときにエンジンを読み込みます。無効な図の場合はエラーを表示し、ソースを保持します。共有ヘルパーは `@omnitron-dev/lumen-ast/diagrams` から利用できます。SVGレンダリングにはブラウザーDOMが必要です。現在、PDFおよびMarkdownエクスポートでは図のソースが保持されます。句読点や記号を含むラベルは、`A["Infrastructure (Docker / bare-metal)"]` のように引用符で囲んでください。Mermaidのエスケープコードでは、HTMLの `&` プレフィックスを付けずに `#quot;` または `#40;` を使用します。狭い画面では、図を横にスクロールするか、ソースを展開して確認してください。

## ファイルツリー {#file-trees}

ディレクトリ構成には組み込みのファイルツリーブロックを使用してください。ファイル名はインラインコードで記述し、説明は通常のMarkdownで記述します。Lumen 0.4.8以降では、子要素を持つフォルダーはキーボードで操作可能なネイティブの展開コントロールを使用し、初期状態で展開されます。

:::filetree{title="my-service/"}
- `src/` — アプリケーションソース
  - `main.ts` — エントリーポイント
  - `modules/`
    - `users.module.ts` — 機能モジュール
- `package.json` — 依存関係とコマンド
:::

このツリーを再現するには、次のMarkdownをコピーしてください：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

このブロックは静的HTMLとしてレンダリングされます。ネストされたリスト、ファイル名、および注釈は、検索、Markdown、PDFエクスポートでも読み取り可能なまま保持されます。ファイルは見かけだけのリンクにはなりません。これはLumenのビルドディレクティブです。PrismのResearchEditorでは不透過なソースとして保持され、スタンドアロンのResearchDocumentリーダーではファイルツリーをレンダリングせず、未知のディレクティブとして報告されます。

## 選択的Reactアイランド {#selective-react-islands}

PDXウィジェットはリテラルのpropsを宣言します。サイトのクライアントエントリーは `LumenShell` にReactコンポーネントを登録し、共有ポータルランタイムが宣言されたトリガーでそのコンポーネントをアクティベートします。

```jsx
<ApiExplorer hydrate="load" />
```

このサイトの [APIエクスプローラー](../reference/api-index.mdx) は、生成された公開エクスポート一覧をバックエンドとする動作中のアイランドです。ドキュメントの残りの部分はサーバーレンダリングされたまま維持され、JavaScriptなしでも閲覧できます。

サポートされているアクティベーショントリガーは `load`、`idle`、`visible`、`interaction` です。propsは `@omnitron-dev/lumen-ast/islands` を通じてSSRとブラウザー間で共有される厳格なJSON境界を越えて渡されます。サポートされていない値、循環参照、およびサイズ超過のpropsは明示的に失敗し、別の値へ暗黙的に変換されることはありません。任意のドキュメント式はアプリケーションコードではありません。アプリケーションコンポーネントは信頼されたクライアントエントリーでインポートして登録してください。

## コンポーネントソース {#component-source}

`@omnitron-dev/lumen-ui/blocks` の `ComponentExample` を使用すると、信頼されたReactプレビューを、それを実装する正確なモジュールと並べて表示できます：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="バージョン要件"}
`ComponentExample` およびそのネイティブのSource展開コントロールとResetコントロールは、Lumen 0.4.8以降で利用できます。プレビューのエラー分離、段階的なシンタックスハイライト、および `@omnitron-dev/lumen-ast/highlight` エントリーには、Lumen 0.4.9以降が必要です。
:::

Sourceはネイティブの展開コントロールを使用しており、ハイドレーション前でも読み取り可能です。Resetはソースを開いたままプレビューを再マウントします。クライアントのレンダリングエラーはプレビュー内に留まるため、SourceとResetは引き続き利用できます。コピーコントロールは元のテキスト、コメント、改行をそのまま保持します。[Prismカタログ](../frontend/prism/components.md)でも同じフレームが使用されています。

`CodeBlock` は、ソースが表示領域に入るとライトテーマおよびダークテーマのシンタックスカラーを適用します。これにはブラウザーセーフな `@omnitron-dev/lumen-ast/highlight` エントリーが使用されており、`highlightCode` とリテラルトークン型をエクスポートして、要求された言語文法をオンデマンドで読み込みます。TypeScriptコンパイラとTwoslashはクライアントバンドルの外に留まります。未知の言語はプレーンテキストのままになり、文法のダウンロードに失敗した場合は完全なソースの横にステータスが表示されます。

0.4.12以降では、シンタックスカラーはマシンの負荷に依存しません。トークン化には決定的な入力バジェットが使用されます。最大2,500行（これを超えるブロックでは最初の400行）、1行あたり2,048文字、合計131,072文字までです。バジェットを超える最初の行の手前で停止し、その行と以降のすべてのソースはプレーンテキストとして保持されます。コピー操作では常に元のソース全体と改行コードが保持されます。

## 推論された型の検査 {#inspect-inferred-types}

`typescript twoslash` コードフェンスは、実際のTypeScript言語サービスによる解析を要求します。キャレットは直前の行のシンボルを指します：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上記の注釈はこのサイトのビルド時に生成されたものであり、手書きの型ラベルではありません。解析はスタンドアロンの仮想ファイル内でコンパイラにパッケージされた標準ライブラリを使用して行われるため、コードを実行したり、このWebサイトのワークスペース依存関係をインポートしたりすることはありません。

## 数式を含むドキュメント {#mathematical-documents}

$E = mc^2$ のようなインライン数式やディスプレイ数式にはKaTeXを使用します：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

このサイトのクライアントエントリーは `@omnitron-dev/prism/components/research/styles.css` をインポートしているため、Viteが共有の数式スタイルシートとフォントを他のローカルアセットと一緒に公開します。フォントCDNは不要です。

論文などのドキュメントを出力するには、`pdf.paperSections` に必要なドキュメントIDまたはソースパスを設定し、次を実行します：

```bash
lumen pdf --outDir papers
```

このコマンドは、オフラインのTypstコンパイラを使用して、選択された公開ドキュメントごとに1つのPDFを書き出します。出力ディレクトリの指定は必須です。公開対象が空である場合、または未知の `pdf.paperSections` エントリーがある場合は、コンパイル前に失敗します。ドキュメントIDによってそのディレクトリ内のPDFファイル名が決定され、絶対パスやディレクトリトラバーサルは拒否されます。サポートされていない数式コマンドは明示的に失敗します。HTML用の `katexMacros` はPDFマクロを定義しません。また、図ブロックはPDF出力ではソースのまま保持されます。

公開ドキュメントID、ルート、および数式オブジェクトIDのTypeScriptユニオン型をエクスポートするには、`lumen types --outDir generated` を使用します。意図的に空のコーパスを指定した場合は `never` ユニオンが生成されます。どちらのエクスポートコマンドもパースエラーを拒否し、Lumenの検証済みパブリッシャーを通じて前回の生成結果全体を置き換えます。コンパイルに失敗した場合は、以前の出力が保持されます。各エクスポートには、静的サイトの出力先およびその祖先または子孫ディレクトリとは別の専用ディレクトリを使用してください。

設定されたソースディレクトリ（デフォルトでは `docs`）は存在している必要があります。`pagesDir` にのみコンテンツがあるサイトなど、ディレクトリが空であっても問題ありません。明示的に設定されたページディレクトリも存在している必要があります。存在しないディレクトリは空のコーパスではなくエラーになります。

## 分離された例の実行 {#run-an-isolated-example}

このJavaScriptスニペットは、ケイパビリティを持たないQuickJSランタイムを備えた専用のブラウザーワーカー内で実行されます。ネットワーク、DOM、ファイルシステム、またはホストの認証情報にはアクセスできません。スニペットを編集しても変更されるのはこのローカルの例のみであり、Omnitronサービスは呼び出されません。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上記のエディターは、このPDXウィジェットのリテラル `code` 値で初期化されます：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

初期式を実行すると `[2, 4, 6]` が生成されます。乗数を変更して再度実行してみてください。ページを再読み込みすると式がリセットされます。タイムアウトや無効な式の結果は結果エリアに表示され、次の実行は新しい環境で開始されます。

## 横幅の広いコンテンツの閲覧 {#reading-wide-content}

コード、テーブル、図、およびAPIシンボルリストは、それぞれ独自のネイティブスクロールを保持します。内部スクロールバーは細く保たれ、レイアウトを変更することなくホバー時またはキーボードフォーカス時に表示されます。タッチ環境およびハイコントラストモードでは、ネイティブの視認性が維持されます。Tabキーでコードブロック、テーブル、または図に移動し、矢印キーでスクロールできます。ファイルツリーでは既存の展開コントロールを使用します。静的HTMLはクライアントのJavaScriptなしでも利用可能なままです。

Markdownテーブルでは、ハイフンの行が列ヘッダーを示します。数値列を右揃えにするには末尾にコロンを追加し、中央揃えにするには両端にコロンを付けます。このマニュアルには、HTMLおよびPDFでこれらの配置設定を保持するLumenレンダラーの修正が含まれています。Markdownミラーも元の配置を保持します。実際のテーブルは[パッケージ一覧](../reference/packages.md)で確認できます。

## 結果の検証 {#verify-the-result}

執筆中は `lumen check` を実行し、その後ビルドして実際の出力を確認してください。パーサーがウィジェットを受け入れたからといって、登録されたコンポーネントが読み込まれた証拠にはなりません。本番プレビューで実際に操作して確認してください。キーボードフォーカス、狭いビューポート、および両方のカラーテーマをチェックしてください。

## プログラムからのASTおよびUIエントリーポイント {#programmatic-ast-and-ui}

カスタムビルドツール、エディター、およびインタラクティブアイランドは、CLIをシェルから呼び出すことなく、基盤となるASTコンパイラとUIプリミティブを直接利用できます：

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 関連項目 {#see-also}

- [アーキテクチャと検証境界](./architecture.md)
- [動作するショーケース](./showcase.md)
- [ユースケース](./use-cases.md)
- [このサイトのビルド](./this-site.md)
