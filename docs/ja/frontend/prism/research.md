---
sidebar_position: 12
id: "ja/frontend/prism/research"
slug: "/ja/docs/frontend/prism/research"
title: "研究ワークスペース"
description: "共通の MUI テーマを用いた科学ドキュメント、ブロック編集、および型付きナレッジグラフです。"
locale: "ja"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# 研究ワークスペース {#research-workspaces}

Prism は、研究アプリケーション向けに独立して合成可能なコンポーネントを提供します。

| コンポーネント | インポート | 責務 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Markdown、数式、スタンドアロンの Mermaid 図（`embeddedMedia="text"` による厳格なテキストフローチャート許可リスト）、インデックス付き複数ページ記事、ページ分割された比較ビュー（制御／非制御の変更ナビゲーションおよび `renderChangeActions` 付き）、および厳密にソースマップされた引用（`createResearchArticle`、`createResearchQuoteMapper`）をレンダリングします |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Netron によるライブ共同編集（`ResearchCollaboration`、`createNetronResearchTransport`）、永続的なオフライン下書き（`openResearchDraft`、`listResearchDrafts`）、リビジョン履歴、アンカー付きディスカッション、および提案機能を備え、科学ブロック、テーブル、および視覚的な LaTeX 数式を編集します |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 条件付きの多段階レビュールートの設計（`createResearchRoute`、`researchRouteError`）、レビューの分析および傾向の確認（`exportReviewOverview`、`researchReviewMetrics`）、ならびに個人用受信トレイの通知管理を行います |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | フォーカスを維持するナビゲーションと境界付きポートを用いて、エンティティ、型付きリレーション、およびネストされた近傍を検査します |

各コンポーネントに対応する `styles.css` サブパスをインポートし、アプリケーションの Prism テーマ配下でレンダリングしてください。ボタン、検索フィールド、挿入ダイアログ、およびブロックメニューは MUI を使用しているため、アプリケーションのコンポーネントオーバーライドやロケール設定もワークスペース内に適用されます。

`parseResearchMarkdown` は、数式レンダラーを読み込むことなくインライン数式およびブロック数式を認識します。明示的な `{#id}` 見出しアンカー、名前空間付きの `#fragment` リンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、外側のペアにコロンを追加したネストされたコールアウト、フラット化前に深度制限が適用されるリテラルの不一致オープナー、コード／数式／生 HTML 内の保持されたフェンス、および完全な HTML コメントまたは単純な対の `<div>` の直後のコールアウト。複雑な HTML ブロックには空行が必要であり、デフォルトの `'research'` プロファイルは見出しを文字通り扱います）を宣言するドキュメントをレンダリングする場合は、`ResearchDocument` または `parseResearchMarkdown` に `sourceProfile="docusaurus"` を渡してください。リーダーおよびエディターは Prism が宣言している KaTeX 依存関係を通じてレンダリングを行い、Markdown トークナイザーは Prism に同梱されています。利用側で別のレンダラーバージョンをオーバーライドする必要はありません。図は固有の幅まで中央に配置され、狭い画面では水平スクロールする前に 75% まで縮小されます。カスタムレンダラーでも、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` および `useDiagramFontRevision(fontFamily)` を使って同じサイズ設定を共有できます。

## 統一されたビジュアルシステム {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

カラーは `theme.palette` から、エディターおよびグラフの角丸半径は `theme.shape.borderRadius` から取得されます。グローバルな `button` や `input` の CSS を追加するのではなく、[Prism テーマ](./theme.md)を通じてこれらをオーバーライドしてください。科学コンポーネントは、継承される 2 つの CSS 変数も公開しています。

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

1 つ目は構造的な境界を制御します。2 つ目はキーボードフォーカスおよびエディターの挿入インジケーターを制御します。選択状態になるとレイアウトを動かすことなく色が変化します。React Flow のノード、コントロール、エッジ、および検索可能なインデックスも同じパレットを継承します。ネイティブのキャンバスコントロールはグラフのスコープ内に留まります。

`className` および `sx` により、インスタンスごとの合成が可能です。グラフとエディターのラベルは設定可能であり、コントロールをローカライズするには `labels` オブジェクトを渡します。グラフの `renderDetails` スロットには、Prism をそのアプリケーションのバックエンドに結合させることなく、アプリケーション固有のリビジョン情報や検証情報を含めることができます。

## ドキュメントとナレッジのセマンティクスを分離する {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

`ResearchEditor` は `initialSource` を受け取ります。その `onChange` コールバックは `ResearchSnapshot` を渡し、`getSource()` を呼び出すと現在の正確なソースを取得できます。命令型 API である `ResearchEditorHandle.getSnapshot()` も、最後に配信されたトランザクションを含めて同じ状態を読み取ります。ProseMirror フィルターがドキュメント、ブロックソース、またはリンク編集トランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力内容を保持したまま編集ダイアログを開いた状態にします。別のエディションを読み込む際は React の key を置き換えるか、置き換える前に既存の下書きを明示的に調整してください。`readOnly` は contenteditable サーフェス自体の編集を無効にします。

登録済みの科学ウィジェットは、明示的な型／バージョンエントリを使用します。ドキュメント側から新しい実行可能ウィジェットを認可することはできません。サポートされていないソースブロックはそのまま保持され、ホストのウィジェットレジストリを変更しても下書きは破棄されません。

`KnowledgeGraph` は、安定したエンティティおよびリレーションの識別子を持つ `KnowledgeGraphData` を受け取ります。リレーションは順序付けられた入力／出力ポートを持ち、任意のペアワイズエッジへとフラット化されることはありません。このコンポーネントは投影前に参照を検証し、`visibleBudget` によって表示される近傍の範囲を制限します。省略されたリレーションは明示的にカウントされます。ドラッグ操作は `onLayoutChange` を通じて視覚的な座標のみを変更し、ナレッジのリレーション自体は変更しません。

エッジロールはまとめて計測および配置され、ノードの境界も避けながら重ならないラベルボックスとして表示されます。位置がずれたラベルとの関連付けは点線の引出線で維持され、重複するロールが統合されることはありません。間隔と折り返しは `edgeLabelGap` および `edgeLabelMaxWidth` で設定します。全体表示（Fit-to-view）にはラベルの領域も含まれます。線をクリックするとリレーションが選択され、ドラッグ操作では引き続き座標のみが変更されます。グラフを展開すると全画面ダイアログが開き、そのアクセシブルネームは表示中のグラフタイトル（`labels.title`）から取得されます。また、Escape キーを押すか折りたたみ操作を行うと、キーボードフォーカスはインラインの展開ボタン（`labels.expand` / `labels.collapse`）に戻ります。

永続化、権限管理、リビジョン選択、および証明チェックはホスト側が所有します。視覚的な選択状態やレンダリングされた数式は証明の証明書ではありません。検証済みステータスや診断情報は、`renderDetails` および通常の Prism コンポーネントを通じてホストから提供してください。

## インプレースでの数式編集 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

インライン数式およびディスプレイ数式はドキュメント内で開きます。数式をクリックするか、隣接するインライン数式に矢印キーで移動してください。`Ctrl/Command + Shift + M` でインライン数式を挿入します。`Escape` または `Enter` でドキュメントに戻り、`Shift + Enter` は MathLive 用として引き続き利用できます。境界での矢印キー操作により数式から外へ移動します。到達可能な隣接テキストがないディスプレイ数式は、終了時に編集可能な段落を 1 つ作成します。数式の編集は、LaTeX ソースフィールドでの編集を含め、ドキュメントの元に戻す／やり直し履歴に記録されます。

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

`math.labels` はホストコントロールをローカライズし、`math.locale` は MathLive のロケールを選択します。MathLive はドキュメント全体で単一のロケールと仮想キーボードを使用するため、同じページ上のエディターはアプリケーションのロケールを共有する必要があります。ホストは `math.options` を通じてマクロ、インラインショートカット、およびキーバインドを設定できます。これらは信頼された初期設定であるため、置き換える場合は入力コンポーネントを再マウントしてください。インポートされたドキュメントテキストが実行可能な設定を提供することはありません。

`MathInput` は単独でも使用できます。制御された `value` と `onChange` を指定し、`false` を返すと編集が同期的に拒否されます。`onExit` はフォーカスをホストに戻し、`onHistory` は元に戻す／やり直しをホストのトランザクション履歴に委譲します。`readOnly`、ラベル、および値はリアクティブに保たれます。下書きの保存と競合解決はホスト側が担当します。

ビジュアルエンジンには初回編集時に読み込まれる [MathLive](https://mathlive.io/mathfield/guides/integration/) を使用しています。フォントはローカルにバンドルされており、コンポーネントが CDN アセット、音声ファイル、または計算エンジンを読み込むことはありません。MUI コントロールとキーボードのカラーは Prism テーマを継承します。サニタイザーは、アクティブなマークアップや外部リソースへの参照を除去しつつ、数式レイアウト、編集可能な入力シンク、およびローカル SVG アイコンを保持します。ビジュアルエンジンの読み込みに失敗した場合でも、LaTeX ソースフィールドは引き続き使用できます。

編集されていないブロックは、改行コードを含めて元のソースをそのまま保持します。編集されたブロックは Markdown/LaTeX としてシリアライズされ、隣接する未編集のブロックはバイト単位で同一のまま維持されます。サポートされていない数式メタデータはソース保持型のブロックエディターに留まります。空のビジュアルスロットは明示的に `\placeholder{}` として保存されます。構文エラーは元のソースとともに表示されたままになります。入力およびドキュメントの上限に達した場合は、途中で切り詰められた式を保存するのではなく、変更をアトミックに拒否します。

これは数式記法の編集機能であり、数学的同値性の証明、証明の検証、または証明書の付与を行うものではありません。これらの処理はホストの検証サービスが担います。長さ制限は、任意の LaTeX や信頼されたユーザー定義マクロに対する処理時間の上限を保証するものではありません。

### ナレッジグラフの観測バッジ {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` および `KnowledgeRelation` は、オプションの `badges: readonly KnowledgeBadge[]` を受け取ります。各バッジには `label` と、オプションの MUI `tone`（`default`、`info`、`success`、`warning`、`error`）が含まれます。キャンバスとインデックスは同じ折り返し可能な MUI チップをレンダリングし、バッジのテキストはインデックス検索の対象になります。観測情報を更新しても、オブジェクトの識別子、選択状態、および接続構造（incidence structure）は保持されます。

バッジはホストから提供される観測情報です。Prism は、色、リレーション、またはレイアウトの成功から証明の妥当性や依存関係の最新性を推論することはありません。たとえば `Judgment verified` と `Review dependencies` のように独立した次元は分離したままにし、インスペクター内でも正確な観測 ID を保持してください。

ネストされた近傍（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を移動する際は、グラフの遷移全体でフォーカスと反復ポートの境界を予測可能に保つため、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。同じサブパスからは、React 外部で境界付きビューの検証および投影を行うためのグラフモデルユーティリティ `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph`、および `defaultKnowledgeGraphLabels` もエクスポートされています。

## 共同編集、下書き、レビューワークフロー {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) と組み合わせることで、
`@omnitron-dev/prism/components/research-editor` はエンドツーエンドの
共同編集および公開レビュー用のプリミティブを提供します。

- **ライブ共同編集とオフライン下書き:** `CollaborativeResearchEditor` は
  `ResearchEditor` を `ResearchCollaboration` および
  `createNetronResearchTransport` でラップし、範囲編集、ピアの選択状態
  （`ResearchPeerSelection`）、リビジョン履歴（`ResearchHistoryTransport`）、および
  領域レベルの競合解決（`ResearchMergePlan`）をストリーミング配信しつつ、
  `openResearchDraft` と `listResearchDrafts` を介して永続的なオフライン下書きを保存します
  （同時セッションや取り消されたセッションでは `ResearchDraftConflictError` または
  `ResearchDraftRevokedError` が発生します）。
- **大規模な論文、図表、比較、数式の視覚的編集:** `createResearchArticle` /
  `createResearchArticleAsync` は大規模な科学論文原稿をソース位置付きのページに
  インデックス化します（`ResearchArticle`、`initialChangeIndex`、制御された
  `changeIndex` / `onChangeIndexChange(index, change)` および
  `renderChangeActions(change, index)` をサポートする `ResearchComparison`、
  Mermaid の読み込み前は厳格なテキストのみのフローチャートを許可しつつ Mermaid 以外の
  エンジンをソースブロックとして維持する `embeddedMedia?: 'inline' | 'text'` を備えた
  スタンドアロンの `ResearchDiagram`、`createResearchQuoteMapper`、
  `researchArticleLimits`、`researchLimits` を含みます。`createResearchArticleAsync` に
  `signal` が渡された場合は、最初の同期パースの前にマイクロタスクを譲ることで
  同一ターン内で置き換えられた編集の処理をスキップし、中断時には直ちにタイマーをクリアします）。
  一方で `ResearchEditor` は、論文ページをまたいだ編集、TipTap でのテーブル構造変更、
  および再インデックス化をまたいだ数式下書きの保持をサポートします。
- **ディスカッション、提案、ワークフロー（設定／トランスポート型）:**
  TypeScript インターフェース `ResearchDiscussions`、`ResearchSuggestions`、
  `ResearchWorkflow`、および `ResearchNotifications`（`CollaborativeResearchEditor` に
  props として渡される型専用エクスポート）は、アンカー付きの本文スレッド、
  `@` メンション、変更提案、および多段階の承認状態を Titan-Lumen
  RPC トランスポートに接続します。
- **レビュールート、分析、受信トレイ:** `ResearchRouteBuilder` は条件付きの
  ネストされた承認ルートとレビュアーステージを編集します（`createResearchRoute`、
  `researchRouteError`）。`ResearchReviewDashboard` と `ResearchReviewInsights` は
  ライブのレビューウィンドウをフィルタリングし（アクセスあたりの同時ページ読み込みを
  最大 2 件に制限し、後続のリフレッシュを統合します）、トレンドバーから該当ドキュメントへ
  遷移して認可された CSV/JSON レポートをエクスポートします（`exportReviewOverview`、
  `researchReviewMetrics`）。`ResearchNotificationCenter` と `ResearchInbox` は
  個人の受信トレイ項目を表示し、Netron 経由で既読確認を同期します。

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
