---
id: "ja/lumen/authoring"
slug: "/ja/docs/lumen/authoring"
title: "Lumenでのドキュメント作成"
description: "リンク、タブ、実行可能なサンプル、数式、図表を含むLumenページを作成します。"
locale: "ja"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# Lumenでのドキュメント作成 {#authoring-with-lumen}

ドキュメントは静的なHTMLとして有用な状態を保ちます。読者が結果を確認する際にインタラクションが役立つ箇所に、アイランド（island）を追加してください。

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

先頭にスラッシュを付けると、`slug`はサイトの絶対ルートになります。相対スラッグはドキュメントのディレクトリを基準に解決されます。`index.md`は親ルートを使用します。`id`はコーパスやサイドバー内でドキュメントを識別する名前であり、公開ルートとは独立しています。

他のページや外部の読者がリンクに依存する場合は、明示的な見出しIDを使用してください。同じテキストの自動見出しが重複する場合は、一意の数値サフィックスが付与されます。明示的なIDの重複はエラーになります。

### Frontmatterスキーマとアクセス射影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（`@omnitron-dev/lumen-ast`、上限は`MAX_DOCUMENT_BYTES` = `10 MiB`および`MAX_FRONTMATTER_BYTES` = `64 KiB`）は、`id`、`title`、`description`、`status`、`version`、`tags`、`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、`hide_table_of_contents`、`slug`、`custom_edit_url`を検証します（`.passthrough()`を使用しており、`locale`などの追加キーはコーパスローダーへ渡されます）。

アクセス射影では、`defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`）および`defaultRoleGrants`（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`）を使用し、認識できない値に対しては`FRONTMATTER_INVALID_ACCESS`でフェイルクローズします。また、`access` / `data-access`属性を使用して個別の見出しやブロックを制限することもできます。見出しを制限すると、HTML、検索、またはMarkdownエクスポートの前にそのセクション全体およびネストされたサブセクションが除外されます。

## 1つのソース、複数のリーダー {#one-source-multiple-readers}

Lumenは、`:::<kind>{title="..."}`構文を使用して6種類の組み込みアドモニション（`ADMONITION_KINDS`: `note`、`tip`、`warning`、`danger`、`info`、`caution`）をサポートしています。

:::note{title="コントラクトを明示しておく"}
状態の所有権、前提条件、失敗時の動作、およびクリーンアップをサンプルの近くに記述してください。検索機能やエージェント向けエクスポートも、同じ公開ドキュメントツリーを参照します。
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

図の下にある **Diagram source** を開くと、Mermaidの入力ソースを確認できます。これはブラウザーがレンダリングする入力と同一のものです。

Mermaid図はELKレイアウトを含め、実際のブラウザーエンジンを使用して描画されます。静的HTMLには読み取り可能な図のソースが保持されます。クライアントは`MermaidDiagram`を登録し、アイランドが表示領域に入ったときにエンジンを読み込みます。無効な図の場合はエラーが表示され、ソースはそのまま保持されます。共通ヘルパーは`@omnitron-dev/lumen-ast/diagrams`から利用できます。SVGのレンダリングにはブラウザーのDOMが必要であり、PDFおよびMarkdownエクスポートでは現在、図のソースがそのまま保持されます。句読点や記号を含むラベルは、例えば`A["Infrastructure (Docker / bare-metal)"]`のように引用符で囲んでください。MermaidのエスケープコードではHTMLの`&`プレフィックスを付けずに`#quot;`または`#40;`を使用します。狭い画面では、図を横にスクロールするかソースを展開して確認してください。

## ファイルツリー {#file-trees}

ディレクトリ構成の表示には、組み込みのファイルツリーブロックを使用してください。ファイル名はインラインコードで、説明は通常のMarkdownで記述します。Lumen 0.4.8以降では、子要素を持つフォルダーはキーボード操作可能なネイティブの開閉コントロールを使用し、初期状態で展開されます。

:::filetree{title="my-service/"}
- `src/` — アプリケーションソース
  - `main.ts` — エントリーポイント
  - `modules/`
    - `users.module.ts` — 機能モジュール
- `package.json` — 依存関係とコマンド
:::

このツリーを再現するには、以下のMarkdownをコピーしてください。

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

このブロックは静的HTMLとしてレンダリングされます。ネストされたリスト、ファイル名、および注釈は、検索、Markdown、PDFの各エクスポートでも読み取り可能な状態を保ちます。ファイルは見かけだけのリンクにはなりません。これはLumenのビルドディレクティブです。Prism ResearchEditorでは不透明な（opaque）ソースとして保持され、スタンドアロンのResearchDocumentリーダーではファイルツリーとしてレンダリングされず、不明なディレクティブとして報告されます。

## 選択的なReactアイランド {#selective-react-islands}

PDXウィジェットはリテラルのpropsを宣言します。サイトのクライアントエントリーが対応するReactコンポーネントを`LumenShell`に登録すると、共有ポータルランタイムが宣言されたトリガーに応じてコンポーネントを有効化します。

```jsx
<ApiExplorer hydrate="load" />
```

このサイトの[APIエクスプローラー](../reference/api-index.mdx)は、生成された公開エクスポートインベントリをバックエンドとする動作中のアイランドです。ドキュメントの残りの部分はサーバーレンダリングされており、JavaScriptなしでも閲覧できます。

サポートされているアクティベーショントリガーは、`load`、`idle`、`visible`、`interaction`、およびカスタムDOMイベントトリガー（`on<event>`、例: `onopen-inspector`、`setupEventTrigger`で実装）です。propsは`@omnitron-dev/lumen-ast/islands`を通じてSSRとブラウザー間で共有される厳格なJSON境界を通過します（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`、ネストは最大`64`階層）。サポートされていない値、循環参照、サイズ上限を超えるpropsは暗黙的に別の値へ変換されることなく、明示的に失敗します。ドキュメント内の任意の式はアプリケーションコードではありません。アプリケーションコンポーネントは、信頼されたクライアントエントリー内でインポートおよび登録してください。

## コンポーネントソース {#component-source}

`@omnitron-dev/lumen-ui/blocks`の`ComponentExample`を使用すると、信頼されたReactプレビューを、それを実装する実際のモジュールのすぐ横に並べて表示できます。

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="バージョン要件"}
`ComponentExample`、ネイティブのSource開閉表示、およびResetコントロールはLumen 0.4.8以降で利用できます。プレビューのエラー分離、プログレッシブなシンタックスハイライト、および`@omnitron-dev/lumen-ast/highlight`エントリーはLumen 0.4.9以降が必要です。
:::

Sourceはネイティブの開閉要素を使用しており、ハイドレーション前でも閲覧可能です。Resetはソースを開いたままプレビューを再マウントします。クライアント側のレンダリングエラーはプレビュー内に留まるため、SourceやResetを引き続き操作できます。コピー機能は元のテキスト、コメント、および改行をそのまま保持します。[Prismカタログ](../frontend/prism/components.md)でもこの同じフレームを使用しています。

`CodeBlock`は、ソースが表示領域に入るとライトモードおよびダークモードのシンタックスカラーを追加します。これにはブラウザーセーフな`@omnitron-dev/lumen-ast/highlight`エントリーが使用され、`highlightCode(code, language?, { signal? })`およびリテラルトークン型がエクスポートされ、要求された言語の文法をオンデマンドで読み込みます。`AbortSignal`を渡すことで、呼び出し元間で文法のダウンロードを共有しつつ、ナビゲーションやpropsの変更によってブロックが置き換わった場合にトークン化をスキップできます（`CodeBlock`はエフェクトスコープのシグナルを自動的に渡します）。TypeScriptコンパイラやTwoslashはクライアントバンドルには含まれません。未知の言語はプレーンテキストのままで表示され、文法のダウンロードに失敗した場合は完全なソースの横にステータスが表示されます。

0.4.12以降、シンタックスカラーはマシンの負荷に依存しなくなりました。トークン化には決定的な入力バジェットが使用されます。最大2,500行（それより大きいブロックでは先頭400行）、1行あたり2,048文字、合計131,072文字まで処理します。バジェットを超える最初の行の手前で停止し、その行と後続のすべてのソースは、正確なUTF-16コード単位と`\n`/`\r\n`/`\r`の改行コードを保持した単一のプレーンテキストノードとして残します。コピー時は常に元の完全なソースと改行コードが保持されます。`LumenShell`のコピーコントロールコントローラー（`DocumentCode`）はホストの所有権を`WeakMap`でインクリメンタルに追跡し（無関係なDOM削除によってコードブロックが再スキャンされることはありません）、`contenteditable="true"`領域内のコピーコントロールを非表示にして編集モード終了時に復元し、`<pre>`が置換されたり`.lumen-doc`内に移動されたりした際にもコピー対象を適切に更新します。

コードブロックではマジックラインコメント（`@omnitron-dev/lumen-ast`の`parseCodeDirectives`）もサポートされています。`//`、`#`、または`/* */`コメント内で、`[!code highlight]`、`[!code ++]`（diff追加）、`[!code --]`（diff削除）、および`[!code focus]`を使用できます。

## 推論された型の検査 {#inspect-inferred-types}

`typescript twoslash`コードフェンスは、実際のTypeScript言語サービスに解析を要求します。キャレット（`^`）は直前の行のシンボルを指します。

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上記の注釈は、このサイトのビルド時に生成されたものです。手書きの型ラベルではありません。解析はスタンドアロンの仮想ファイル内でコンパイラにパッケージ化された標準ライブラリを使用しており、コードを実行したり、このWebサイトのワークスペース依存関係をインポートしたりすることはありません。

## 数式ドキュメント {#mathematical-documents}

$E = mc^2$のようなインライン数式およびディスプレイ数式にはKaTeXを使用します。

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

このサイトのクライアントエントリーは`@omnitron-dev/prism/components/research/styles.css`をインポートしているため、Viteは共有の数式スタイルシートとそのフォントを他のローカルアセットと一緒に公開します。フォントCDNは不要です。

### 形式数学環境とスマート相互参照 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast`は10種類の形式数学環境タイプ（`FORMAL_MATH_ENV_TYPES`: `axiom`、`definition`、`theorem`、`lemma`、`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`）をサポートしており、`id`、`title`、`status`（`MATH_STATUS_VALUES`: `verified`、`draft`、`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、`of`/`for`、`access`の各属性を持ちます。`MathNumberingEngine`、`resolveProofLink`、`generateMathAnchor`、および`QED_SYMBOL`により、ドキュメントを横断した自動採番と証明リンクが実現されます。

インラインの**スマート相互参照**（`@<domain>:<target>`、例: `@thm:spectral-decomp`や`@api:CorpusGraph#resolveAnchor`）は、`parseSmartRef`および`splitTextWithSmartRefs`（`SMART_REF_PATTERN`）によって解析され、コーパスグラフに対して解決されます。

論文（paper）を作成する場合は、`pdf.paperSections`に必要なドキュメントIDまたはソースパスを設定し、以下を実行します。

```bash
lumen pdf --outDir papers
```

このコマンドは、オフラインのTypstコンパイラ（`@omnitron-dev/lumen-ast/typst`の`compileTypst(ast, options)`）を使用して、選択された公開ドキュメントごとに1つのPDFを出力します。`PdfOptions` / `TypstOptions`では、`paperSize`（デフォルト`'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、カスタムの`fontData`（最大`16`ファイル / `32 MiB`）、`timeoutMs`（デフォルト`30_000`、最大`120_000`）、および`signal`を設定できます。バンドルされているオフラインフォントは`NewCM10-*`、`NewCMMath-Regular.otf`、および`DejaVuSansMono.ttf`です。ハードリミットとして、Typstソースは`2 MiB`、出力PDFは`64 MiB`、個別の数式は`32 KiB`、同時実行数は`4`ワーカーに制限されています。出力ディレクトリは必須であり、公開ドキュメントの選択が空の場合や不明な`pdf.paperSections`エントリがある場合は、コンパイル前に失敗します。そのディレクトリ内のPDFファイル名はドキュメントIDによって決まり、絶対パスやパストラバーサルは拒否されます。サポートされていない数式コマンドは明示的に失敗します。HTMLの`katexMacros`はPDFマクロを定義しません。また、図表ブロックはPDF出力ではソースのまま保持されます。

公開ドキュメントID、ルート、および数学オブジェクトIDのTypeScriptユニオン型をエクスポートするには、`lumen types --outDir generated`を使用します。意図的に空にしたコーパスでは`never`ユニオンが生成されます。どちらのエクスポートコマンドもパースエラーを拒否し、Lumenの検証済みパブリッシャーを通じて前回の生成結果を完全に置き換えます。コンパイルに失敗した場合は、前回の出力が保持されます。各エクスポートには、静的サイトの出力およびその祖先・子孫ディレクトリとは別の専用ディレクトリを使用してください。

設定されたソースディレクトリ（デフォルトでは`docs`）は存在している必要があります。`pagesDir`にのみコンテンツがあるサイトを含め、中身が空であっても構いません。明示的に設定されたページディレクトリも存在している必要があります。ディレクトリが存在しない場合は、空のコーパスではなくエラーになります。

## 分離されたサンプルを実行する {#run-an-isolated-example}

このJavaScriptスニペットは、ケーパビリティを持たない（capability-free）QuickJSランタイムを備えた専用のブラウザーワーカー内で実行されます。ネットワーク、DOM、ファイルシステム、ホスト認証情報へのアクセス権はありません。スニペットを編集してもこのローカルのサンプルのみが変更され、Omnitronサービスを呼び出すことはありません。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上記のエディターは、このPDXウィジェットのリテラルな`code`値で初期化されます。

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

初期式を実行すると`[2, 4, 6]`が生成されます。乗数を変更してもう一度実行してみてください。ページをリロードすると式がリセットされます。タイムアウトや無効な式の結果は結果エリアに表示され、次の実行は新しい実行環境で開始されます。

独自のインタラクティブプレイグラウンドを埋め込むアプリケーションでは、`@omnitron-dev/lumen-ui`の`NetronPlayground`および`executeSandboxedCode`（`mode: 'local' | 'server'`、`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）を使用できます。

## 幅の広いコンテンツの閲覧 {#reading-wide-content}

コード、テーブル、ダイアグラム、および API シンボル一覧はそれぞれ独自のネイティブスクロールを維持します。
内部スクロールバーは細く保たれ、レイアウトを変更することなくホバー時やキーボードフォーカス時に表示されます。タッチ操作やハイコントラストモードでは、ネイティブの視認性が維持されます。
コードブロック、テーブル、またはダイアグラムに移動するには Tab キーを使用し、スクロールするには矢印キーを使用します。ファイルツリーには既存の開閉コントロールが使用されます。静的 HTML はクライアント側の JavaScript がなくてもそのまま利用できます。

Markdown テーブルでは、ダッシュの行が列ヘッダーを示します。数値列を右揃えにするには末尾にコロンを付け、中央揃えにするには両端にコロンを付けます。このマニュアルには、それらの指定を HTML および PDF の両方で保持する Lumen レンダラーの修正が含まれています。Markdown ミラーでも元の配置が維持されます。実際のテーブルは[パッケージ一覧](../reference/packages.md)で確認できます。

## 結果の検証 {#verify-the-result}

執筆中に `lumen check` を実行し、その後ビルドして実際の出力を確認してください。パーサーがウィジェットを受け入れたとしても、登録済みのコンポーネントが読み込まれた証拠にはなりません。本番プレビューで実際に動作を確認してください。キーボードフォーカス、狭いビューポート、および両方のカラーテーマをチェックしてください。

## プログラマティック AST および UI エントリーポイント {#programmatic-ast-and-ui}

カスタムビルドツール、エディター、およびインタラクティブアイランドは、CLI をシェル経由で呼び出すことなく、基盤となる AST コンパイラーや UI プリミティブを直接利用できます。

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

`projectTextRange(input, leaf, rendered, space, range)` は、0 始まりの半開 UTF-16 範囲（`LumenTextRange`）を双方向（`'text'` → `'source'` または `'source'` → `'text'`）にマッピングします。CRLF/CR → LF の改行正規化のみを許容し、位置情報が欠落している場合、テキストが変換されている場合、範囲境界が無効な場合、または境界が CRLF やサロゲートペアを分割している場合には `{ kind: 'unavailable', reason }` を返します。

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`、および AST 型ガード（`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`） |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## 関連項目 {#see-also}

- [アーキテクチャと検証境界](./architecture.md)
- [動作ショーケース](./showcase.md)
- [ユースケース](./use-cases.md)
- [このサイトのビルド](./this-site.md)
