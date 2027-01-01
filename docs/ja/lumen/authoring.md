---
id: "ja/lumen/authoring"
slug: "/ja/docs/lumen/authoring"
title: "Lumen によるドキュメント作成"
description: "リンク、タブ、実行可能なサンプル、数式、ダイアグラムを備えた Lumen ページを作成します。"
locale: "ja"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# Lumen によるドキュメント作成 {#authoring-with-lumen}

ドキュメントは静的 HTML としてもそのまま活用できるようにし、読者が結果をインタラクティブに確認できる箇所にアイランドを追加します。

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

先頭にスラッシュを付けると `slug` はサイト上の絶対ルートになります。相対スラッグはドキュメントのディレクトリを基準に解決されます。`index.md` は親ルートを使用します。`id` はコーパスとサイドバーにおけるドキュメントの名前であり、公開ルートとは別個に扱われます。

他のページや外部の読者がリンクに依存する場合は、明示的な見出し ID を指定してください。重複する自動生成の見出しには一意の数値サフィックスが付与されます。明示的な ID の重複はエラーになります。

### Frontmatter スキーマとアクセス射影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（`@omnitron-dev/lumen-ast`、上限は
`MAX_DOCUMENT_BYTES` = `10 MiB` および `MAX_FRONTMATTER_BYTES` = `64 KiB`）は、
`id`、`title`、`description`、`status`、`version`、`tags`、
`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`
（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、
`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、
`hide_table_of_contents`、`slug`、および `custom_edit_url` を検証します（`.passthrough()`
により、`locale` などの追加キーはコーパスローダーへそのまま渡されます）。

アクセス射影では `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`）と `defaultRoleGrants`
（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`）を使用し、
未認識の値に対しては `FRONTMATTER_INVALID_ACCESS` でフェイルクローズします。また、
`access` / `data-access` 属性を使用して個別の見出しやブロックを制限することもできます。
見出しを制限すると、HTML、検索、または Markdown エクスポートの前に、そのセクション全体とネストされたサブセクションが取り除かれます。

## 単一のソース、複数のリーダー {#one-source-multiple-readers}

Lumen は、`:::<kind>{title="..."}` 構文を使用して 6 種類の組み込みアドモニション
（`ADMONITION_KINDS`: `note`、`tip`、`warning`、`danger`、`info`、`caution`）をサポートしています。

:::note{title="コントラクトを明示的に保つ"}
サンプルのすぐ近くに、所有権、前提条件、失敗時の挙動、およびクリーンアップ手順を明記してください。検索機能やエージェント向けエクスポートも同じ公開ドキュメントツリーを参照します。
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

図の下にある **Diagram source** を開くと、Mermaid の入力ソースを確認できます。これはブラウザがレンダリングする入力と同じものです。

Mermaid ダイアグラムは、ELK レイアウトを含め実際のブラウザエンジンを使用して描画されます。静的
HTML には読み取り可能なダイアグラムソースが保持されます。クライアントは `MermaidDiagram` を登録し、
アイランドが表示範囲に入った時点でエンジンを読み込みます。無効なダイアグラムの場合はエラーが表示され、
ソースはそのまま保持されます。共有ヘルパーは
`@omnitron-dev/lumen-ast/diagrams` から利用できます。SVG レンダリングにはブラウザ DOM が必要であり、
PDF および Markdown エクスポートでは現在ダイアグラムソースがそのまま保持されます。記号や括弧を含むラベルは `A["Infrastructure (Docker / bare-metal)"]` のように引用符で囲んでください。Mermaid のエスケープコードでは HTML の `&` プレフィックスを付けずに `#quot;` や `#40;` を使用します。狭い画面では、図を水平方向にスクロールするかソースを展開して確認してください。

## ファイルツリー {#file-trees}

ディレクトリ構成を示す場合は組み込みのファイルツリーブロックを使用してください。ファイル名はインラインコードで、
説明は通常の Markdown で記述します。Lumen 0.4.8 以降、子要素を持つフォルダには
キーボード操作に対応したネイティブの開閉コントロールが使われ、初期状態では展開された状態で表示されます。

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

このブロックは静的 HTML としてレンダリングされます。ネストされたリスト、ファイル名、注釈は
検索、Markdown、PDF の各エクスポートでも読み取り可能なまま保持され、ファイルが疑似リンクになることはありません。
これは Lumen のビルドディレクティブです。Prism の ResearchEditor はこれを不透明なソースとして保持し、
スタンドアロンの ResearchDocument リーダーはファイルツリーをレンダリングせず不明なディレクティブとして報告します。

## 選択的 React アイランド {#selective-react-islands}

PDX ウィジェットはリテラルな props を宣言します。サイトのクライアントエントリーが対応する React コンポーネントを `LumenShell` に登録し、共有ポータルランタイムが宣言されたトリガーでそれを有効化します。

```jsx
<ApiExplorer hydrate="load" />
```

このサイトの [API エクスプローラー](../reference/api-index.mdx) は、自動生成された公開エクスポート一覧をデータソースとする動作中のアイランドです。ドキュメントの残りの部分はサーバーレンダリングされたままであり、JavaScript なしでも読むことができます。

サポートされている有効化トリガーは `load`、`idle`、`visible`、`interaction`、および
カスタム DOM イベントトリガー（例: `onopen-inspector` のような `on<event>` 形式で、
`setupEventTrigger` によって処理されます）です。
Props は `@omnitron-dev/lumen-ast/islands` を通じて SSR とブラウザが共有する厳格な JSON 境界を通過します
（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`、ネストは最大 `64` 階層）。
未サポートの値、循環参照、サイズ上限を超える props は暗黙的に別の値へ変換されることなく、
明示的にエラーとなります。ドキュメント内の任意の式はアプリケーションコードではありません。
アプリケーションコンポーネントは信頼されたクライアントエントリー内でインポートして登録してください。

## コンポーネントソース {#component-source}

`@omnitron-dev/lumen-ui/blocks` の `ComponentExample` を使用すると、信頼された React プレビューを、それを実装している実際のモジュールと並べて表示できます。

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="バージョン要件"}
`ComponentExample`、ネイティブの Source 開閉コントロール、および Reset コントロールは Lumen 0.4.8 以降で利用できます。プレビューのエラー分離、段階的なシンタックスハイライト、および `@omnitron-dev/lumen-ast/highlight` エントリーには Lumen 0.4.9 以降が必要です。
:::

Source はネイティブの開閉コントロールを使用しており、ハイドレーション前でも読むことができます。Reset はソースを開いたままプレビューを再マウントします。クライアント側のレンダリングエラーはプレビュー内に留まるため、Source と Reset は引き続き利用可能です。コピー機能は元のテキスト、コメント、改行をそのまま保持します。[Prism カタログ](../frontend/prism/components.md) でも同じフレームが使われています。

`CodeBlock` は、ソースが表示範囲に入ったタイミングでライト／ダークテーマ対応のシンタックスカラーを適用します。内部ではブラウザ安全な `@omnitron-dev/lumen-ast/highlight` エントリーを使用しており、`highlightCode(code, language?, { signal? })` とリテラルトークン型をエクスポートし、要求された言語文法をオンデマンドで読み込みます。`AbortSignal` を渡すことで呼び出し元間で文法のダウンロードを共有しつつ、ナビゲーションや props の変更によってブロックが置き換わった場合にはトークン化をスキップできます（`CodeBlock` はエフェクトスコープのシグナルを自動的に渡します）。TypeScript コンパイラと Twoslash はクライアントバンドルに含まれません。未知の言語はプレーンテキストのまま表示され、文法のダウンロードに失敗した場合は完全なソースの横にステータスが表示されます。

0.4.12 以降、シンタックスカラーはマシンの負荷に依存しません。トークン化には決定論的な入力バジェットが用いられます。最大 2,500 行（それより大きいブロックでは先頭 400 行）、1 行あたり 2,048 文字、合計 131,072 文字までが対象です。バジェットを超過する最初の行の手前で処理を停止し、その行と以降のすべてのソースは正確な UTF-16 コード単位および `\n`/`\r\n`/`\r` 改行コードを保持した単一のプレーンテキストノードとして維持されます。コピー操作では常に元の完全なソースと改行コードが保持されます。`LumenShell` のコピー制御コントローラー（`DocumentCode`）はホストの所有権を `WeakMap` で段階的に追跡するため、無関係な DOM 削除によってコードブロックが再スキャンされることはありません。また、`contenteditable="true"` 領域内ではコピーコントロールを非表示にして編集モード終了時に復元し、`<pre>` が置換されたり `.lumen-doc` 内へ移動したりした際もコピー対象をクリーンに更新します。

コードブロックはマジック行コメント（`@omnitron-dev/lumen-ast` の
`parseCodeDirectives`）もサポートしており、`//`、`#`、または `/* */`
コメント内で `[!code highlight]`、`[!code ++]`（差分の追加）、
`[!code --]`（差分の削除）、`[!code focus]` を指定できます。

## 推論された型の確認 {#inspect-inferred-types}

`typescript twoslash` コードフェンスは、実際の TypeScript 言語サービスによる解析を要求します。キャレットは直前の行にあるシンボルを指します。

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上記の注釈はこのサイトのビルド時に自動生成されたものであり、手書きの型ラベルではありません。解析は独立した仮想ファイル内でコンパイラ付属の標準ライブラリを使用して行われるため、コードが実行されたり、このウェブサイトのワークスペース依存関係がインポートされたりすることはありません。

## 数式を含むドキュメント {#mathematical-documents}

$E = mc^2$ のようなインライン数式やディスプレイ数式には KaTeX を使用します。

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

このサイトのクライアントエントリーは `@omnitron-dev/prism/components/research/styles.css` をインポートしているため、Vite は共有の数式用スタイルシートとフォントを他のローカルアセットと一緒に公開します。フォント CDN は不要です。

### 形式的な数式環境とスマート相互参照 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` は 10 種類の形式的な数式環境タイプ
（`FORMAL_MATH_ENV_TYPES`: `axiom`、`definition`、`theorem`、`lemma`、
`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`）をサポートしており、
`id`、`title`、`status`（`MATH_STATUS_VALUES`: `verified`、`draft`、
`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、
`of`/`for`、`access` の各属性を指定できます。ドキュメントをまたいだ自動採番と証明リンクは、
`MathNumberingEngine`、`resolveProofLink`、`generateMathAnchor`、および
`QED_SYMBOL` によって処理されます。

インラインの **スマート相互参照**（`@thm:spectral-decomp` や
`@api:CorpusGraph#resolveAnchor` のような `@<domain>:<target>` 形式）は、
`parseSmartRef` と `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）によって解析され、
コーパスグラフに対して解決されます。

論文を生成するには、`pdf.paperSections` に対象とするドキュメント ID またはソースパスを設定し、次のコマンドを実行します。

```bash
lumen pdf --outDir papers
```

このコマンドは、オフラインの Typst コンパイラ（`@omnitron-dev/lumen-ast/typst` の `compileTypst(ast, options)`）を使用して、選択された公開ドキュメントごとに 1 つの PDF を出力します。`PdfOptions` / `TypstOptions` では、`paperSize`（デフォルト `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、カスタムの `fontData`（最大 `16` ファイル / `32 MiB`）、`timeoutMs`（デフォルト `30_000`、最大 `120_000`）、および `signal` を設定できます。同梱されているオフラインフォントは `NewCM10-*`、`NewCMMath-Regular.otf`、`DejaVuSansMono.ttf` です。ハードリミットとして、Typst ソースは `2 MiB`、出力 PDF は `64 MiB`、個々の数式は `32 KiB`、同時実行数は `4` ワーカーまでに制限されています。出力ディレクトリの指定は必須であり、公開対象が空の場合や不明な `pdf.paperSections` エントリがある場合はコンパイル前に失敗します。そのディレクトリ内の PDF ファイル名はドキュメント ID によって決まり、絶対パスやパストラバーサルは拒否されます。未サポートの数式コマンドは明示的にエラーとなります。HTML の `katexMacros` は PDF マクロを定義せず、ダイアグラムブロックは PDF 出力ではソースのまま保持されます。

公開ドキュメント ID、ルート、および数式オブジェクト ID の TypeScript ユニオン型をエクスポートするには `lumen types --outDir generated` を使用します。意図的に空にしたコーパスからは `never` ユニオンが生成されます。どちらのエクスポートコマンドも構文解析エラーがあれば処理を拒否し、Lumen の検証済みパブリッシャーを通じて前回の生成物全体を置き換えます。コンパイルに失敗した場合は前回の出力が保持されます。各エクスポートには、静的サイトの出力先およびその上位・下位ディレクトリとは別の専用ディレクトリを使用してください。

設定されたソースディレクトリ（デフォルトは `docs`）は存在している必要があります。`pagesDir` にのみコンテンツを持つサイトを含め、中身が空であっても構いません。明示的に設定されたページディレクトリも同様に存在している必要があります。ディレクトリが存在しない場合は空のコーパスではなくエラーになります。

## 分離されたサンプルを実行する {#run-an-isolated-example}

この JavaScript スニペットは、ケーパビリティを持たない QuickJS ランタイムを搭載した専用のブラウザワーカー内で実行されます。ネットワーク、DOM、ファイルシステム、ホスト資格情報へのアクセスはありません。スニペットを編集しても変更されるのはこのローカルサンプルのみであり、Omnitron サービスは呼び出されません。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上記のエディターは、この PDX ウィジェットのリテラルな `code` 値で初期化されます。

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

初期の式を実行すると `[2, 4, 6]` が出力されます。乗数を変更して再度実行してみてください。ページを再読み込みすると式がリセットされます。タイムアウトや無効な式は結果エリアに表示され、次の実行では新しい実行環境で開始されます。

独自のインタラクティブプレイグラウンドを埋め込むアプリケーションでは、`@omnitron-dev/lumen-ui` の `NetronPlayground` と
`executeSandboxedCode`（`mode: 'local' | 'server'`、
`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）を使用できます。

## 横幅の広いコンテンツの閲覧 {#reading-wide-content}

コード、テーブル、ダイアグラム、および API シンボル一覧は、それぞれ固有のネイティブスクロールを維持します。内部のスクロールバーは細いまま保たれ、ホバー時やキーボードフォーカス時にレイアウトを変更することなく表示されます。タッチモードおよびハイコントラストモードではネイティブの視認性が維持されます。コードブロック、テーブル、またはダイアグラムへ移動するには Tab キーを使用し、スクロールするには矢印キーを使用します。ファイルツリーには既存の開閉コントロールが使用されます。静的 HTML はクライアント側の JavaScript なしでも利用可能なままです。

Markdown テーブルでは、ダッシュの行が列ヘッダーを示します。数値列を右揃えにするには末尾にコロンを追加し、中央揃えにするには両端にコロンを追加します。このマニュアルには、HTML および PDF でそれらの指定を保持する Lumen レンダラーの修正が含まれています。Markdown ミラーでは元の配置設定が保持されます。該当のテーブルは[パッケージ一覧](../reference/packages.md)で確認できます。

## 結果の検証 {#verify-the-result}

執筆中に `lumen check` を実行し、その後ビルドして実際の出力を確認してください。パーサーがウィジェットを受け入れたとしても、登録されたコンポーネントが読み込まれた証拠にはなりません。本番プレビューで実際に動作させてください。キーボードフォーカス、狭いビューポート、および両方のカラーテーマを確認します。

## プログラムからの AST および UI エントリーポイント {#programmatic-ast-and-ui}

カスタムビルドツール、エディター、およびインタラクティブアイランドは、CLI を外部プロセスとして呼び出すことなく、基盤となる AST コンパイラーおよび UI プリミティブを直接利用できます。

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

`projectTextRange(input, leaf, rendered, space, range)` は、0 始まりの半開 UTF-16 範囲（`LumenTextRange`）を双方向（`'text'` → `'source'` または `'source'` → `'text'`）にマッピングします。CRLF/CR → LF の改行正規化のみを許容し、位置情報が欠落している場合、テキストが変換されている場合、境界が無効な場合、または境界が CRLF やサロゲートペアを分断している場合は `{ kind: 'unavailable', reason }` を返します。

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`、および AST 型ガード（`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`） |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`（スクロール時もキーボード選択と `aria-activedescendant` を表示中の行内に保持します）, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## 関連項目 {#see-also}

- [アーキテクチャと検証境界](./architecture.md)
- [動作ショーケース](./showcase.md)
- [ユースケース](./use-cases.md)
- [このサイトのビルド](./this-site.md)
