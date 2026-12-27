---
sidebar_position: 12
id: "ja/frontend/prism/research"
slug: "/ja/docs/frontend/prism/research"
title: "研究ワークスペース"
description: "共有 MUI テーマを使用した科学ドキュメント、ブロック編集、型付きナレッジグラフです。"
locale: "ja"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# 研究ワークスペース {#research-workspaces}

Prism は、研究アプリケーション向けに独立して組み合わせ可能なコンポーネントを提供しています。

| コンポーネント | インポート | 責務 |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Markdown、数式、ダイアグラム、ソースメタデータ、および登録済みのインタラクティブブロックをレンダリングします |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | 科学ブロックを編集し、正確なソーススナップショットを返します |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | LaTeX をその場で視覚的に、またはソースフィールドから編集します |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | グラフまたは検索可能なインデックスを通じてエンティティと型付きリレーションを検査します |

各コンポーネントに対応する `styles.css` サブパスをインポートし、アプリケーションの Prism テーマ配下でレンダリングしてください。ボタン、検索フィールド、挿入ダイアログ、ブロックメニューは MUI を使用しているため、アプリケーションのコンポーネントオーバーライドやロケール設定がワークスペース内にも適用されます。

`parseResearchMarkdown` は、数式レンダラーを読み込まずにインライン数式とブロック数式を認識します。明示的な `{#id}` 見出しアンカーと名前空間付きの `#fragment` リンクを宣言するドキュメントをレンダリングする場合は、`ResearchDocument` または `parseResearchMarkdown` に `sourceProfile="docusaurus"` を渡してください（デフォルトの `'research'` プロファイルでは見出しがリテラルとして扱われます）。リーダーおよびエディターは Prism で宣言された KaTeX 依存関係を通じてレンダリングされ、Markdown トークナイザーは Prism に同梱されています。利用側で別のバージョンのレンダラーを上書きする必要はありません。ダイアグラムは本来の幅まで中央揃えで表示され、狭い画面では水平スクロールが発生する前に 75% まで縮小されます。カスタムレンダラーでも `@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` および `useDiagramFontRevision(fontFamily)` を通じて同じサイズ調整を共有できます。

## 単一のビジュアルシステム {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

カラーは `theme.palette` から、エディターおよびグラフの角丸半径は `theme.shape.borderRadius` から取得されます。グローバルな `button` や `input` の CSS を追加するのではなく、[Prism テーマ](./theme.md) を通じてこれらをオーバーライドしてください。また、科学コンポーネントは次の 2 つの継承される CSS 変数を公開しています。

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

1 つ目は構造上の境界線を制御します。2 つ目はキーボードフォーカスおよびエディターの挿入インジケーターを制御します。選択時にはレイアウトを動かすことなく色のみが変化します。React Flow のノード、コントロール、エッジ、および検索可能なインデックスも同じパレットを継承します。ネイティブのキャンバスコントロールは引き続きグラフ内にスコープされます。

`className` と `sx` によりインスタンス単位での合成が可能です。グラフおよびエディターのラベルは設定可能であり、`labels` オブジェクトを渡すことでコントロールをローカライズできます。グラフの `renderDetails` スロットには、Prism をアプリケーションのバックエンドと結合させることなく、アプリケーション固有のリビジョン情報や検証情報を含めることができます。

## ドキュメントとナレッジのセマンティクスを分離する {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

`ResearchEditor` は `initialSource` を受け取ります。その `onChange` コールバックは `ResearchSnapshot` を渡し、`getSource()` を呼び出すことで現在の正確なソースを取得できます。命令型 API の `ResearchEditorHandle.getSnapshot()` も、最後に渡されたトランザクションを含めて同じ状態を読み取ります。別のエディションを読み込む際は React の key を置き換えるか、置き換える前に既存の下書きを明示的にリコンサイルしてください。`readOnly` は contenteditable サーフェス自体の編集を無効化します。

登録済みの科学ウィジェットは、明示的なタイプとバージョンのエントリを使用します。ドキュメントが新しい実行可能ウィジェットを認可することはできません。サポートされていないソースブロックはそのまま保持され、ホストのウィジェットレジストリを変更しても下書きは破棄されません。

`KnowledgeGraph` は、安定したエンティティ ID とリレーション ID を持つ `KnowledgeGraphData` を受け取ります。リレーションは順序付けられた入力ポートと出力ポートを持ち、任意のペアごとのエッジに平坦化されることはありません。このコンポーネントは投影前に参照を検証し、`visibleBudget` によって表示される近傍範囲を制限します。省略されたリレーションは明示的にカウントされます。ドラッグ操作は `onLayoutChange` を通じて視覚的な座標のみを変更し、ナレッジ上のリレーション自体は変更しません。

エッジのロールはまとめて計測および配置され、ノードの境界を避けながらラベルボックスが重ならないように配置されます。点線の引出線（リーダー）によって位置が移動したラベルとの関連付けが維持され、重複するロールが統合されることはありません。`edgeLabelGap` と `edgeLabelMaxWidth` で間隔と折り返しを設定できます。Fit-to-view（全体表示）にはラベルの範囲も含まれます。線をクリックするとリレーションが選択され、ドラッグ操作では引き続き座標のみが変更されます。グラフを展開するとフルスクリーンのダイアログが開き、そのアクセシブルネームには表示されているグラフタイトル（`labels.title`）が使用されます。Escape キーを押すか折りたたむと、キーボードフォーカスがインラインの展開ボタン（`labels.expand` / `labels.collapse`）に戻ります。

永続化、権限管理、リビジョン選択、および証明検証はホスト側が担います。視覚的な選択状態やレンダリングされた数式は証明証明書ではありません。検証済みステータスや診断情報は、`renderDetails` および通常の Prism コンポーネントを通じてホストから供給してください。

## その場での数式編集 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

インライン数式およびディスプレイ数式はドキュメント内で直接開きます。数式をクリックするか、隣接するインライン数式に矢印キーで移動してください。`Ctrl/Command + Shift + M` でインライン数式を挿入できます。`Escape` または `Enter` でドキュメントに戻り、`Shift + Enter` は MathLive の操作用として維持されます。境界で矢印キーを押すと数式の外へ移動します。到達可能な隣接テキストがないディスプレイ数式では、終了時に編集可能な段落が 1 つ作成されます。LaTeX ソースフィールドからの編集を含め、数式の編集はドキュメントの元に戻す／やり直し履歴に記録されます。

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` はホスト側のコントロールをローカライズし、`math.locale` は MathLive のロケールを選択します。MathLive はドキュメント全体のロケールと仮想キーボードを使用します。同一ページ上のエディターはアプリケーションのロケールを共有する必要があります。ホストは `math.options` を通じてマクロ、インラインショートカット、およびキーバインドを設定できます。これらは初期の信頼できる設定であり、置き換えるには入力コンポーネントを再マウントしてください。インポートされたドキュメントテキストから実行可能な設定が供給されることはありません。

`MathInput` は単独で使用することもできます。制御された `value` と `onChange` を指定してください。`false` を返すと編集を同期的に拒否できます。`onExit` はフォーカスをホストに戻し、`onHistory` は元に戻す／やり直しをホストのトランザクション履歴に委譲します。`readOnly`、ラベル、および値はリアクティブに追従します。下書きの保存と競合解決はホスト側が担います。

ビジュアルエンジンには [MathLive](https://mathlive.io/mathfield/guides/integration/) が採用されており、初回編集時に読み込まれます。フォントはローカルにバンドルされており、コンポーネントは CDN アセット、音声ファイル、または計算エンジンを読み込みません。MUI コントロールおよびキーボードの配色は Prism テーマを継承します。サニタイザーは、アクティブなマークアップや外部リソース参照を除去しつつ、数式レイアウト、編集可能な入力シンク、およびローカル SVG アイコンを保持します。ビジュアルエンジンの読み込みに失敗した場合でも、LaTeX ソースフィールドは引き続き利用できます。

編集されていないブロックは、改行コードを含め元のソースをそのまま保持します。編集されたブロックは Markdown/LaTeX としてシリアライズされ、隣接する未編集ブロックはバイト単位で同一のまま維持されます。サポートされていない数式メタデータは、ソースを保持するブロックエディター内に残ります。空のビジュアルスロットは `\placeholder{}` として明示的に保存されます。構文エラーはソースとともに表示され続けます。入力およびドキュメントの上限に達した場合、切り詰められた式を保存するのではなく、変更をアトミックに拒否します。

これは記法の編集機能です。数学的同値性の確立、証明の検証、または証明書の付与を行うものではなく、これらの処理はホスト側の検証サービスが担います。長さ制限は、任意の LaTeX や信頼されたユーザー定義マクロに対する処理時間の上限を保証するものではありません。

### ナレッジグラフの観測バッジ {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` および `KnowledgeRelation` は、オプションの `badges: readonly KnowledgeBadge[]` を受け取ります。各バッジには `label` と、オプションの MUI `tone`（`default`、`info`、`success`、`warning`、`error`）を指定できます。キャンバスとインデックスは同じ折り返し可能な MUI チップをレンダリングし、バッジテキストもインデックス検索の対象になります。観測情報の更新時には、オブジェクトの同一性、選択状態、および接続構造が保持されます。

バッジはホストから供給される観測情報です。Prism は、色、リレーション、またはレイアウトの成功から証明の妥当性や依存関係の最新性を推測することはありません。たとえば `Judgment verified` と `Review dependencies` のように独立した観点は分離して管理し、インスペクター内では正確な観測 ID を保持してください。
