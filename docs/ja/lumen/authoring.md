---
id: "ja/lumen/authoring"
slug: "/ja/docs/lumen/authoring"
title: "Lumen によるオーサリング"
description: "リンク、タブ、実行可能なサンプル、数式、ダイアグラムを備えた Lumen ページを作成します。"
locale: "ja"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# Lumen によるオーサリング {#authoring-with-lumen}

ドキュメントは静的な HTML としても実用的に使えるように保ってください。読者が結果を検査するのにインタラクションが役立つ箇所にアイランドを追加します。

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

先頭にスラッシュを付けると、`slug` はサイトの絶対ルートになります。相対 `slug` はドキュメントのディレクトリを基準に解決されます。`index.md` は親のルートを使用します。`id` はコーパスやサイドバー内でドキュメントを識別する名前であり、公開ルートとは別個に扱われます。

他のページや外部の読者がリンクに依存する場合は、明示的な見出し ID を使用してください。同じテキストの自動見出しが重複すると、一意の数値サフィックスが付与されます。明示的な ID が重複している場合はエラーになります。

## 単一ソース、複数のリーダー {#one-source-multiple-readers}

:::note{title="契約を明確に示す"}
状態の所有権、前提条件、失敗時の動作、およびクリーンアップをサンプルのすぐ近くに記述してください。検索機能やエージェント向けエクスポートも、同じ公開ドキュメントツリーを参照します。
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

図の下にある **Diagram source** を開くと、Mermaid の入力を確認できます。これはブラウザがレンダリングするものと同じ入力です。

Mermaid ダイアグラムは ELK レイアウトを含め、実際のブラウザエンジンを使用します。静的 HTML では読み取り可能なダイアグラムソースが保持されます。クライアントは `MermaidDiagram` を登録し、アイランドが画面に表示されたときにエンジンを読み込みます。無効なダイアグラムの場合はエラーが表示され、ソースが保持されます。共有ヘルパーは `@omnitron-dev/lumen-ast/diagrams` から利用できます。SVG レンダリングにはブラウザ DOM が必要であり、PDF および Markdown エクスポートでは現在のところダイアグラムソースがそのまま保持されます。句読点や記号を含むラベルは、`A["Infrastructure (Docker / bare-metal)"]` のように引用符で囲んでください。Mermaid のエスケープコードには、HTML の `&` プレフィックスを付けずに `#quot;` や `#40;` を使用します。狭い画面では、ダイアグラムを横にスクロールするか、ソースを展開して確認してください。

## ファイルツリー {#file-trees}

ディレクトリ構成には組み込みのファイルツリーブロックを使用してください。ファイル名はインラインコードで、説明は通常の Markdown で記述します。Lumen 0.4.8 以降では、子要素を持つフォルダにキーボード操作可能なネイティブのディスクロージャーコントロールが使用され、初期状態で展開された状態で表示されます。

:::filetree{title="my-service/"}
- `src/` — アプリケーションソース
  - `main.ts` — エントリポイント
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

このブロックは静的 HTML としてレンダリングされます。ネストされたリスト、ファイル名、および注釈は、検索結果、Markdown エクスポート、PDF エクスポートでも読み取れる状態が保たれ、ファイルが偽のリンクとして扱われることはありません。これは Lumen のビルドディレクティブです。Prism の ResearchEditor はこれを不透過なソースとして保持し、スタンドアロンの ResearchDocument リーダーはファイルツリーをレンダリングする代わりに未知のディレクティブとして報告します。

## 選択的な React アイランド {#selective-react-islands}

PDX ウィジェットはリテラルな props を宣言します。サイトのクライアントエントリが `LumenShell` にその React コンポーネントを登録し、共有ポータルランタイムが宣言されたトリガーでそれを有効化します。

```jsx
<ApiExplorer hydrate="load" />
```

このサイトの [API エクスプローラー](../reference/api-index.mdx) は、生成された公開エクスポート一覧を裏付けとして動作するアイランドです。ドキュメントの残りの部分はサーバーレンダリングされたままであり、JavaScript なしでも読むことができます。

サポートされている有効化トリガーは、`load`、`idle`、`visible`、`interaction` です。props は `@omnitron-dev/lumen-ast/islands` を介して、SSR とブラウザで共有される厳格な JSON 境界を越えて渡されます。サポートされていない値、循環参照、およびサイズ超過の props は明示的に失敗し、別の値へ暗黙的に変換されることはありません。任意のドキュメント式はアプリケーションコードではありません。アプリケーションコンポーネントは、信頼されたクライアントエントリ内でインポートして登録してください。

## コンポーネントソース {#component-source}

`@omnitron-dev/lumen-ui/blocks` の `ComponentExample` を使用すると、実装している正確なモジュールの横に信頼された React プレビューを並べて表示できます。

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="バージョン要件"}
`ComponentExample`、そのネイティブな Source ディスクロージャー、および Reset コントロールは Lumen 0.4.8 から利用できます。プレビューのエラー分離、プログレッシブ構文ハイライト、および `@omnitron-dev/lumen-ast/highlight` エントリには Lumen 0.4.9 以降が必要です。
:::

Source はネイティブのディスクロージャーを使用しており、ハイドレーション前でも読むことができます。Reset はソースを開いたままプレビューを再マウントします。クライアントのレンダリングエラーはプレビュー内に留まるため、Source と Reset は引き続き利用可能です。コピーコントロールは、元のテキスト、コメント、改行をそのまま保持します。[Prism カタログ](../frontend/prism/components.md) でもこれと同じフレームを使用しています。

`CodeBlock` は、ソースが画面に表示されたときにライトテーマおよびダークテーマの構文カラーを適用します。ブラウザセーフな `@omnitron-dev/lumen-ast/highlight` エントリを使用しており、このエントリは `highlightCode` とリテラルトークン型をエクスポートし、要求された言語文法をオンデマンドで読み込みます。TypeScript コンパイラと Twoslash はクライアントバンドルには含まれません。未知の言語はプレーンテキストのままになり、文法のダウンロードに失敗した場合は完全なソースの横にステータスが表示されます。

0.4.12 以降、構文カラーはマシンの負荷に依存しなくなりました。トークン化には決定論的な入力バジェットが使用されます。最大 2,500 行（それより大きいブロックでは先頭 400 行）、1 行あたり 2,048 文字、合計 131,072 文字までです。バジェットを超える最初の行の手前で処理を停止し、その行と以降のソースはすべてプレーンテキストとして保持します。コピー時は常に元の完全なソースと改行コードが保持されます。

## 推論された型を検査する {#inspect-inferred-types}

`typescript twoslash` フェンスは、実際の TypeScript 言語サービスに解析をリクエストします。キャレットは直前の行にあるシンボルを指します。

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上記の注釈はこのサイトのビルド中に生成されたものであり、手書きの型ラベルではありません。解析はスタンドアロンの仮想ファイル内でコンパイラにパッケージされた標準ライブラリを使用しており、コードを実行したり、このウェブサイトのワークスペース依存関係をインポートしたりすることはありません。

## 数式を含むドキュメント {#mathematical-documents}

$E = mc^2$ のようなインライン数式やディスプレイ数式には KaTeX を使用します。

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

このサイトのクライアントエントリが `@omnitron-dev/prism/components/research/styles.css` をインポートしているため、Vite は共有の数式スタイルシートとそのフォントを他のローカルアセットと一緒に公開します。フォント CDN は不要です。

論文を作成する場合は、`pdf.paperSections` に目的のドキュメント ID またはソースパスを設定してから、次を実行します。

```bash
lumen pdf --outDir papers
```

このコマンドは、オフラインの Typst コンパイラを使用して、選択された公開ドキュメントごとに 1 つの PDF を書き出します。出力ディレクトリの指定は必須であり、公開対象の選択が空である場合や未知の `pdf.paperSections` エントリがある場合は、コンパイル前に失敗します。そのディレクトリ内の PDF ファイル名はドキュメント ID によって決定され、絶対パスやパストラバーサルは拒否されます。サポートされていない数式コマンドは明示的に失敗します。HTML の `katexMacros` は PDF マクロを定義せず、ダイアグラムブロックは PDF 出力でもソースをそのまま保持します。

公開ドキュメント ID、ルート、および数式オブジェクト ID の TypeScript ユニオン型をエクスポートするには、`lumen types --outDir generated` を使用します。意図的に空にしたコーパスでは `never` ユニオンが生成されます。どちらのエクスポートコマンドもパースエラーを拒否し、Lumen の検証済みパブリッシャーを通じて前回の生成物全体を置き換えます。コンパイルに失敗した場合は前回の出力が保持されます。各エクスポートには、静的サイトの出力ディレクトリやその上位・下位ディレクトリとは別の専用ディレクトリを使用してください。

設定されたソースディレクトリ（デフォルトでは `docs`）は存在している必要があります。`pagesDir` にのみコンテンツがあるサイトを含め、中身が空であっても構いません。明示的に設定されたページディレクトリも存在している必要があります。ディレクトリが存在しない場合は空のコーパスではなくエラーになります。

## 分離されたサンプルを実行する {#run-an-isolated-example}

この JavaScript スニペットは、ケーパビリティを持たない QuickJS ランタイムを備えた専用のブラウザワーカー内で実行されます。ネットワーク、DOM、ファイルシステム、またはホスト認証情報へのアクセス権はありません。スニペットを編集しても変更されるのはこのローカルサンプルのみであり、Omnitron サービスが呼び出されることはありません。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上のエディタは、この PDX ウィジェットのリテラル `code` 値で初期化されます。

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

初期の式を実行すると `[2, 4, 6]` が生成されます。乗数を変更して再度実行してみてください。ページを再読み込みすると式がリセットされます。タイムアウトや無効な式が発生した場合は結果エリアに表示され、次の実行では新しい実行環境が開始されます。

## 幅の広いコンテンツの閲覧 {#reading-wide-content}

コード、テーブル、ダイアグラム、および API シンボル一覧は、それぞれ独自のネイティブスクロールを保持します。内部のスクロールバーは細いまま維持され、レイアウトを変更することなくホバー時またはキーボードフォーカス時に表示されます。タッチモードやハイコントラストモードではネイティブの視認性が維持されます。Tab キーでコードブロック、テーブル、またはダイアグラムに移動し、矢印キーでスクロールできます。ファイルツリーでは既存のディスクロージャーコントロールを使用します。静的 HTML はクライアント側の JavaScript なしでも利用可能です。

Markdown テーブルでは、ハイフンの行が列ヘッダーを示します。数値列を右揃えにするには末尾にコロンを付け、中央揃えにするには両端にコロンを付けます。このマニュアルには、それらの配置設定を HTML と PDF で保持する Lumen レンダラーの修正が適用されています。Markdown ミラーでも元の配置が保持されます。テーブルの例は [パッケージ一覧](../reference/packages.md) で確認できます。

## 結果を検証する {#verify-the-result}

執筆中に `lumen check` を実行し、その後ビルドして実際の出力を確認してください。パーサーがウィジェットを受け入れたからといって、登録されたコンポーネントが読み込まれた証拠にはなりません。本番プレビューで実際に動作させてください。キーボードフォーカス、狭いビューポート、および両方のカラーテーマを確認してください。


## 関連項目 {#see-also}

- [アーキテクチャと検証境界](./architecture.md)
- [動作ショーケース](./showcase.md)
- [ユースケース](./use-cases.md)
- [このサイトのビルド](./this-site.md)
