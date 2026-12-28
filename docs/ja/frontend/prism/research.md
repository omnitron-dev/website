---
sidebar_position: 12
id: "ja/frontend/prism/research"
slug: "/ja/docs/frontend/prism/research"
title: "研究ワークスペース"
description: "共有 MUI テーマを用いた科学文書、ブロック編集、型付きナレッジグラフです。"
locale: "ja"
canonicalId: "frontend/prism/research"
canonicalSha256: "c8ee27a7ccd5e363"
---

# 研究ワークスペース {#research-workspaces}

Prism は研究アプリケーション向けに独立して組み合わせ可能なコンポーネントを提供します：

| コンポーネント | インポート | 責務 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Markdown、数式、図、インデックス付き複数ページ記事、ページ分割比較、および正確なソースマップ付き引用（`createResearchArticle`、`createResearchQuoteMapper`）をレンダリングします |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Netron によるリアルタイム共同編集（`ResearchCollaboration`、`createNetronResearchTransport`）、永続的なオフライン下書き（`openResearchDraft`、`listResearchDrafts`）、リビジョン履歴、アンカー付きディスカッション、提案機能を備え、科学ブロック、表、およびビジュアル LaTeX 数式を編集します |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 条件付き多段階レビュールート（`createResearchRoute`、`researchRouteError`）の設計、レビュー分析とトレンドの確認（`exportReviewOverview`、`researchReviewMetrics`）、および個人用受信トレイ通知の管理を行います |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | フォーカスを保持するナビゲーションと上限付きポートを用いて、エンティティ、型付きリレーション、およびネストされた近傍を検査します |

各コンポーネントに対応する `styles.css` サブパスをインポートしてください。アプリケーションの Prism テーマ配下でこれらをレンダリングします。ボタン、検索フィールド、挿入ダイアログ、およびブロックメニューは MUI を使用しているため、アプリケーションのコンポーネントオーバーライドやロケール設定もワークスペース内に適用されます。

`parseResearchMarkdown` は、数式レンダラーを読み込むことなくインライン数式とブロック数式を認識します。明示的な `{#id}` 見出しアンカーと名前空間付き `#fragment` リンクを宣言するドキュメントをレンダリングする場合は、`ResearchDocument` または `parseResearchMarkdown` に `sourceProfile="docusaurus"` を渡してください（デフォルトの `'research'` プロファイルは見出しを文字どおりに扱います）。リーダーとエディターは Prism が宣言する KaTeX 依存関係を通じてレンダリングを行い、Markdown トークナイザーは Prism に同梱されています。利用者が別のレンダラーバージョンを上書きする必要はありません。図は元の幅まで中央揃えになり、狭い画面では水平スクロールする前に 75% まで縮小します。カスタムレンダラーでも `@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` と `useDiagramFontRevision(fontFamily)` を通じて同じサイジングを共有できます。

## 単一のビジュアルシステム {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

色は `theme.palette` から、エディターとグラフの角丸半径は `theme.shape.borderRadius` から取得されます。グローバルな `button` や `input` の CSS を追加するのではなく、[Prism テーマ](./theme.md)を通じてこれらを上書きしてください。科学コンポーネントでは、継承可能な 2 つの CSS 変数も公開しています：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

1 つ目は構造上の境界を制御します。2 つ目はキーボードフォーカスとエディターの挿入インジケーターを制御します。選択時はレイアウトを動かすことなく色のみが変化します。React Flow のノード、コントロール、エッジ、および検索可能なインデックスも同じパレットを継承します。ネイティブのキャンバスコントロールはグラフにスコープされたままとなります。

`className` と `sx` によりインスタンスごとの構成が可能です。グラフおよびエディターのラベルは設定可能であり、`labels` オブジェクトを渡してコントロールをローカライズできます。グラフの `renderDetails` スロットには、Prism をアプリケーションのバックエンドに結合することなく、アプリケーション固有のリビジョン情報や検証情報を含めることができます。

## ドキュメントとナレッジのセマンティクスを分離する {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

`ResearchEditor` は `initialSource` を受け取ります。`onChange` コールバックは `ResearchSnapshot` を渡し、`getSource()` を呼び出すことで正確な現在のソースを取得できます。命令型 API の `ResearchEditorHandle.getSnapshot()` も、最後に配信されたトランザクションを含めて同じ状態を読み取ります。別のエディションを読み込む際は React のキーを置き換えるか、置き換える前に既存の下書きを明示的に調整してください。`readOnly` は contenteditable サーフェス自体の編集を無効にします。

登録された科学ウィジェットは明示的な type/version エントリを使用します。ドキュメントが新しい実行可能ウィジェットを認可することはできません。サポートされていないソースブロックは保持されたままになり、ホストのウィジェットレジストリを変更しても下書きは破棄されません。

`KnowledgeGraph` は、安定したエンティティ ID とリレーション ID を持つ `KnowledgeGraphData` を受け取ります。リレーションには順序付けられた入力ポートと出力ポートがあり、任意のペアごとのエッジに平坦化されることはありません。このコンポーネントは投影前に参照を検証し、`visibleBudget` で表示される近傍を制限します。省略されたリレーションは明示的にカウントされます。ドラッグ操作は `onLayoutChange` を通じて視覚的な座標を変更しますが、ナレッジリレーション自体は変更しません。

エッジのロールはまとめて計測・配置され、ノード境界も回避しつつ互いに重ならないラベルボックスが使用されます。点線の引き出し線により移動されたラベルとの関連付けが維持され、重複するロールが統合されることはありません。間隔と折り返しは `edgeLabelGap` および `edgeLabelMaxWidth` で設定します。全体表示（Fit-to-view）にはラベルの範囲も含まれます。線をクリックするとリレーションが選択され、ドラッグ操作は引き続き座標のみを変更します。グラフを展開すると全画面ダイアログが開き、そのアクセシブルな名前は表示中のグラフタイトル（`labels.title`）から取得されます。Escape キーを押すか折りたたむと、キーボードフォーカスはインラインの展開ボタン（`labels.expand` / `labels.collapse`）に戻ります。

ホストが永続化、権限、リビジョン選択、および証明チェックを所有します。視覚的な選択やレンダリングされた数式は証明証明書ではありません。検証済みステータスや診断情報は、`renderDetails` および通常の Prism コンポーネントを通じてホストから提供してください。

## インプレースでの数式編集 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

インライン数式およびディスプレイ数式はドキュメント内で直接開きます。数式をクリックするか、矢印キーで隣接するインライン数式に入ります。`Ctrl/Command + Shift + M` でインライン数式を挿入します。`Escape` または `Enter` でドキュメントに戻り、`Shift + Enter` は MathLive 用にそのまま利用できます。境界での矢印キー操作により数式の外へ移動します。到達可能なテキストの隣接地を持たないディスプレイ数式は、終了時に編集可能な段落を 1 つ作成します。LaTeX ソースフィールドからの編集を含め、数式の編集はドキュメントの元に戻す／やり直し履歴に組み込まれます。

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

`math.labels` はホスト側のコントロールをローカライズし、`math.locale` は MathLive のロケールを選択します。MathLive はドキュメント全体で共通のロケールと仮想キーボードを使用します。同一ページ上のエディターはアプリケーションのロケールを共有する必要があります。ホストは `math.options` を通じてマクロ、インラインショートカット、およびキーバインディングを設定できます。これらは初期の信頼済み設定であり、置き換えるには入力コンポーネントを再マウントしてください。インポートされたドキュメントテキストから実行可能な設定が供給されることはありません。

`MathInput` は単独でも使用できます。制御された `value` と `onChange` を指定してください。`false` を返すと編集が同期的に拒否されます。`onExit` はフォーカスをホストに戻し、`onHistory` は元に戻す／やり直しをホストのトランザクション履歴に委譲します。`readOnly`、ラベル、および値はリアクティブなまま維持されます。下書きの保存と競合の解決はホストが所有します。

ビジュアルエンジンには [MathLive](https://mathlive.io/mathfield/guides/integration/) を採用しており、初回編集時に読み込まれます。フォントはローカルにバンドルされており、コンポーネントが CDN アセット、音声ファイル、または計算エンジンを読み込むことはありません。MUI コントロールとキーボードの色は Prism テーマを継承します。サニタイザーは、アクティブなマークアップや外部リソースへの参照を除去しつつ、数式レイアウト、編集可能な入力シンク、およびローカル SVG アイコンを保持します。ビジュアルエンジンの読み込みに失敗した場合でも、LaTeX ソースフィールドは引き続き使用できます。

手を加えていないブロックは、改行コードを含めて元のソースをそのまま保持します。編集されたブロックは Markdown/LaTeX としてシリアライズされ、隣接する未編集ブロックはバイト単位で同一のまま残ります。サポートされていない数式メタデータは、ソースを保持するブロックエディター内に留まります。空のビジュアルスロットは明示的に `\placeholder{}` として保存されます。構文エラーは元のソースとともに表示されたままになります。入力上限およびドキュメント上限を超えた場合は、切り詰められた式を保存するのではなく、変更をアトミックに拒否します。

これは記法編集機能です。数学的な同値性を確立したり、証明を検証したり、証明書を付与したりするものではありません。それらの操作はホストの検証サービスが担います。長さ制限は、任意の LaTeX や信頼されたユーザー定義マクロに対する実行時間の上限を保証するものではありません。

### ナレッジグラフの観測バッジ {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` と `KnowledgeRelation` はオプションの `badges: readonly KnowledgeBadge[]` を受け取ります。各バッジには `label` とオプションの MUI `tone`（`default`、`info`、`success`、`warning`、`error`）があります。キャンバスとインデックスは同じ折り返し可能な MUI チップをレンダリングし、バッジのテキストはインデックス検索の対象になります。観測を更新しても、オブジェクトの同一性、選択状態、および接続構造（incidence structure）は保持されます。

バッジはホストから提供される観測情報です。Prism は色、リレーション、またはレイアウトの成功から証明の妥当性や依存関係の最新性を推論することはありません。たとえば `Judgment verified` と `Review dependencies` のように独立した次元を分離して保ち、インスペクター内でも正確な観測 ID を維持してください。

ネストされた近傍（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を移動する際は、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用して、グラフ遷移全体でフォーカスと反復ポートの境界が予測可能に保たれるようにしてください。同じサブパスは、React の外部で上限付きビューの検証と投影を行うためのグラフモデルユーティリティ `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph`、および `defaultKnowledgeGraphLabels` もエクスポートしています。

## 共同編集、下書き、およびレビューワークフロー {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) と組み合わせることで、`@omnitron-dev/prism/components/research-editor` はエンドツーエンドの共同編集および公開レビューのためのプリミティブを提供します：

- **ライブ共同編集とオフライン下書き:** `CollaborativeResearchEditor` は `ResearchEditor` を `ResearchCollaboration` および `createNetronResearchTransport` でラップし、範囲編集、ピア選択（`ResearchPeerSelection`）、リビジョン履歴（`ResearchHistoryTransport`）、およびリージョンレベルの競合解決（`ResearchMergePlan`）をストリーミングします。同時に、`openResearchDraft` と `listResearchDrafts` を介して永続的なオフライン下書きを保存します（同時実行セッションや失効セッションでは `ResearchDraftConflictError` または `ResearchDraftRevokedError` が発生します）。
- **大規模な記事、表、およびビジュアル数式:** `createResearchArticle` / `createResearchArticleAsync` は大規模な科学原稿をソース位置情報付きのページ（`ResearchArticle`、`ResearchComparison`、`createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits`）にインデックス化します。一方で `ResearchEditor` は、記事ページをまたいだ編集、TipTap での表の再構成、および再インデックスをまたいだ数式下書きの保持をサポートします。
- **ディスカッション、提案、およびワークフロー:** `ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow`、および `ResearchNotifications` は、アンカー付きパッセージスレッド、`@` メンション、変更提案、および多段階承認ステータスを Titan-Lumen RPC トランスポートに接続します。
- **レビュールート、分析、および受信トレイ:** `ResearchRouteBuilder` は条件付きのネストされた承認ルートとレビュアーステージを編集します（`createResearchRoute`、`researchRouteError`）。`ResearchReviewDashboard` と `ResearchReviewInsights` はライブレビューウィンドウのフィルタリング、トレンドバーから一致するドキュメントへの移動、および認可された CSV/JSON レポートのエクスポート（`exportReviewOverview`、`researchReviewMetrics`）を行います。`ResearchNotificationCenter` と `ResearchInbox` は個人の受信トレイ項目を表示し、Netron 経由で既読レシートを同期します。

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
