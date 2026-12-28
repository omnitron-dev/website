---
id: "ja/lumen/authoring"
slug: "/ja/docs/lumen/authoring"
title: "Lumenによるドキュメント作成"
description: "リンク、タブ、実行可能なサンプル、数式、図表を含むLumenページを作成します。"
locale: "ja"
canonicalId: "lumen/authoring"
canonicalSha256: "9970072231ae2dae"
---

# Lumenによるドキュメント作成 {#authoring-with-lumen}

ドキュメントは静的HTMLとしても有用な状態を保ちます。読者が結果を検査するうえでインタラクションが役立つ箇所には、アイランド（island）を追加します。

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

先頭にスラッシュを付けると、`slug` はサイトの絶対ルートになります。相対的な `slug` はドキュメントのディレクトリから解決されます。`index.md` は親ルートを使用します。`id` はコーパスおよびサイドバー内でドキュメントを識別する名前であり、公開ルートとは別個に管理されます。

他のページや外部の読者がリンクに依存する場合は、明示的な見出しIDを使用してください。自動生成される見出しが重複すると一意の数値サフィックスが付与されます。明示的なIDの重複はエラーとなります。

### Frontmatterスキーマとアクセス射影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（`@omnitron-dev/lumen-ast`、ハード制限として `MAX_DOCUMENT_BYTES` = `10 MiB` および `MAX_FRONTMATTER_BYTES` = `64 KiB`）は、`id`、`title`、`description`、`status`、`version`、`tags`、`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、`hide_table_of_contents`、`slug`、`custom_edit_url`、および `locale` を検証します。

アクセス射影（access projection）は `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`）と `defaultRoleGrants`（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`）を使用し、認識されない値に対しては `FRONTMATTER_INVALID_ACCESS` でフェイルクローズします。また、`access` / `data-access` 属性を使って個別の見出しやブロックを制限することもできます。見出しを制限すると、HTML、検索、またはMarkdownエクスポートの前にそのセクション全体とネストされたサブセクションが取り除かれます。

## 単一ソース、多様な読者 {#one-source-multiple-readers}

Lumenは `:::<kind>{title="..."}` 構文を使って6種類の組み込みアドモニション（`ADMONITION_KINDS`: `note`、`tip`、`warning`、`danger`、`info`、`caution`）をサポートしています。

:::note{title="コントラクトを明示する"}
状態の所有権、前提条件、失敗時の挙動、クリーンアップはサンプルのすぐそばに記載してください。検索機能やエージェント向けエクスポートも、同じ公開ドキュメントツリーを参照します。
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

図の下にある **Diagram source** を開くと、Mermaidの入力を確認できます。これはブラウザーがレンダリングするのと同じ入力です。

Mermaid図は、ELKレイアウトを含め実際のブラウザーエンジンを使用して描画されます。静的HTMLには可読な図のソースが保持されます。クライアントは `MermaidDiagram` を登録し、アイランドが表示領域に入ったときにエンジンを読み込みます。無効な図の場合はエラーが表示され、ソースはそのまま保持されます。共有ヘルパーは `@omnitron-dev/lumen-ast/diagrams` から利用できます。SVGレンダリングにはブラウザーのDOMが必要であり、PDFおよびMarkdownエクスポートでは現在、図のソースが保持されます。句読点や記号を含むラベルは `A["Infrastructure (Docker / bare-metal)"]` のように引用符で囲んでください。Mermaidのエスケープコードには、HTMLの `&` プレフィックスを付けずに `#quot;` または `#40;` を使用します。狭い画面では、図を横スクロールするかソースを展開して確認してください。

## ファイルツリー {#file-trees}

ディレクトリ構成には組み込みのファイルツリーブロックを使用してください。ファイル名はインラインコードで、説明は通常のMarkdownで記述します。Lumen 0.4.8以降、子要素を持つフォルダーにはキーボード操作に対応したネイティブの開示コントロール（disclosure control）が使用され、初期状態では展開されています。

:::filetree{title="my-service/"}
- `src/` — アプリケーションソース
  - `main.ts` — エントリーポイント
  - `modules/`
    - `users.module.ts` — 機能モジュール
- `package.json` — 依存関係とコマンド
:::

このツリーを再現するには、次のMarkdownをコピーしてください。

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

このブロックは静的HTMLとしてレンダリングされます。ネストされたリスト、ファイル名、注釈は検索、Markdown、PDFエクスポートでも読み取り可能なまま残り、ファイルが擬似的なリンクになることはありません。これはLumenのビルドディレクティブです。PrismのResearchEditorでは不透明な（opaque）ソースとして保持され、スタンドアロンのResearchDocumentリーダーではファイルツリーをレンダリングせず、未知のディレクティブとして報告します。

## 選択的なReactアイランド {#selective-react-islands}

PDXウィジェットはリテラルなpropsを宣言します。サイトのクライアントエントリーは `LumenShell` にReactコンポーネントを登録し、共有ポータルランタイムが宣言されたトリガーでそれを有効化します。

```jsx
<ApiExplorer hydrate="load" />
```

このサイトの[APIエクスプローラー](../reference/api-index.mdx)は、生成された公開エクスポートインベントリをバックエンドとする動作中のアイランドです。ドキュメントの残りの部分はサーバーレンダリングされており、JavaScriptなしでも閲覧できます。

サポートされている起動トリガーは、`load`、`idle`、`visible`、`interaction`、およびカスタムDOMイベントトリガー（`on<event>`、例: `setupEventTrigger` によってサポートされる `onopen-inspector`）です。propsは `@omnitron-dev/lumen-ast/islands`（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`、ネストは最大 `64` 階層）を通じてSSRとブラウザーで共有される厳格なJSON境界を越えます。サポートされない値、循環参照、サイズ上限を超えたpropsは暗黙的に別の値へ変換されることなく、明示的にエラーとなります。任意のドキュメント式はアプリケーションコードではありません。アプリケーションコンポーネントは信頼されたクライアントエントリー内でインポートして登録してください。

## コンポーネントソース {#component-source}

`@omnitron-dev/lumen-ui/blocks` の `ComponentExample` を使用すると、実装している実際のモジュールと並べて信頼されたReactプレビューを配置できます。

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="バージョン要件"}
`ComponentExample`、ネイティブのSource開示コントロール、およびResetコントロールはLumen 0.4.8から利用可能です。プレビューのエラー分離、プログレッシブ構文ハイライト、および `@omnitron-dev/lumen-ast/highlight` エントリーにはLumen 0.4.9以降が必要です。
:::

Sourceはネイティブの開示コントロールを使用しており、ハイドレーション前でも閲覧できます。Resetはソースを開いたままプレビューを再マウントします。クライアントのレンダリングエラーはプレビュー内に留まるため、SourceとResetは引き続き利用可能です。コピーコントロールは元のテキスト、コメント、改行を保持します。[Prismカタログ](../frontend/prism/components.md)も同じフレームを使用しています。

`CodeBlock` は、ソースが表示領域に入るとライトおよびダークの構文カラーを適用します。ブラウザーセーフな `@omnitron-dev/lumen-ast/highlight` エントリーを使用しており、`highlightCode` とリテラルトークン型をエクスポートし、要求された言語文法をオンデマンドで読み込みます。TypeScriptコンパイラとTwoslashはクライアントバンドルの外に保たれます。未知の言語はプレーンテキストのままになり、文法のダウンロードに失敗した場合は完全なソースの横にステータスが表示されます。

0.4.12以降、構文カラーはマシンの負荷に依存しません。トークン化には決定論的な入力バジェットが使用されます。最大2,500行（より大きなブロックの場合は最初の400行）、1行あたり2,048文字、合計131,072文字までです。バジェットを超過する最初の行の直前で処理を停止し、その行とそれ以降のすべてのソースはプレーンテキストとして保持されます。コピー時には常に完全な元のソースと改行コードが保持されます。

コードブロックはマジック行コメント（`@omnitron-dev/lumen-ast` の `parseCodeDirectives`）もサポートしています。`//`、`#`、または `/* */` コメント内で `[!code highlight]`、`[!code ++]`（差分追加）、`[!code --]`（差分削除）、および `[!code focus]` を使用できます。

## 推論された型の検査 {#inspect-inferred-types}

`typescript twoslash` フェンスは実際のTypeScript言語サービスに解析を要求します。キャレット（`^`）は直前の行のシンボルを指します。

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上記の注釈はこのサイトのビルド時に生成されたものであり、手書きの型ラベルではありません。解析はスタンドアロンの仮想ファイル内でコンパイラにパッケージされた標準ライブラリを使用するため、コードを実行したり、このWebサイトのワークスペース依存関係をインポートしたりすることはありません。

## 数式を含むドキュメント {#mathematical-documents}

$E = mc^2$ のようなインライン数式やディスプレイ数式にはKaTeXを使用します。

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

このサイトのクライアントエントリーは `@omnitron-dev/prism/components/research/styles.css` をインポートしているため、Viteが共有の数式スタイルシートとそのフォントを他のローカルアセットと一緒に公開します。フォントCDNは不要です。

### 形式数学環境とスマート相互参照 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` は10種類の形式数学環境タイプ（`FORMAL_MATH_ENV_TYPES`: `axiom`、`definition`、`theorem`、`lemma`、`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`）をサポートしており、属性として `id`、`title`、`status`（`MATH_STATUS_VALUES`: `verified`、`draft`、`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、`of`/`for`、および `access` を指定できます。`MathNumberingEngine`、`resolveProofLink`、`generateMathAnchor`、および `QED_SYMBOL` がドキュメント横断の自動番号付けと証明リンクを制御します。

インラインの**スマート相互参照**（`@thm:spectral-decomp` や `@api:CorpusGraph#resolveAnchor` のような `@<domain>:<target>`）は、`parseSmartRef` および `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）によって解析され、コーパスグラフに対して解決されます。

論文を生成する場合は、`pdf.paperSections` に目的のドキュメントIDまたはソースパスを設定し、次のコマンドを実行します。

```bash
lumen pdf --outDir papers
```

このコマンドは、オフラインTypstコンパイラ（`@omnitron-dev/lumen-ast/typst` の `compileTypst(ast, options)`）を使用して、選択された公開ドキュメントごとに1つのPDFを書き出します。`PdfOptions` / `TypstOptions` では、`paperSize`（デフォルト `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、カスタム `fontData`（最大 `16` ファイル / `32 MiB`）、`timeoutMs`（デフォルト `30_000`、最大 `120_000`）、および `signal` を設定できます。バンドルされているオフラインフォントは `NewCM10-*`、`NewCMMath-Regular.otf`、`DejaVuSansMono.ttf` です。ハード制限により、Typstソースは `2 MiB`、出力PDFは `64 MiB`、個別の数式は `32 KiB`、同時実行数は `4` ワーカーまでに制限されています。出力ディレクトリは必須であり、公開対象の選択が空である場合や未知の `pdf.paperSections` エントリがある場合は、コンパイル前に失敗します。そのディレクトリ内のPDFファイル名はドキュメントIDによって決まり、絶対パスやディレクトリトラバーサルは拒否されます。サポートされていない数式コマンドは明示的に失敗します。HTML用の `katexMacros` はPDFマクロを定義しません。図表ブロックはPDF出力においてソースをそのまま保持します。

公開ドキュメントID、ルート、および数学オブジェクトIDのTypeScriptユニオン型をエクスポートするには、`lumen types --outDir generated` を使用します。意図的に空にしたコーパスでは `never` ユニオンが生成されます。どちらのエクスポートコマンドもパースエラーを拒否し、Lumenの検証済みパブリッシャーを通じて前回の生成物全体を置き換えます。コンパイルに失敗した場合は前回の出力が保持されます。各エクスポートには、静的サイトの出力先およびその親・子孫ディレクトリとは分離された専用のディレクトリを使用してください。

設定されたソースディレクトリ（デフォルトでは `docs`）は存在している必要があります。`pagesDir` にのみコンテンツがあるサイトを含め、中身が空であっても構いませんが、明示的に設定されたページディレクトリも存在している必要があります。ディレクトリが存在しない場合は、空のコーパスではなくエラーとして扱われます。

## 分離されたサンプルを実行する {#run-an-isolated-example}

このJavaScriptスニペットは、ケーパビリティを持たないQuickJSランタイムを備えた専用のブラウザーワーカー内で実行されます。ネットワーク、DOM、ファイルシステム、ホスト資格情報へのアクセスはありません。スニペットを編集してもこのローカルのサンプルのみが変更され、Omnitronサービスを呼び出すことはありません。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上記のエディターは、このPDXウィジェットのリテラルな `code` 値で初期化されます。

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

初期の式を実行すると `[2, 4, 6]` が出力されます。乗数を変更してもう一度実行してみてください。ページを再読み込みすると式がリセットされます。タイムアウトや無効な式は結果エリアに表示され、次の実行では新しい実行環境が開始されます。

独自のインタラクティブプレイグラウンドを埋め込むアプリケーションでは、`@omnitron-dev/lumen-ui` の `NetronPlayground` および `executeSandboxedCode`（`mode: 'local' | 'server'`、`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）を使用できます。

## 横幅の広いコンテンツを読む {#reading-wide-content}

コード、表、図表、およびAPIシンボル一覧はそれぞれ独自のネイティブスクロールを維持します。内部スクロールバーは細く保たれ、レイアウトを変更することなくホバー時またはキーボードフォーカス時に表示されます。タッチモードやハイコントラストモードではネイティブの視認性が維持されます。Tabキーでコードブロック、表、図表に移動し、矢印キーでスクロールできます。ファイルツリーは既存の開示コントロールを使用します。静的HTMLはクライアント側のJavaScriptなしでも利用可能です。

Markdownの表では、ダッシュ（ハイフン）の行が列ヘッダーを示します。数値列を右揃えにするには末尾にコロンを付け、中央揃えにするには両端にコロンを付けます。このマニュアルには、HTMLとPDFでもそれらの指定を保持するLumenレンダラーの修正が含まれています。Markdownミラーも元の配置を保持します。実際の表は[パッケージ一覧](../reference/packages.md)で確認できます。

## 結果を確認する {#verify-the-result}

執筆中は `lumen check` を実行し、その後ビルドして実際の出力を確認してください。パーサーがウィジェットを受け入れたとしても、登録されたコンポーネントが読み込まれた証拠にはなりません。本番プレビューで実際に動作を試してください。キーボードフォーカス、狭いビューポート、および両方のカラーテーマも確認してください。

## プログラムによる AST および UI エントリーポイント {#programmatic-ast-and-ui}

カスタムビルドツール、エディター、およびインタラクティブアイランドは、CLI を外部プロセスとして呼び出すことなく、基盤となる AST コンパイラと UI プリミティブを直接利用できます:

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

`projectTextRange(input, leaf, rendered, space, range)` は、0 始まりの半開 UTF-16 範囲（`LumenTextRange`）を双方向（`'text'` → `'source'` または `'source'` → `'text'`）にマッピングします。CRLF/CR → LF の改行正規化のみを許容し、位置情報が欠落している場合、テキストが変換されている場合、境界が無効な場合、または境界が CRLF やサロゲートペアを分割している場合は、`{ kind: 'unavailable', reason }` を返します。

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
