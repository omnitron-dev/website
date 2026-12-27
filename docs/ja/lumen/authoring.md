---
id: "ja/lumen/authoring"
slug: "/ja/docs/lumen/authoring"
title: "Lumen によるドキュメント執筆"
description: "リンク、タブ、実行可能なサンプル、数式、ダイアグラムを備えた Lumen ページの書き方を説明します。"
locale: "ja"
canonicalId: "lumen/authoring"
canonicalSha256: "335686912b764c63"
---

# Lumen によるドキュメント執筆 {#authoring-with-lumen}

ドキュメントは静的 HTML としても有用であるように保ちます。読者が結果を確認するうえでインタラクションが役立つ箇所にのみアイランドを追加してください。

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

先頭にスラッシュを付けると、`slug` はサイトの絶対ルートになります。相対形式の `slug` はドキュメントのディレクトリを基準に解決されます。`index.md` は親ルートを使用します。`id` はコーパスおよびサイドバー内でドキュメントを識別する名前であり、公開ルートとは別個に扱われます。

他のページや外部の読者がリンクに依存する場合は、明示的な見出し ID を使用してください。同じ名前の見出しが自動生成で重複した場合は一意の数値サフィックスが付与されます。明示的な ID の重複はエラーになります。

## 1 つのソース、複数のリーダー {#one-source-multiple-readers}

:::note{title="契約を明確に保つ"}
所有権、前提条件、失敗時の動作、およびクリーンアップ処理はサンプルのすぐそばに明記してください。検索機能やエージェント向けエクスポートも、同じ公開ドキュメントツリーを参照します。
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

図の下にある **Diagram source** を開くと、Mermaid 入力を確認できます。これはブラウザーがレンダリングする入力と同一のものです。

Mermaid ダイアグラムは、ELK レイアウトを含め、実際のブラウザーエンジンを使用して描画されます。静的 HTML には読み取り可能なダイアグラムのソースが保持されます。クライアントは `MermaidDiagram` を登録し、アイランドが表示領域に入ったタイミングでエンジンを読み込みます。無効なダイアグラムの場合はエラーが表示され、ソースはそのまま保持されます。共有ヘルパーは `@omnitron-dev/lumen-ast/diagrams` から利用できます。SVG レンダリングにはブラウザーの DOM が必要であり、PDF および Markdown エクスポートでは現在のところダイアグラムのソースがそのまま出力されます。句読点や記号を含むラベルは `A["Infrastructure (Docker / bare-metal)"]` のように引用符で囲んでください。Mermaid のエスケープコードには、HTML の `&` プレフィックスを付けずに `#quot;` や `#40;` を使用します。画面幅が狭い場合は、ダイアグラムを横スクロールするか、ソースを展開して確認してください。

## ファイルツリー {#file-trees}

ディレクトリ構成を示すには組み込みのファイルツリーブロックを使用します。ファイル名はインラインコードで、説明は通常の Markdown で記述してください。Lumen 0.4.8 以降では、子要素を持つフォルダーにキーボード操作可能なネイティブの開閉コントロールが使用され、初期状態では展開されています。

:::filetree{title="my-service/"}
- `src/` — アプリケーションソース
  - `main.ts` — エントリーポイント
  - `modules/`
    - `users.module.ts` — 機能モジュール
- `package.json` — 依存関係とコマンド
:::

このツリーを再現するには、次の Markdown をコピーしてください。

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

このブロックは静的 HTML としてレンダリングされます。ネストされたリスト、ファイル名、および注釈は、検索、Markdown、PDF の各エクスポートでも読み取り可能なまま保持され、ファイルが疑似的なリンクになることはありません。これは Lumen のビルドディレクティブです。Prism ResearchEditor ではそのまま不透明なソースとして保持され、スタンドアロンの ResearchDocument リーダーではファイルツリーをレンダリングする代わりに不明なディレクティブとして報告されます。

## 選択的な React アイランド {#selective-react-islands}

PDX ウィジェットはリテラルの props を宣言します。サイトのクライアントエントリーでその React コンポーネントを `LumenShell` に登録すると、共有ポータルランタイムが宣言されたトリガーでコンポーネントをアクティブ化します。

```jsx
<ApiExplorer hydrate="load" />
```

このサイトの [API エクスプローラー](../reference/api-index.mdx) は、自動生成された公開エクスポートインベントリをバックエンドとして動作するアイランドです。ドキュメントの残りの部分はサーバーレンダリングされたままであり、JavaScript なしでも閲覧できます。

サポートされているアクティブ化トリガーは、`load`、`idle`、`visible`、および `interaction` です。props は `@omnitron-dev/lumen-ast/islands` を介して、SSR とブラウザーが共有する厳格な JSON 境界を通過します。サポートされていない値、循環参照、サイズ上限を超える props は明示的に失敗し、別の値へ暗黙的に変換されることはありません。ドキュメント内の任意の式はアプリケーションコードではありません。アプリケーションコンポーネントは、信頼されたクライアントエントリーでインポートして登録してください。

## コンポーネントソース {#component-source}

`@omnitron-dev/lumen-ui/blocks` の `ComponentExample` を使用すると、実装元の正確なモジュールと並べて信頼された React プレビューを表示できます。

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="バージョン要件"}
`ComponentExample`、そのネイティブの Source 開閉パネル、および Reset コントロールは Lumen 0.4.8 から利用可能です。プレビューのエラー分離、プログレッシブなシンタックスハイライト、および `@omnitron-dev/lumen-ast/highlight` エントリーには Lumen 0.4.9 以降が必要です。
:::

Source はネイティブの開閉コントロールを使用しており、ハイドレーション前でも読み取り可能です。Reset はソースを開いたままプレビューを再マウントします。クライアント側のレンダリングエラーはプレビュー内に留まるため、Source と Reset は引き続き利用できます。コピーコントロールは元のテキスト、コメント、改行をそのまま保持します。[Prism カタログ](../frontend/prism/components.md)でも同じフレームが使用されています。

`CodeBlock` は、ソースが表示領域に入るとライト／ダークテーマ対応のシンタックスカラーを適用します。これにはブラウザーセーフな `@omnitron-dev/lumen-ast/highlight` エントリーが使用され、`highlightCode` とリテラルトークン型をエクスポートし、要求された言語文法をオンデマンドで読み込みます。TypeScript コンパイラと Twoslash はクライアントバンドルの外に置かれます。未知の言語はプレーンテキストのままになり、文法のダウンロードに失敗した場合は完全なソースの横にステータスが表示されます。

0.4.12 以降では、シンタックスハイライトの適用はマシンの負荷に依存しません。トークン化には決定論的な入力バジェットが用いられます。最大 2,500 行（それより大きいブロックでは先頭 400 行）、1 行あたり 2,048 文字、合計 131,072 文字までです。バジェットを超える最初の行の手前で処理を停止し、その行とそれ以降のソースはすべてプレーンテキストとして保持されます。コピー操作では、常に元の完全なソースと改行コードが保持されます。

## 推論された型の確認 {#inspect-inferred-types}

`typescript twoslash` コードフェンスは、実際の TypeScript 言語サービスに解析を要求します。キャレットは直前の行にあるシンボルを指します。

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上記の注釈は、このサイトのビルド時に生成されたものであり、手書きの型ラベルではありません。解析は、コンパイラにパッケージされた標準ライブラリを使用して独立した仮想ファイル内で実行されるため、コードを実行したり、この Web サイトのワークスペース依存関係をインポートしたりすることはありません。

## 数式を含むドキュメント {#mathematical-documents}

$E = mc^2$ のようなインライン数式やディスプレイ数式には KaTeX を使用します。

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

このサイトのクライアントエントリーでは `@omnitron-dev/prism/components/research/styles.css` をインポートしているため、Vite は共有の数式スタイルシートとそのフォントを他のローカルアセットと一緒に公開します。フォント CDN は不要です。

論文などの PDF を生成するには、`pdf.paperSections` に目的のドキュメント ID またはソースパスを設定し、次のコマンドを実行します。

```bash
lumen pdf --outDir papers
```

このコマンドは、オフラインの Typst コンパイラを使用して、選択された公開ドキュメントごとに 1 つの PDF を書き出します。出力ディレクトリの指定は必須であり、選択された公開ドキュメントが空の場合や不明な `pdf.paperSections` エントリーがある場合は、コンパイル前に失敗します。そのディレクトリ内の PDF ファイル名はドキュメント ID に基づいて決定され、絶対パスやディレクトリトラバーサルは拒否されます。サポートされていない数式コマンドは明示的に失敗します。HTML 用の `katexMacros` は PDF のマクロを定義するものではありません。また、ダイアグラムブロックは PDF 出力ではソースがそのまま保持されます。

`lumen types --outDir generated` を使用すると、公開ドキュメント ID、ルート、および数式オブジェクト ID の TypeScript ユニオン型をエクスポートできます。意図的に空のコーパスの場合は `never` ユニオンが生成されます。どちらのエクスポートコマンドもパースエラーを拒否し、Lumen の検証済みパブリッシャーを通じて前回の生成結果全体を置き換えます。コンパイルに失敗した場合は、前回の出力が保持されます。各エクスポートには、静的サイトの出力ディレクトリやその上位・下位ディレクトリとは別の専用ディレクトリを使用してください。

設定されたソースディレクトリ（デフォルトでは `docs`）は存在している必要があります。`pagesDir` のみにコンテンツを持つサイトを含め、ソースディレクトリが空であることは許容されますが、明示的に設定されたページディレクトリも同様に存在していなければなりません。ディレクトリが存在しない場合は、空のコーパスではなくエラーとして扱われます。

## 分離されたサンプルの実行 {#run-an-isolated-example}

この JavaScript スニペットは、ケーパビリティを持たない QuickJS ランタイムを備えた専用のブラウザーワーカー内で実行されます。ネットワーク、DOM、ファイルシステム、ホスト資格情報へのアクセスはありません。スニペットを編集しても、このローカルのサンプルが変更されるだけであり、Omnitron サービスが呼び出されることはありません。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上記のエディターは、この PDX ウィジェットのリテラル `code` 値で初期化されます。

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

初期の式を実行すると `[2, 4, 6]` が出力されます。乗数を変更して再度実行してみてください。ページを再読み込みすると式がリセットされます。タイムアウトや無効な式が発生した場合は結果エリアに表示され、次回の実行では新しい実行環境で開始されます。

## 横幅の広いコンテンツの閲覧 {#reading-wide-content}

コード、テーブル、ダイアグラム、および API シンボル一覧は、それぞれ独自のネイティブスクロールを維持します。内部スクロールバーは細く保たれ、レイアウトを変更することなくホバー時またはキーボードフォーカス時に表示されます。タッチ操作モードおよびハイコントラストモードでは、ネイティブの視認性が維持されます。Tab キーでコードブロック、テーブル、またはダイアグラムに移動し、矢印キーでスクロールできます。ファイルツリーでは既存の開閉コントロールを使用します。静的 HTML はクライアント側の JavaScript なしでも利用可能なままです。

Markdown テーブルでは、ハイフンの行が列ヘッダーを示します。数値列を右揃えにするには末尾にコロンを付け、中央揃えにするには両端にコロンを付けます。このマニュアルには、HTML と PDF でそれらの配置設定を保持する Lumen レンダラーの修正が含まれています。Markdown ミラーでも元の配置が保持されます。実際のテーブルは[パッケージ一覧](../reference/packages.md)で確認できます。

## 結果の検証 {#verify-the-result}

執筆中に `lumen check` を実行し、その後ビルドして実際の出力を確認してください。パーサーがウィジェットを受け付けたからといって、登録されたコンポーネントが読み込まれたとは限りません。本番プレビューで実際に動作を確認してください。また、キーボードフォーカス、狭いビューポート、および両方のカラーテーマも確認してください。

## プログラムからの AST および UI エントリーポイント {#programmatic-ast-and-ui}

カスタムのビルドツール、エディター、およびインタラクティブアイランドは、CLI を呼び出すことなく、基盤となる AST コンパイラと UI プリミティブを直接利用できます。

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` は、0 始まりの半開 UTF-16 範囲（`LumenTextRange`）を双方向（`'text'` → `'source'` または `'source'` → `'text'`）にマッピングします。CRLF/CR → LF の改行正規化のみを許容し、位置情報が欠落している場合、テキストが変換されている場合、範囲が不正な場合、または境界が CRLF やサロゲートペアを分断する場合は `{ kind: 'unavailable', reason }` を返します。

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 関連項目 {#see-also}

- [アーキテクチャと検証境界](./architecture.md)
- [動作ショーケース](./showcase.md)
- [ユースケース](./use-cases.md)
- [このサイトのビルド](./this-site.md)
