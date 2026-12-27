---
sidebar_position: 12
id: "ja/frontend/prism/research"
slug: "/ja/docs/frontend/prism/research"
title: "リサーチワークスペース"
description: "共有の MUI テーマを備えた科学ドキュメント、ブロック編集、および型付きナレッジグラフです。"
locale: "ja"
canonicalId: "frontend/prism/research"
canonicalSha256: "8b28710f0d77f855"
---

# リサーチワークスペース {#research-workspaces}

Prism は、研究アプリケーション向けに独立して組み合わせ可能なコンポーネントを提供しています。

| コンポーネント | インポート | 責務 |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Markdown、数式、図表、ソースメタデータ、および登録済みのインタラクティブブロックをレンダリングします |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | 科学ブロックを編集し、正確なソーススナップショットを提供します |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | LaTeX をその場で視覚的に、またはソースフィールドから編集します |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | グラフまたは検索可能なインデックスを通じてエンティティと型付きリレーションを検査します |

各コンポーネントに対応する `styles.css` サブパスをインポートし、アプリケーションの Prism テーマ配下でレンダリングしてください。ボタン、検索フィールド、挿入ダイアログ、およびブロックメニューは MUI を使用しているため、アプリケーションのコンポーネントオーバーライドやロケール設定もワークスペース内に適用されます。

`parseResearchMarkdown` は、数式レンダラーを読み込むことなくインライン数式およびブロック数式を認識します。リーダーとエディターは Prism が宣言している KaTeX 依存関係を通じてレンダリングを行い、Markdown トークナイザーは Prism に同梱されています。利用側で別のレンダラーバージョンをオーバーライドする必要はありません。

## 単一のビジュアルシステム {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

カラーは `theme.palette` から、エディターとグラフの角丸半径は `theme.shape.borderRadius` から取得されます。グローバルな `button` や `input` の CSS を追加するのではなく、[Prism テーマ](./theme.md)を通じてこれらをオーバーライドしてください。科学コンポーネントは、継承可能な 2 つの CSS 変数も公開しています。

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

1 つ目は構造的な境界線を制御します。2 つ目はキーボードフォーカスとエディターの挿入インジケーターを制御します。選択状態では、レイアウトを動かさずに色のみが変化します。React Flow のノード、コントロール、エッジ、および検索可能なインデックスも同じパレットを継承します。ネイティブのキャンバスコントロールはグラフにスコープされたまま維持されます。

`className` と `sx` によりインスタンス単位での合成が可能です。グラフとエディターのラベルは設定可能であり、`labels` オブジェクトを渡すことでコントロールをローカライズできます。グラフの `renderDetails` スロットには、Prism をそのアプリケーションのバックエンドに結合させることなく、アプリケーション固有のリビジョン情報や検証情報を含めることができます。

## ドキュメントと知識セマンティクスを分離する {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

`ResearchEditor` は `initialSource` を受け取ります。`onChange` コールバックは `ResearchSnapshot` を渡し、`getSource()` を呼び出すことで現在の正確なソースを取得できます。命令的な `ResearchEditorHandle.getSnapshot()` も、最後に配信されたトランザクションを含めて同じ状態を読み取ります。別のエディションを読み込む際は React の key を置き換えるか、置き換える前に既存の下書きを明示的に調整してください。`readOnly` は contenteditable サーフェス自体の編集を無効にします。

登録済みの科学ウィジェットは、明示的な型／バージョンエントリを使用します。ドキュメントが新しい実行可能ウィジェットを認可することはできません。サポートされていないソースブロックはそのまま保持され、ホストのウィジェットレジストリを変更しても下書きは破棄されません。

`KnowledgeGraph` は、安定したエンティティ ID とリレーション ID を持つ `KnowledgeGraphData` を受け取ります。リレーションには順序付きの入力／出力ポートがあり、任意のペアごとのエッジに平坦化されることはありません。このコンポーネントは射影前に参照を検証し、`visibleBudget` によって表示される近傍範囲を制限します。省略されたリレーションの数は明示的にカウントされます。ドラッグ操作は `onLayoutChange` を通じて視覚的な座標のみを変更し、知識上のリレーション自体は変更しません。

エッジのロールはまとめて計測・配置され、ノードの境界も避けながら重ならないラベルボックスとしてレイアウトされます。点線の引き出し線によって移動されたラベルとの関連付けが維持され、重複するロールがマージされることはありません。`edgeLabelGap` と `edgeLabelMaxWidth` で間隔と折り返しを設定します。全体表示（Fit-to-view）にはラベルの占有範囲も含まれます。線をクリックするとリレーションが選択され、ドラッグでは引き続き座標のみが変更されます。

永続化、権限、リビジョン選択、および証明チェックはホスト側が管理します。視覚的な選択やレンダリングされた数式は証明証明書ではありません。検証済みステータスや診断情報は、`renderDetails` および通常の Prism コンポーネントを通じてホストから提供してください。

## インプレースの数式編集 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

インライン数式とディスプレイ数式はドキュメント内で直接開きます。数式をクリックするか、隣接するインライン数式に矢印キーで移動してください。`Ctrl/Command + Shift + M` でインライン数式を挿入します。`Escape` または `Enter` でドキュメントに戻り、`Shift + Enter` は MathLive 側の操作として引き続き利用できます。境界の矢印キーで数式の外へ移動します。到達可能な隣接テキストがないディスプレイ数式では、終了時に編集可能な段落が 1 つ作成されます。LaTeX ソースフィールドからの編集を含め、数式の編集はドキュメントのアンドゥ／リドゥ履歴に統合されます。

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

`math.labels` はホストコントロールをローカライズし、`math.locale` は MathLive のロケールを選択します。MathLive はドキュメント全体で共通のロケールと仮想キーボードを使用します。同一ページ上のエディターでは、アプリケーションのロケールを共有するようにしてください。ホストは `math.options` を通じてマクロ、インラインショートカット、およびキーバインディングを設定できます。これらは初期の信頼済み設定であるため、置き換える場合は入力コンポーネントを再マウントしてください。インポートされたドキュメントテキストが実行可能な設定を提供することは決してありません。

`MathInput` は単独でも使用できます。制御された `value` と `onChange` を指定し、`false` を返すと編集を同期的に拒否できます。`onExit` はフォーカスをホストに返し、`onHistory` はアンドゥ／リドゥをホストのトランザクション履歴に委譲します。`readOnly`、ラベル、および値はリアクティブに保たれます。下書きの保存と競合解決はホスト側が管理します。

ビジュアルエンジンには [MathLive](https://mathlive.io/mathfield/guides/integration/) を採用しており、初回編集時に読み込まれます。フォントはローカルにバンドルされており、このコンポーネントが CDN アセット、音声ファイル、または計算エンジンを読み込むことはありません。MUI コントロールとキーボードのカラーは Prism テーマを継承します。サニタイザーにより、アクティブなマークアップや外部リソースへの参照を除去しつつ、数式レイアウト、編集可能な入力シンク、およびローカル SVG アイコンが保持されます。ビジュアルエディターの読み込みに失敗した場合でも、LaTeX ソースフィールドは引き続き使用できます。

編集されていないブロックは、改行コードを含めて元のソースを正確に保持します。編集されたブロックは Markdown/LaTeX としてシリアライズされ、隣接する未編集ブロックはバイト単位で同一のまま維持されます。サポートされていない数式メタデータは、ソースを保持するブロックエディター内に留まります。空の視覚的スロットは明示的に `\placeholder{}` として保存されます。構文エラーは元のソースとともに表示され続けます。入力制限およびドキュメント制限に達した場合は、切り詰められた式を保存するのではなく、変更をアトミックに拒否します。

これは記法の編集機能です。数学的な等価性の確立、証明の検証、または証明書の発行を行うものではなく、それらの操作はホストの検証サービスに委ねられます。また、長さ制限によって任意の LaTeX や信頼済みのユーザー定義マクロに対する実行時間の上限が保証されるわけではありません。

### ナレッジグラフの観測バッジ {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` と `KnowledgeRelation` は、オプションの `badges: readonly KnowledgeBadge[]` を受け取ります。各バッジには `label` と、オプションの MUI `tone`（`default`、`info`、`success`、`warning`、`error`）を指定できます。キャンバスとインデックスは同じ折り返し可能な MUI チップをレンダリングし、バッジのテキストはインデックス検索の対象に含まれます。観測情報を更新しても、オブジェクトの同一性、選択状態、および接続構造（インシデンス構造）は維持されます。

バッジはホストから提供される観測情報です。Prism は色、リレーション、またはレイアウトの成功から証明の妥当性や依存関係の最新性を推論することはありません。例えば `Judgment verified` と `Review dependencies` のように独立した次元を明確に分離し、インスペクター内でも正確な観測 ID を保持してください。
