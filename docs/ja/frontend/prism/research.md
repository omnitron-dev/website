---
sidebar_position: 12
id: "ja/frontend/prism/research"
slug: "/ja/docs/frontend/prism/research"
title: "リサーチワークスペース"
description: "共通の MUI テーマを用いた科学ドキュメント、ブロック編集、および型付きナレッジグラフです。"
locale: "ja"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# リサーチワークスペース {#research-workspaces}

Prism は、リサーチアプリケーション向けに独立して組み合わせ可能なコンポーネントを提供しています：

| コンポーネント | インポート | 責務 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Markdown、数式、図表、インデックス付きの複数ページ記事、ページ分割された比較ビュー、および正確なソースマップ付き引用の描画（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | ライブ Netron 共同編集（`ResearchCollaboration`、`createNetronResearchTransport`）、永続的なオフライン下書き（`openResearchDraft`、`listResearchDrafts`）、リビジョン履歴、アンカー付きディスカッション、提案機能を備えた科学ブロック・テーブル・ビジュアル LaTeX 数式の編集 |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 条件付き多段階レビュールートの設計（`createResearchRoute`、`researchRouteError`）、レビュー分析とトレンドの検査（`exportReviewOverview`、`researchReviewMetrics`）、および個人受信トレイ通知の管理 |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | フォーカスを保持するナビゲーションと上限付きポートを用いたエンティティ、型付きリレーション、およびネストされた近傍の検査 |

各コンポーネントに対応する `styles.css` サブパスをインポートしてください。これらをアプリケーションの Prism テーマ配下で描画します。ボタン、検索フィールド、挿入ダイアログ、ブロックメニューは MUI を使用しているため、アプリケーションのコンポーネントオーバーライドやロケール設定もワークスペース内に適用されます。

`parseResearchMarkdown` は、数式レンダラーを読み込むことなくインライン数式とブロック数式を認識します。明示的な `{#id}` 見出しアンカーと名前空間付きの `#fragment` リンクを宣言するドキュメントを描画する場合は、`ResearchDocument` または `parseResearchMarkdown` に `sourceProfile="docusaurus"` を渡してください（デフォルトの `'research'` プロファイルは見出しをそのまま文字通りに扱います）。リーダーとエディターは Prism が宣言する KaTeX 依存関係を通じて描画を行い、Markdown トークナイザーは Prism に同梱されています。利用側で別のバージョンのレンダラーを上書きする必要はありません。図表は固有の幅まで中央揃えで表示され、狭い画面では横スクロールが発生する前に 75% まで縮小します。カスタムレンダラーでも `@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` と `useDiagramFontRevision(fontFamily)` を通じて同じサイズ調整を共有できます。

## 統一されたビジュアルシステム {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

カラーは `theme.palette` から、エディターとグラフの角丸半径は `theme.shape.borderRadius` から取得されます。グローバルな `button` や `input` の CSS を追加するのではなく、[Prism テーマ](./theme.md)を通じてこれらを上書きしてください。科学コンポーネントは、継承可能な 2 つの CSS 変数も公開しています：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

1 つ目は構造的な境界線を制御します。2 つ目はキーボードフォーカスとエディターの挿入インジケーターを制御します。選択状態はレイアウトを移動させずに色のみを変更します。React Flow のノード、コントロール、エッジ、検索可能なインデックスも同じパレットを継承します。ネイティブのキャンバスコントロールのスコープはグラフ内に限定されます。

`className` と `sx` によりインスタンス単位の合成が可能です。グラフとエディターのラベルは設定可能であり、コントロールをローカライズするには `labels` オブジェクトを渡します。グラフの `renderDetails` スロットには、Prism をアプリケーションのバックエンドに結合させることなく、アプリケーション固有のリビジョン情報や検証情報を含めることができます。

## ドキュメントとナレッジのセマンティクスを分離する {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

`ResearchEditor` は `initialSource` を受け取ります。`onChange` コールバックは `ResearchSnapshot` を返します。正確な現在のソースを取得するには `getSource()` を呼び出してください。命令型の `ResearchEditorHandle.getSnapshot()` は、最後に配信されたトランザクションを含む同じ状態を読み取ります。別のエディションを読み込む際は React の key を置き換えるか、置き換える前に既存の下書きを明示的に調整してください。`readOnly` は contenteditable サーフェス自体の編集を無効にします。

登録済みの科学ウィジェットは、明示的な type/version エントリを使用します。ドキュメントが新しい実行可能ウィジェットを認可することはできません。サポートされていないソースブロックはそのまま保持され、ホストのウィジェットレジストリを変更しても下書きは破棄されません。

`KnowledgeGraph` は、安定したエンティティ ID とリレーション ID を持つ `KnowledgeGraphData` を受け取ります。リレーションには順序付きの入力・出力ポートがあり、任意のペア単位のエッジへと平坦化されることはありません。コンポーネントは投影前に参照を検証し、`visibleBudget` によって表示される近傍の上限を制限します。省略されたリレーションは明示的にカウントされます。ドラッグ操作は `onLayoutChange` を通じて視覚的な座標を変更するだけであり、ナレッジリレーション自体は変更しません。

エッジロールはまとめて計測・配置され、ノードの境界も避けつつ重ならないラベルボックスが生成されます。点線の引出線によって移動されたラベルとの関連付けが維持され、重複するロールが統合されることはありません。`edgeLabelGap` と `edgeLabelMaxWidth` で間隔と折り返しを設定します。全体表示（Fit-to-view）にはラベルの範囲も含まれます。線をクリックするとリレーションが選択され、ドラッグ操作は引き続き座標のみを変更します。グラフを展開すると全画面ダイアログが開き、そのアクセシブル名は表示されているグラフタイトル（`labels.title`）から取得されます。Escape キーを押すか折りたたむと、キーボードフォーカスがインラインの展開ボタン（`labels.expand` / `labels.collapse`）に戻ります。

永続化、権限、リビジョン選択、および証明チェックの責務はホスト側にあります。視覚的な選択状態や描画された数式は証明証明書ではありません。検証済みステータスや診断情報は、`renderDetails` や通常の Prism コンポーネントを通じてホストから提供してください。

## インプレースでの数式編集 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

インライン数式とディスプレイ数式はドキュメント内で直接開きます。数式をクリックするか、矢印キーで隣接するインライン数式に移動してください。`Ctrl/Command + Shift + M` でインライン数式を挿入できます。`Escape` または `Enter` でドキュメントに戻ります。`Shift + Enter` は引き続き MathLive 側で利用できます。境界の矢印キーで数式の外へ移動します。到達可能な隣接テキストがないディスプレイ数式では、終了時に編集可能な段落が 1 つ作成されます。数式の編集は、LaTeX ソースフィールドからの編集を含め、ドキュメントの元に戻す／やり直す（undo/redo）履歴に組み込まれます。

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

`math.labels` はホストコントロールをローカライズし、`math.locale` は MathLive のロケールを選択します。MathLive はドキュメント全体で共通のロケールと仮想キーボードを使用します。同一ページ上のエディターはアプリケーションのロケールを共有する必要があります。ホストは `math.options` を通じてマクロ、インラインショートカット、キーバインドを設定できます。これらは信頼済みの初期設定であり、差し替えるには入力コンポーネントを再マウントしてください。インポートされたドキュメントテキストから実行可能な設定が供給されることはありません。

`MathInput` は単独でも使用できます。制御された `value` と `onChange` を指定してください。`false` を返すと編集が同期的に拒否されます。`onExit` はフォーカスをホストに返し、`onHistory` は undo/redo をトランザクション履歴に委譲します。`readOnly`、ラベル、および値はリアクティブに保たれます。下書きの保存と競合解決の責務はホスト側にあります。

ビジュアルエンジンは [MathLive](https://mathlive.io/mathfield/guides/integration/) を採用しており、初回編集時に読み込まれます。フォントはローカルにバンドルされており、コンポーネントは CDN アセット、サウンドファイル、計算エンジンを読み込みません。MUI コントロールとキーボードのカラーは Prism テーマを継承します。サニタイザーは、アクティブなマークアップや外部リソースへの参照を除去しつつ、数式レイアウト、編集可能な入力シンク、およびローカルの SVG アイコンを保持します。ビジュアルエンジンの読み込みに失敗した場合でも、LaTeX ソースフィールドは引き続き使用できます。

未編集のブロックは改行コードを含め正確なソースを保持します。編集されたブロックは Markdown/LaTeX としてシリアライズされ、隣接する未編集ブロックはバイト単位で同一のまま維持されます。サポートされていない数式メタデータは、ソースを保持するブロックエディター内に留まります。空のビジュアルスロットは明示的に `\placeholder{}` として保存されます。構文エラーはそのソースとともに表示されたままになります。入力およびドキュメントの上限に達した場合、切り詰められた式を保存するのではなく変更をアトミックに拒否します。

これは記法編集（notation editing）のための機能です。数学的同値性の確立、証明の検証、または証明書の付与を行うものではなく、これらの操作はホストの検証サービスに属します。長さの上限は、任意の LaTeX や信頼済みのユーザー定義マクロに対する時間制限を保証するものではありません。

### ナレッジグラフの観測バッジ {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` と `KnowledgeRelation` は、オプションの `badges: readonly KnowledgeBadge[]` を受け取ります。各バッジには `label` と、オプションの MUI `tone`（`default`、`info`、`success`、`warning`、`error`）があります。キャンバスとインデックスは同じ折り返し対応の MUI チップを描画し、バッジテキストはインデックス検索の対象になります。観測情報の更新では、オブジェクト ID、選択状態、および接続構造（incidence structure）が保持されます。

バッジはホストから供給される観測情報です。Prism は色、リレーション、またはレイアウトの成功から証明の妥当性や依存関係の最新性を推論することはありません。たとえば `Judgment verified` と `Review dependencies` のように独立した側面は分離して保ち、インスペクター内でも正確な観測 ID を保持してください。

ネストされた近傍をナビゲートする際（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）、グラフ遷移をまたいでフォーカスと重複ポートの境界を予測可能に保つため、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

## 共同編集、下書き、レビューワークフロー {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) と組み合わせることで、`@omnitron-dev/prism/components/research-editor` はエンドツーエンドの共同編集および公開レビュープリミティブを提供します：

- **ライブ共同編集とオフライン下書き：** `CollaborativeResearchEditor` は `ResearchEditor` を `ResearchCollaboration` と `createNetronResearchTransport` でラップし、範囲編集、ピア選択状態（`ResearchPeerSelection`）、リビジョン履歴（`ResearchHistoryTransport`）、領域レベルの競合解決（`ResearchMergePlan`）をストリーミングしつつ、`openResearchDraft` と `listResearchDrafts` を介して永続的なオフライン下書きを保存します（同時セッションまたは失効したセッションでは `ResearchDraftConflictError` または `ResearchDraftRevokedError` を送出します）。
- **大規模な記事、テーブル、ビジュアル数式：** `createResearchArticle` / `createResearchArticleAsync` は、大規模な科学論文原稿をソース位置付きのページにインデックス化します（`ResearchArticle`、`ResearchComparison`、`createResearchQuoteMapper`）。一方 `ResearchEditor` は記事ページをまたいだ編集、TipTap でのテーブル構造の再編成、再インデックス時における数式下書きの保持をサポートします。
- **ディスカッション、提案、ワークフロー：** `ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow`、`ResearchNotifications` は、アンカー付きパッセージスレッド、`@` メンション、変更提案、および多段階の承認状態を Titan-Lumen RPC トランスポートに接続します。
- **レビュールート、分析、受信トレイ：** `ResearchRouteBuilder` は条件付きのネストされた承認ルートとレビュアーステージを編集します。`ResearchReviewDashboard` と `ResearchReviewInsights` はライブのレビュー期間をフィルタリングし、トレンドバーから該当ドキュメントへ移動して、認可された CSV/JSON レポート（`exportReviewOverview`）をエクスポートします。`ResearchNotificationCenter` と `ResearchInbox` は個人の受信トレイ項目を表示し、Netron 経由で既読確認を同期します。
