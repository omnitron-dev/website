---
id: "ja/lumen/authoring"
slug: "/ja/docs/lumen/authoring"
title: "Lumen でのドキュメント作成"
description: "リンク、タブ、実行可能なサンプル、数式、ダイアグラムを含む Lumen ページを作成します。"
locale: "ja"
canonicalId: "lumen/authoring"
canonicalSha256: "a65c2904cca05484"
---

# Lumen でのドキュメント作成 {#authoring-with-lumen}

ドキュメントは静的 HTML としても有用な状態を保ちます。読者が結果を検査するのにインタラクションが役立つ箇所にのみアイランドを追加してください。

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

先頭のスラッシュを指定すると、`slug` はサイト全体の絶対ルートになります。相対 `slug` はドキュメントのディレクトリから解決されます。`index.md` は親のルートを使用します。`id` はコーパスやサイドバー内でドキュメントを識別する名前であり、公開ルートとは独立しています。

他のページや外部の読者がリンクに依存する場合は、明示的な見出し ID を使用してください。重複する自動見出しには一意の数値サフィックスが付与されます。明示的な ID が重複するとエラーになります。

### フロントマタースキーマとアクセス射影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（`@omnitron-dev/lumen-ast`、上限は `MAX_DOCUMENT_BYTES` = `10 MiB`、`MAX_FRONTMATTER_BYTES` = `64 KiB`）は、`id`、`title`、`titleTemplate`（サイトの `titleTemplate` からページを除外する場合は `false`）、`description`、`status`、`version`、`tags`、`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、`hide_table_of_contents`、`slug`、`custom_edit_url` を検証します（`.passthrough()` により、`locale` などの追加キーもコーパスローダーへ渡されます）。`toHtmlSsr` および `toHtmlTree` は、フロントマターで空白でない `status` が宣言されている場合に**のみ** `<article class="lumen-doc">` に `data-status` / `properties.dataStatus` を出力します（それ以外の場合は属性を省略します。下書きのスタイルを設定するには `status: draft` を宣言し、`article[data-status="draft"]` を対象にしてください）。ページでフロントマターの `title` が省略されている場合、Lumen はアクセス射影後の最初の**表示可能な**見出しから公開タイトルを導出します（制限された見出しが漏洩しないよう、見出しがない場合はドキュメント ID にフォールバックします）。

アクセス射影は `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`）と `defaultRoleGrants`（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`）を使用し、認識されない値に対しては `FRONTMATTER_INVALID_ACCESS` でフェイルクローズします。また、`access` / `data-access` 属性を使って個別の見出しやブロックを制限することもできます。見出しを制限すると、HTML、検索、または Markdown エクスポートの前に、そのセクション全体とネストされたサブセクションが取り除かれます。

## 1 つのソースで複数の読者に対応 {#one-source-multiple-readers}

Lumen は `:::<kind>{title="..."}` 構文を使って、6 種類の組み込みアドモニション種別（`ADMONITION_KINDS`: `note`、`tip`、`warning`、`danger`、`info`、`caution`）をサポートしています。

:::note{title="コントラクトを可視化する"}
状態の所有権、前提条件、失敗時の動作、クリーンアップをサンプルのすぐそばに記述してください。検索およびエージェント向けエクスポートでも、同じ公開ドキュメントツリーが参照されます。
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

図の下にある **Diagram source** を開くと、Mermaid の入力ソースを確認できます。これはブラウザーがレンダリングする入力と同一です。

Mermaid ダイアグラムは、ELK レイアウトを含め、実際のブラウザーエンジンを使用します。静的 HTML には読み取り可能なダイアグラムソースが保持されます。クライアントは `MermaidDiagram` を登録し、アイランドが表示されたときにエンジンを読み込みます。無効なダイアグラムの場合はエラーを表示し、ソースを保持します。共有ヘルパーは `@omnitron-dev/lumen-ast/diagrams` から利用できます。SVG レンダリングにはブラウザー DOM が必要であり、PDF および Markdown エクスポートでは現在ダイアグラムソースがそのまま保持されます。句読点や記号を含むラベルは `A["Infrastructure (Docker / bare-metal)"]` のように引用符で囲んでください。Mermaid のエスケープコードには HTML の `&` プレフィックスを付けず、`#quot;` または `#40;` を使用します。狭い画面では、ダイアグラムを横スクロールするかソースを展開してください。

## ファイルツリー {#file-trees}

ディレクトリ構成には組み込みのファイルツリーブロックを使用してください。ファイル名はインラインコードで、説明は通常の Markdown で記述します。Lumen 0.4.8 以降では、子要素を持つフォルダーはキーボード操作可能なネイティブの展開コントロールを使用し、初期状態で展開されます。

:::filetree{title="my-service/"}
- `src/` — アプリケーションソース
  - `main.ts` — エントリーポイント
  - `modules/`
    - `users.module.ts` — フィーチャーモジュール
- `package.json` — 依存関係とコマンド
:::

次の Markdown をコピーすると、このツリーを再現できます。

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

このブロックは静的 HTML としてレンダリングされます。ネストされたリスト、ファイル名、注釈は検索、Markdown、PDF エクスポートでも読み取り可能なまま保持され、ファイルが疑似リンクになることはありません。これは Lumen のビルドディレクティブです。Prism の `ResearchEditor` は不透明なソースとして保持しますが、スタンドアロンの `ResearchDocument` リーダーはファイルツリーをレンダリングせず、不明なディレクティブとして報告します。

## 選択的 React アイランド {#selective-react-islands}

PDX ウィジェットはリテラルの props を宣言します。サイトのクライアントエントリーが対応する React コンポーネントを `LumenShell` に登録し、共有ポータルランタイムが宣言されたトリガーでそれを有効化します。

```jsx
<ApiExplorer hydrate="load" />
```

このサイトの [API エクスプローラー](../reference/api-index.mdx) は、生成された公開エクスポート一覧を裏付けとして動作するアイランドです。ドキュメントの残りの部分はサーバーレンダリングされたままであり、JavaScript なしでも読むことができます。

サポートされている有効化トリガーは、`load`、`idle`、`visible`、`interaction`、およびカスタム DOM イベントトリガー（`setupEventTrigger` によって処理される `onopen-inspector` のような `on<event>`）です。props は `@omnitron-dev/lumen-ast/islands` を通じて SSR とブラウザー間で共有される厳格な JSON 境界を越えます（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`、ネストは最大 `64` 階層）。サポートされていない値、循環参照、サイズ超過の props は明示的に失敗し、別の値へ暗黙に変換されることはありません。任意のドキュメント式をアプリケーションコードとして実行することはできません。アプリケーションコンポーネントは信頼されたクライアントエントリーでインポートして登録してください。

## コンポーネントソース {#component-source}

`@omnitron-dev/lumen-ui/blocks` の `ComponentExample` を使用すると、信頼された React プレビューを実装モジュールそのものの横に並べて表示できます。

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="バージョン要件"}
`ComponentExample`、ネイティブの Source 展開表示、および Reset コントロールは Lumen 0.4.8 から利用可能です。プレビューエラーの分離、段階的なシンタックスハイライト、および `@omnitron-dev/lumen-ast/highlight` エントリーには Lumen 0.4.9 以降が必要です。
:::

Source はネイティブの展開コントロールを使用しており、ハイドレーション前でも読み取り可能です。Reset はソースを開いたままプレビューを再マウントします。クライアントのレンダリングエラーはプレビュー内に留まるため、Source と Reset は引き続き利用できます。コピーコントロールは元のテキスト、コメント、改行を保持します。[Prism カタログ](../frontend/prism/components.md)でもこの同じフレームが使用されています。

`CodeBlock` は、ソースが表示されたときにライトモードおよびダークモード用のシンタックスカラーを追加します。これはブラウザーセーフな `@omnitron-dev/lumen-ast/highlight` エントリーを使用しており、`highlightCode(code, language?, { signal? })` とリテラルトークン型をエクスポートし、要求された言語文法をオンデマンドで読み込みます。`AbortSignal` を渡すと、呼び出し元間で文法データのダウンロードを共有しつつ、ナビゲーションや props の変更によってブロックが置き換えられた場合のトークン化をスキップします（`CodeBlock` はエフェクトスコープのシグナルを自動的に渡します）。TypeScript コンパイラーと Twoslash はクライアントバンドルの外に維持されます。不明な言語はプレーンテキストのままになり、文法のダウンロードに失敗した場合は完全なソースの横にステータスが表示されます。

0.4.12 以降、シンタックスカラーはマシンの負荷に依存しなくなりました。トークン化は決定論的な入力バジェットを使用します。最大 2,500 行（それより大きいブロックでは先頭 400 行）、1 行あたり 2,048 文字、合計 131,072 文字まで処理し、バジェットを超える最初の行の手前で停止して、その行および以降のすべてのソースを正確な UTF-16 コード単位と `\n` / `\r\n` / `\r` 改行コードを保持した単一のプレーンテキストノードとして維持します。コピー時は常に元の完全なソースと改行コードが保持されます。`LumenShell` のコピーコントロールコントローラー（`DocumentCode`）は `WeakMap` 内でホストの所有権を増分追跡し（無関係な DOM 削除時にコードブロックを再スキャンしません）、`contenteditable="true"` 領域内ではコピーコントロールを非表示にして編集モード終了時に復元し、`<pre>` が置換されたり `.lumen-doc` 内に移動されたりした場合もコピー対象をクリーンに更新します。

コードブロックはマジック行コメント（`@omnitron-dev/lumen-ast` の `parseCodeDirectives`）もサポートしています。`//`、`#`、または `/* */` コメント内で `[!code highlight]`、`[!code ++]`（差分追加）、`[!code --]`（差分削除）、`[!code focus]` を指定できます。

## 推論された型の検査 {#inspect-inferred-types}

`typescript twoslash` フェンスは、実際の TypeScript 言語サービスに解析を要求します。キャレットは直前の行のシンボルを指します。

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上記の注釈は、このサイトのビルド時に生成されたものです。手書きの型ラベルではありません。解析にはコンパイラーにパッケージされた標準ライブラリが独立した仮想ファイル内で使用され、コードの実行やこの Web サイトのワークスペース依存関係のインポートは行われません。

## 数式を含むドキュメント {#mathematical-documents}

$E = mc^2$ のようなインライン数式やディスプレイ数式には KaTeX を使用します。

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

このサイトのクライアントエントリーは `@omnitron-dev/prism/components/research/styles.css` をインポートしているため、Vite は共有の数式スタイルシートとそのフォントを他のローカルアセットと一緒に公開します。フォント CDN は不要です。

### 形式的な数学環境とスマート相互参照 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` は 10 種類の形式的な数学環境タイプ（`FORMAL_MATH_ENV_TYPES`: `axiom`、`definition`、`theorem`、`lemma`、`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`）をサポートしており、属性として `id`、`title`、`status`（`MATH_STATUS_VALUES`: `verified`、`draft`、`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、`of`/`for`、`access` を指定できます。`MathNumberingEngine`、`resolveProofLink`、`generateMathAnchor`、`QED_SYMBOL` が、ドキュメントを横断した自動採番と証明リンクを制御します。

インラインの**スマート相互参照**（`@thm:spectral-decomp` や `@api:CorpusGraph#resolveAnchor` などの `@<domain>:<target>`）は `parseSmartRef` および `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）によって解析され、コーパスグラフに対して解決されます。

論文を作成する場合は、`pdf.paperSections` に必要なドキュメント ID またはソースパスを設定し、次を実行します。

```bash
lumen pdf --outDir papers
```

このコマンドは、オフラインの Typst コンパイラー（`@omnitron-dev/lumen-ast/typst` の `compileTypst(ast, options)`）を使用して、選択された公開ドキュメントごとに 1 つの PDF を出力します。`PdfOptions` / `TypstOptions` では、`paperSize`（デフォルトは `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、カスタムの `fontData`（最大 `16` ファイル / `32 MiB`）、`timeoutMs`（デフォルト `30_000`、最大 `120_000`）、`signal` を設定できます。同梱のオフラインフォントは `NewCM10-*`、`NewCMMath-Regular.otf`、`DejaVuSansMono.ttf` です。ハードリミットにより、Typst ソースは `2 MiB`、出力 PDF は `64 MiB`、個々の数式は `32 KiB`、並列度は `4` ワーカーに制限されます。出力ディレクトリは必須であり、公開対象が空の場合や未知の `pdf.paperSections` エントリーがある場合はコンパイル前に失敗します。そのディレクトリ内の PDF ファイル名はドキュメント ID によって決定され、絶対パスおよびパストラバーサルは拒否されます。サポートされていない数式コマンドは明示的に失敗します。HTML の `katexMacros` は PDF のマクロを定義せず、ダイアグラムブロックは PDF 出力ではソースのまま保持されます。

公開ドキュメント ID、ルート、および数学オブジェクト ID の TypeScript ユニオン型をエクスポートするには、`lumen types --outDir generated` を使用します。意図的に空にしたコーパスでは `never` ユニオンが生成されます。どちらのエクスポートコマンドも解析エラーを拒否し、Lumen の検証済みパブリッシャーを通じて前回の生成結果を完全に置き換えます。コンパイルに失敗した場合は前回の出力が保持されます。各エクスポートには、静的サイトの出力およびその上位または下位ディレクトリとは別の専用ディレクトリを使用してください。

設定されたソースディレクトリ（デフォルトは `docs`）は存在している必要があります。`pagesDir` のみにコンテンツがあるサイトを含め、中身が空であっても構いません。明示的に設定されたページディレクトリも存在している必要があります。ディレクトリが存在しない場合は、空のコーパスではなくエラーになります。

## 分離されたサンプルを実行する {#run-an-isolated-example}

この JavaScript スニペットは、ケーパビリティを持たない QuickJS ランタイムを備えた専用のブラウザーワーカー内で実行されます。ネットワーク、DOM、ファイルシステム、ホスト資格情報へのアクセスはありません。スニペットを編集しても、このローカルのサンプルのみが変更され、Omnitron サービスは呼び出されません。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上記のエディターは、この PDX ウィジェットのリテラル `code` 値で開始されます。

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

初期の式を実行すると `[2, 4, 6]` が生成されます。乗数を変更して再実行してください。ページを再読み込みすると式がリセットされます。タイムアウトや無効な式は結果エリアに表示され、次の実行では新しい実行環境が開始されます。

独自の対話型プレイグラウンドを埋め込むアプリケーションでは、`@omnitron-dev/lumen-ui` の `NetronPlayground` および `executeSandboxedCode`（`mode: 'local' | 'server'`、`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）を使用できます。

## 幅の広いコンテンツを読む {#reading-wide-content}

コード、テーブル、図、および API シンボル一覧は、それぞれ独自のネイティブスクロールを保持します。内部スクロールバーは細く保たれ、レイアウトを変更することなくホバー時またはキーボードフォーカス時に表示されます。タッチモードおよびハイコントラストモードでは、ネイティブの可視性が維持されます。Tab キーでコードブロック、テーブル、または図に移動し、矢印キーでスクロールできます。ファイルツリーでは既存の開閉コントロールを使用します。静的 HTML はクライアント側の JavaScript なしでも利用可能です。

Markdown テーブルでは、ダッシュの行が列ヘッダーを示します。数値列を右揃えにするには末尾にコロンを追加し、中央揃えにするには両端にコロンを追加します。このマニュアルには、それらの配置設定を HTML および PDF でも保持する Lumen レンダラーの修正が含まれています。Markdown ミラーでも元の配置が維持されます。実際のテーブルは[パッケージ一覧](../reference/packages.md)で確認できます。

## 結果を検証する {#verify-the-result}

執筆中に `lumen check` を実行し、その後ビルドして実際の出力を確認してください。パーサーがウィジェットを受け入れたからといって、登録されたコンポーネントが読み込まれたことの証明にはなりません。本番プレビューで動作を確認し、キーボードフォーカス、狭いビューポート、および両方のカラーテーマをチェックしてください。

## プログラムからの AST および UI エントリーポイント {#programmatic-ast-and-ui}

カスタムビルドツール、エディター、対話型アイランドは、CLI を外部プロセスとして呼び出すことなく、基盤となる AST コンパイラーおよび UI プリミティブを直接利用できます。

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

`projectTextRange(input, leaf, rendered, space, range)` は、0 始まりの半開 UTF-16 範囲（`LumenTextRange`）を双方向（`'text'` → `'source'` または `'source'` → `'text'`）にマッピングします。CRLF/CR → LF の改行正規化のみを許容し、位置情報が欠落している場合、テキストが変換されている場合、範囲境界が無効な場合、または境界が CRLF やサロゲートペアを分割している場合は `{ kind: 'unavailable', reason }` を返します。

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `htmlHeadTitles`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`、および AST 型ガード（`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`） |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`（スクロール全体でキーボード選択と `aria-activedescendant` を表示行の範囲内に維持）, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## 関連項目 {#see-also}

- [アーキテクチャと検証境界](./architecture.md)
- [動作ショーケース](./showcase.md)
- [ユースケース](./use-cases.md)
- [このサイトのビルド](./this-site.md)
