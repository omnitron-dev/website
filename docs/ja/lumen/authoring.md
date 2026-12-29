---
id: "ja/lumen/authoring"
slug: "/ja/docs/lumen/authoring"
title: "Lumen によるドキュメント作成"
description: "リンク、タブ、実行可能なサンプル、数式、ダイアグラムを備えた Lumen ページを作成します。"
locale: "ja"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Lumen によるドキュメント作成 {#authoring-with-lumen}

ドキュメントは静的 HTML としてそのまま読める有用性を保ちます。結果を対話的に確認することで読者の理解が深まる箇所にのみ、アイランドを追加してください。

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

先頭にスラッシュを付けると、`slug` はサイト全体の絶対ルートになります。相対的な slug はドキュメントのディレクトリから解決されます。`index.md` は親ルートを使用します。`id` はコーパスおよびサイドバー内でドキュメントを識別する名前であり、公開ルートとは別個に扱われます。

他のページや外部のリーダーからリンクが参照される場合は、明示的な見出し ID を使用してください。同じ文言の自動見出しが重複する場合は一意の数値サフィックスが付与されますが、明示的な ID の重複はエラーになります。

### Frontmatter スキーマとアクセスプロジェクション {#frontmatter-and-access}

`LumenFrontmatterSchema`（`@omnitron-dev/lumen-ast`、上限は
`MAX_DOCUMENT_BYTES` = `10 MiB`、`MAX_FRONTMATTER_BYTES` = `64 KiB`）は、
`id`、`title`、`description`、`status`、`version`、`tags`、
`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`
（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、
`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、
`hide_table_of_contents`、`slug`、`custom_edit_url`、および `locale` を検証します。

アクセスプロジェクションは `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`）と `defaultRoleGrants`
（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`）を使用し、
未知の値に対しては `FRONTMATTER_INVALID_ACCESS` を返してフェイルクローズで動作します。
また、`access` / `data-access` 属性を使って個別の見出しやブロックを制限することもできます。
見出しを制限すると、HTML、検索、または Markdown エクスポートの前にそのセクション全体およびネストされたサブセクションが取り除かれます。

## 単一ソース、複数のリーダー {#one-source-multiple-readers}

Lumen は `:::<kind>{title="..."}` 構文を使用して、6 種類の組み込みアドモニション（`ADMONITION_KINDS`: `note`、`tip`、`warning`、`danger`、`info`、`caution`）をサポートしています。

:::note{title="コントラクトを可視化する"}
状態の所有権、前提条件、失敗時の動作、およびクリーンアップ処理はサンプルのすぐそばに記述してください。検索やエージェント向けエクスポートでも、同じ公開ドキュメントツリーが参照されます。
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

図の下にある **Diagram source** を開くと、Mermaid 入力を確認できます。これはブラウザーが描画する入力と同一のものです。

Mermaid ダイアグラムは、ELK レイアウトを含む実際のブラウザーエンジンを使用します。静的 HTML には読み取り可能なダイアグラムソースが保持されます。クライアントは `MermaidDiagram` を登録し、アイランドが表示領域に入ったタイミングでエンジンを読み込みます。無効なダイアグラムの場合はエラーが表示され、ソースはそのまま保持されます。共通ヘルパーは `@omnitron-dev/lumen-ast/diagrams` から利用できます。SVG の描画にはブラウザーの DOM が必要であり、PDF および Markdown エクスポートでは現在ダイアグラムソースが保持されます。句読点や記号を含むラベルは、`A["Infrastructure (Docker / bare-metal)"]` のように引用符で囲んでください。Mermaid のエスケープコードには HTML の `&` プレフィックスを付けず、`#quot;` または `#40;` を使用します。狭い画面では、ダイアグラムを横方向にスクロールするか、ソースを展開して確認してください。

## ファイルツリー {#file-trees}

ディレクトリ構成には組み込みのファイルツリーブロックを使用してください。ファイル名はインラインコードで、説明は通常の Markdown で記述します。Lumen 0.4.8 以降では、子要素を持つフォルダーはキーボード操作に対応したネイティブの開閉コントロールを使用し、初期状態では展開されています。

:::filetree{title="my-service/"}
- `src/` — アプリケーションソース
  - `main.ts` — エントリーポイント
  - `modules/`
    - `users.module.ts` — 機能モジュール
- `package.json` — 依存関係とコマンド
:::

ツリーを再現するには、次の Markdown をコピーしてください。

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

このブロックは静的 HTML としてレンダリングされます。ネストされたリスト、ファイル名、および注釈は検索、Markdown、PDF エクスポートでも読み取り可能なまま保持され、ファイルが擬似リンクになることはありません。
これは Lumen のビルドディレクティブです。Prism ResearchEditor はこれを不透明な（opaque）ソースとして保持し、スタンドアロンの ResearchDocument リーダーはファイルツリーを描画する代わりに未知のディレクティブとして報告します。

## 選択的な React アイランド {#selective-react-islands}

PDX ウィジェットはリテラルな props を宣言します。サイトのクライアントエントリーが対応する React コンポーネントを `LumenShell` に登録すると、共有ポータルランタイムが宣言されたトリガーでコンポーネントを有効化します。

```jsx
<ApiExplorer hydrate="load" />
```

このサイトの [API エクスプローラー](../reference/api-index.mdx) は、生成された公開エクスポート一覧を裏付けとして動作するアイランドです。ドキュメントの残りの部分はサーバーレンダリングされたまま維持され、JavaScript なしでも読むことができます。

サポートされている有効化トリガーは、`load`、`idle`、`visible`、`interaction`、およびカスタム DOM イベントトリガー（`on<event>`、例: `onopen-inspector`、`setupEventTrigger` によって実装）です。
props は `@omnitron-dev/lumen-ast/islands`（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`、ネスト深度は最大 `64` 階層）を介して、SSR とブラウザー間で共有される厳格な JSON 境界を通過します。サポートされていない値、循環参照、サイズ上限を超えた props は暗黙的に別の値へ変換されることなく、明示的にエラーとなります。任意のドキュメント式はアプリケーションコードではありません。アプリケーションコンポーネントは、信頼されたクライアントエントリーでインポートして登録してください。

## コンポーネントソース {#component-source}

信頼された React プレビューとその実装元の正確なモジュールを並べて表示するには、`@omnitron-dev/lumen-ui/blocks` の `ComponentExample` を使用します。

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="バージョン要件"}
`ComponentExample`、そのネイティブの Source 開閉コントロールおよび Reset コントロールは Lumen 0.4.8 以降で利用できます。プレビューのエラー分離、プログレッシブな構文ハイライト、および `@omnitron-dev/lumen-ast/highlight` エントリーには Lumen 0.4.9 以降が必要です。
:::

Source はネイティブの開閉コントロールを使用しており、ハイドレーション前でも閲覧できます。Reset はソースを開いたまま維持しつつプレビューを再マウントします。クライアント側の描画エラーはプレビュー領域内に閉じ込められるため、Source と Reset は引き続き利用できます。コピーコントロールは元のテキスト、コメント、改行をそのまま保持します。[Prism カタログ](../frontend/prism/components.md) でも同じフレームを使用しています。

`CodeBlock` はソースが表示領域に入るとライト／ダークテーマの構文カラーを適用します。ブラウザーで安全に動作する `@omnitron-dev/lumen-ast/highlight` エントリーを使用しており、同エントリーは `highlightCode(code, language?, { signal? })` とリテラルトークン型をエクスポートし、要求された言語文法をオンデマンドで読み込みます。`AbortSignal` を渡すと、呼び出し元間で文法データのダウンロードを共有しつつ、ナビゲーションや props の変更によってブロックが置き換わった場合にトークン化をスキップできます（`CodeBlock` はエフェクトにスコープされたシグナルを自動的に渡します）。TypeScript コンパイラおよび Twoslash はクライアントバンドルの外に維持されます。未知の言語はプレーンテキストのまま表示され、文法データのダウンロードに失敗した場合は完全なソースの横にステータスが表示されます。

0.4.12 以降では、構文ハイライトの色分けはマシンの負荷に依存しません。トークン化では決定論的な入力バジェット（最大 2,500 行、それより大きいブロックでは先頭 400 行、1 行あたり 2,048 文字、合計 131,072 文字）を使用します。バジェットを超過する最初の行の手前で処理を停止し、その行と以降のすべてのソースを単一のプレーンテキストノードとして保持し、正確な UTF-16 コード単位と `\n` / `\r\n` / `\r` 改行コードをそのまま維持します。コピー時には常に完全な元のソースと改行コードが保持されます。`LumenShell` のコピーコントロール用コントローラー（`DocumentCode`）は `WeakMap` でホストの所有権をインクリメンタルに追跡し（無関係な DOM 削除時にコードブロックを再スキャンしません）、`contenteditable="true"` 領域内ではコピーコントロールを非表示にして編集モード終了時に復元し、`<pre>` が置換または `.lumen-doc` 内に移動された場合もコピー対象をクリーンに更新します。

コードブロックではマジックラインコメント（`@omnitron-dev/lumen-ast` の `parseCodeDirectives`）もサポートされており、`//`、`#`、または `/* */` コメント内で `[!code highlight]`、`[!code ++]`（diff 追加）、`[!code --]`（diff 削除）、`[!code focus]` を指定できます。

## 推論された型の確認 {#inspect-inferred-types}

`typescript twoslash` コードフェンスは、実際の TypeScript 言語サービスによる解析を要求します。キャレット（`^?`）は直前の行にあるシンボルを指します。

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上記の注釈はこのサイトのビルド中に生成されたものであり、手書きの型ラベルではありません。解析にはスタンドアロンの仮想ファイル内でコンパイラの同梱標準ライブラリが使用され、コードを実行したりこの Web サイトのワークスペース依存関係をインポートしたりすることはありません。

## 数式を含むドキュメント {#mathematical-documents}

$E = mc^2$ のようなインライン数式やディスプレイ数式には KaTeX を使用します。

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

このサイトのクライアントエントリーは `@omnitron-dev/prism/components/research/styles.css` をインポートしているため、Vite は共有の数式スタイルシートとそのフォントを他のローカルアセットと一緒に公開します。フォント用の CDN は不要です。

### 形式数学環境とスマート相互参照 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` は 10 種類の形式数学環境タイプ（`FORMAL_MATH_ENV_TYPES`: `axiom`、`definition`、`theorem`、`lemma`、`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`）をサポートしており、`id`、`title`、`status`（`MATH_STATUS_VALUES`: `verified`、`draft`、`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、`of`/`for`、および `access` 属性を使用できます。`MathNumberingEngine`、`resolveProofLink`、`generateMathAnchor`、および `QED_SYMBOL` が、ドキュメントをまたいだ自動採番と証明リンクを駆動します。

インラインの **スマート相互参照**（`@thm:spectral-decomp` や `@api:CorpusGraph#resolveAnchor` などの `@<domain>:<target>` 形式）は、`parseSmartRef` と `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）によって解析され、コーパスグラフに対して解決されます。

論文を作成する場合は、`pdf.paperSections` に目的のドキュメント ID またはソースパスを設定し、次を実行します。

```bash
lumen pdf --outDir papers
```

このコマンドは、オフラインの Typst コンパイラ（`@omnitron-dev/lumen-ast/typst` の `compileTypst(ast, options)`）を使用して、選択された公開ドキュメントごとに 1 つの PDF を出力します。`PdfOptions` / `TypstOptions` では、`paperSize`（デフォルト `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、カスタム `fontData`（最大 `16` ファイル / `32 MiB`）、`timeoutMs`（デフォルト `30_000`、最大 `120_000`）、および `signal` を設定できます。同梱のオフラインフォントは `NewCM10-*`、`NewCMMath-Regular.otf`、`DejaVuSansMono.ttf` です。ハード制限により、Typst ソースは `2 MiB`、出力 PDF は `64 MiB`、個々の数式は `32 KiB`、同時実行数は `4` ワーカーまでに制限されています。出力ディレクトリの指定は必須であり、公開対象の選択が空の場合や未知の `pdf.paperSections` エントリーがある場合はコンパイル前にエラーとなります。そのディレクトリ内の PDF ファイル名はドキュメント ID によって決定され、絶対パスやパストラバーサルは拒否されます。サポートされていない数式コマンドは明示的にエラーとなります。HTML の `katexMacros` は PDF マクロを定義せず、ダイアグラムブロックは PDF 出力ではソースのまま保持されます。

公開ドキュメント ID、ルート、および数学オブジェクト ID の TypeScript ユニオン型をエクスポートするには、`lumen types --outDir generated` を使用します。意図的に空のコーパスの場合は `never` ユニオンが生成されます。どちらのエクスポートコマンドも、解析エラーがある場合は処理を拒否し、Lumen の検証済みパブリッシャーを通じて前回の生成結果全体を置き換えます。コンパイルに失敗した場合は前回の出力が保持されます。各エクスポートには、静的サイトの出力先およびその親・子孫ディレクトリとは別の専用ディレクトリを使用してください。

設定されたソースディレクトリ（デフォルトでは `docs`）は存在している必要があります。`pagesDir` にのみコンテンツがあるサイトを含め、中身が空であっても構いません。明示的に設定されたページディレクトリも同様に存在している必要があります。ディレクトリが存在しない場合は、空のコーパスではなくエラーとして扱われます。

## 分離されたサンプルの実行 {#run-an-isolated-example}

この JavaScript スニペットは、ケイパビリティを持たない QuickJS ランタイムを搭載した専用のブラウザーワーカー内で実行されます。ネットワーク、DOM、ファイルシステム、ホスト資格情報へのアクセス権限は一切ありません。スニペットを編集してもこのローカルサンプルのみが変更され、Omnitron サービスを呼び出すことはありません。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上記のエディターは、この PDX ウィジェットのリテラル `code` 値を初期状態として起動します。

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

初期式を実行すると `[2, 4, 6]` が生成されます。乗数を変更して再度実行してみてください。ページを再読み込みすると式がリセットされます。タイムアウトや無効な式は結果領域に表示され、次の実行は新しい実行環境で開始されます。

独自の対話型プレイグラウンドを埋め込むアプリケーションでは、`@omnitron-dev/lumen-ui` の `NetronPlayground` および `executeSandboxedCode`（`mode: 'local' | 'server'`、`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）を使用できます。

## 幅の広いコンテンツの閲覧 {#reading-wide-content}

コード、テーブル、図表、および API シンボル一覧はそれぞれ独自のネイティブスクロールを維持します。内部のスクロールバーは細く保たれ、ホバー時またはキーボードフォーカス時にレイアウトを変更せずに表示されます。タッチモードおよびハイコントラストモードでは、ネイティブの視認性が維持されます。コードブロック、テーブル、または図表へ移動するには Tab キーを使用し、スクロールするには矢印キーを使用します。ファイルツリーには既存の開閉コントロールが使用されます。静的 HTML はクライアント側の JavaScript がなくてもそのまま利用できます。

Markdown テーブルでは、ダッシュの行が列ヘッダーを示します。数値列を右揃えにするには末尾にコロンを追加し、中央揃えにするには両端にコロンを追加します。このマニュアルには、それらの配置指定を HTML と PDF の両方で保持する Lumen レンダラーの修正が適用されています。Markdown ミラーでも元の配置が保持されます。[パッケージ一覧](../reference/packages.md)でテーブルを確認できます。

## 結果の検証 {#verify-the-result}

執筆中に `lumen check` を実行し、その後ビルドして実際の出力を確認してください。パーサーがウィジェットを受け入れたとしても、登録されたコンポーネントが読み込まれた証拠にはなりません。本番プレビューで実際に動作を確認してください。キーボードフォーカス、狭いビューポート、および両方のカラーテーマも確認してください。

## プログラムからの AST および UI エントリーポイント {#programmatic-ast-and-ui}

カスタムビルドツール、エディター、およびインタラクティブアイランドは、CLI を外部プロセスとして呼び出すことなく、基盤となる AST コンパイラと UI プリミティブを直接利用できます。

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

`projectTextRange(input, leaf, rendered, space, range)` は、0 始まりの半開 UTF-16 範囲（`LumenTextRange`）を双方向（`'text'` → `'source'` または `'source'` → `'text'`）にマッピングします。CRLF/CR → LF の改行コード正規化のみを許容し、位置情報が欠落している場合、テキストが変換されている場合、範囲が無効な場合、または境界が CRLF やサロゲートペアを分割する場合は `{ kind: 'unavailable', reason }` を返します。

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 関連項目 {#see-also}

- [アーキテクチャと検証境界](./architecture.md)
- [動作ショーケース](./showcase.md)
- [ユースケース](./use-cases.md)
- [このサイトのビルド](./this-site.md)
