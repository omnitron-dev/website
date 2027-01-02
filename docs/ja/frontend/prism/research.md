---
sidebar_position: 12
id: "ja/frontend/prism/research"
slug: "/ja/docs/frontend/prism/research"
title: "研究ワークスペース"
description: "共有の MUI テーマを用いた科学文書、ブロック編集、および型付きナレッジグラフです。"
locale: "ja"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# 研究ワークスペース {#research-workspaces}

Prism は、研究アプリケーション向けに独立して組み合わせ可能なコンポーネントを提供します。

| コンポーネント | インポート | 責務 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Markdown、数式、スタンドアロン Mermaid 図（`embeddedMedia="text"` の厳格なテキストフローチャート許可リスト）、インデックス付き複数ページ記事、ページ分割比較（制御／非制御の変更ナビゲーションおよび `renderChangeActions` 付き）、ならびに正確なソースマッピング済み引用（`createResearchArticle`、`createResearchQuoteMapper`）を描画します |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Netron によるライブ共同編集（`ResearchCollaboration`、`createNetronResearchTransport`）、永続的なオフライン下書き（`openResearchDraft`、`listResearchDrafts`）、リビジョン履歴、アンカー付きディスカッションおよび提案機能を備え、科学ブロック、表、ビジュアル LaTeX 数式を編集します |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | 条件付き多段階レビュールートの設計（`createResearchRoute`、`researchRouteError`）、レビュー分析と傾向の検査（`exportReviewOverview`、`researchReviewMetrics`）、および非 UI の `ResearchInbox` コントローラー（`new ResearchInbox(transport)`）で駆動される個人受信トレイ通知の描画を行います |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | フォーカスを保持するナビゲーションと境界付きポートを用いて、エンティティ、型付きリレーション、およびネストされた近傍を検査します |

各コンポーネントに対応する `styles.css` サブパスをインポートし、アプリケーションの Prism テーマ配下で描画してください。ボタン、検索フィールド、挿入ダイアログ、ブロックメニューは MUI を使用しているため、アプリケーションのコンポーネントオーバーライドやロケール設定もワークスペース内に適用されます。

`parseResearchMarkdown` は、数式レンダラーを読み込むことなくインライン数式およびブロック数式を認識します。明示的な `{#id}` 見出しアンカー、名前空間付き `#fragment` リンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、外側のペアにコロンを追加したネストされたコールアウト、フラット化前に深度制限が適用されるリテラルの不一致開始タグ、コード／数式／生 HTML 内でそのまま維持されるフェンス、および完全な HTML コメントまたは単純な対の `<div>` の直後に続くコールアウト。なお複雑な HTML ブロックでは空行が必要であり、デフォルトの `'research'` プロファイルは見出しを文字通り扱います）を宣言したドキュメントを描画する場合は、`ResearchDocument` または `parseResearchMarkdown` に `sourceProfile="docusaurus"` を渡してください。リーダーとエディターは Prism で宣言された KaTeX 依存関係を通じて描画され、Markdown トークナイザーは Prism に同梱されています。利用側で別のレンダラーバージョンをオーバーライドする必要はありません。図は自然な幅まで中央揃えで表示され、狭い画面では横スクロールする前に 75% まで縮小されます。カスタムレンダラーは `@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` および `useDiagramFontRevision(fontFamily)` を使って同じサイジングを共有できます。

## 統一されたビジュアルシステム {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

カラーは `theme.palette` から取得され、エディターとグラフの角丸半径は `theme.shape.borderRadius` から取得されます。グローバルな `button` や `input` の CSS を追加するのではなく、[Prism テーマ](./theme.md)を通じてこれらをオーバーライドしてください。また、科学コンポーネントは次の 2 つの継承される CSS 変数を公開しています。

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

1 つ目は構造上の境界を制御します。2 つ目はキーボードフォーカスとエディターの挿入インジケーターを制御します。選択状態になると、レイアウトを動かすことなくカラーが変化します。React Flow のノード、コントロール、エッジ、および検索可能なインデックスも同じパレットを継承します。ネイティブのキャンバスコントロールはグラフのスコープ内に留まります。

`className` と `sx` により、インスタンスごとの構成が可能です。グラフおよびエディターのラベルは設定可能であり、`labels` オブジェクトを渡すことでコントロールをローカライズできます。グラフの `renderDetails` スロットには、Prism をアプリケーションのバックエンドに結合させることなく、アプリケーション固有のリビジョン情報や検証情報を含めることができます。

## ドキュメントとナレッジのセマンティクスを分離する {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

`ResearchEditor` は `initialSource` を受け取ります。`onChange` コールバックは `ResearchSnapshot` を渡し、`getSource()` を呼び出すことで現在の正確なソースを取得できます。命令型メソッドの `ResearchEditorHandle.getSnapshot()` は、最後に配信されたトランザクションを含む同じ状態を読み取ります。ProseMirror フィルターがドキュメント、ブロックソース、またはリンク編集のトランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力を保持したまま編集ダイアログを開いた状態にします。別のエディションを読み込む際は React の key を置き換えるか、置き換える前に既存の下書きを明示的に調整してください。`readOnly` は contenteditable サーフェス自体の編集を無効にします。

登録済みの科学ウィジェットは、明示的な型／バージョンエントリを使用します。ドキュメント側から新しい実行可能ウィジェットを認可することはできません。未対応のソースブロックはそのまま保持され、ホストのウィジェットレジストリを変更しても下書きは破棄されません。

`KnowledgeGraph` は、安定したエンティティおよびリレーションの識別子を持つ `KnowledgeGraphData` を受け取ります。リレーションは順序付けられた入力／出力ポートを持っており、任意のペアワイズエッジへと平坦化されることはありません。コンポーネントは投影前に参照を検証し、`visibleBudget` を用いて表示される近傍の範囲を制限します。省略されたリレーションは明示的にカウントされます。ドラッグ操作は `onLayoutChange` を通じて視覚的な座標を変更しますが、ナレッジリレーション自体を変更することはありません。

エッジロールはまとめて計測および配置され、ノードの境界も避けながら重ならないラベルボックスとしてレイアウトされます。位置がずらされたラベルとの関連付けは点線の引き出し線で保持され、重複するロールが統合されることはありません。`edgeLabelGap` と `edgeLabelMaxWidth` で間隔と折り返しを設定できます。Fit-to-view（全体表示）にはラベルの範囲も含まれます。線をクリックするとリレーションが選択され、ドラッグ操作では引き続き座標のみが変更されます。グラフを展開すると全画面ダイアログが開き、そのアクセシブル名は表示されているグラフタイトル（`labels.title`）から取得されます。Escape キーを押すか折りたたむ（Collapse）操作を行うと、キーボードフォーカスはインラインの展開ボタン（`labels.expand` / `labels.collapse`）に戻ります。

永続化、権限、リビジョン選択、および証明チェックはホスト側が担います。視覚的な選択状態や描画された数式は証明証書ではありません。検証済みステータスや診断情報は、`renderDetails` および通常の Prism コンポーネントを通じてホストから提供してください。

## インプレースでの数式編集 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

インライン数式およびディスプレイ数式はドキュメント内で開きます。数式をクリックするか、隣接するインライン数式に矢印キーで移動してください。`Ctrl/Command + Shift + M` でインライン数式を挿入します。`Escape` または `Enter` でドキュメントに戻り、`Shift + Enter` は引き続き MathLive 用に利用できます。境界での矢印キー操作により数式の外へ移動します。到達可能なテキストの隣接要素がないディスプレイ数式は、終了時に編集可能な段落を 1 つ作成します。数式の編集は、LaTeX ソースフィールドからの編集を含め、ドキュメントの元に戻す／やり直し履歴に組み込まれます。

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

`math.labels` はホストコントロールをローカライズし、`math.locale` は MathLive のロケールを選択します。MathLive はドキュメント全体で共通のロケールと仮想キーボードを使用するため、同じページ上のエディターはアプリケーションのロケールを共有する必要があります。ホストは `math.options` を通じてマクロ、インラインショートカット、およびキーバインドを設定できます。これらは信頼された初期設定であるため、置き換える場合は入力コンポーネントを再マウントしてください。インポートされたドキュメントテキストが実行可能な設定を提供することはありません。

`MathInput` は単独で使用することもできます。制御された `value` と `onChange` を指定し、`false` を返すと編集が同期的に拒否されます。`onExit` はフォーカスをホストに返し、`onHistory` は元に戻す／やり直しをホストのトランザクション履歴に委譲します。`readOnly`、ラベル、および値はリアクティブに保たれます。下書きの保存と競合解決はホスト側が担います。

ビジュアルエンジンには [MathLive](https://mathlive.io/mathfield/guides/integration/) を採用しており、初回編集時に読み込まれます。フォントはローカルにバンドルされており、コンポーネントは CDN アセット、音声ファイル、計算エンジンを読み込みません。MUI コントロールとキーボードのカラーは Prism テーマを継承します。サニタイザーは、アクティブなマークアップや外部リソースへの参照を除去しつつ、数式レイアウト、編集可能な入力シンク、およびローカルの SVG アイコンを保持します。ビジュアルエンジンの読み込みに失敗した場合でも、LaTeX ソースフィールドは引き続き使用できます。

変更されていないブロックは、改行コードを含め元のソースをそのまま保持します。編集されたブロックは Markdown/LaTeX としてシリアライズされ、隣接する未編集のブロックはバイト単位で同一のまま維持されます。未対応の数式メタデータは、ソースを保持するブロックエディター内に留まります。空のビジュアルスロットは明示的に `\placeholder{}` として保存されます。構文エラーはソースとともに表示されたままになります。入力およびドキュメントの上限に達した場合は、切り詰められた式を保存するのではなく、変更をアトミックに拒否します。

これはあくまで記法の編集であり、数学的な同値性の確立、証明の検証、または証書の付与を行うものではありません。これらの操作はホストの検証サービスの責務です。また、文字数制限は任意の LaTeX や信頼されたユーザー定義マクロに対する実行時間の上限を保証するものではありません。

### ナレッジグラフにおける観測バッジ {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` および `KnowledgeRelation` は、オプションの `badges: readonly KnowledgeBadge[]` を受け取ります。各バッジには `label` と、オプションの MUI `tone`（`default`、`info`、`success`、`warning`、`error`）があります。キャンバスとインデックスは同じ折り返し可能な MUI チップを描画し、バッジのテキストもインデックス検索の対象になります。観測情報の更新を行っても、オブジェクトの識別子、選択状態、および接続構造（incidence structure）は保持されます。

バッジはホストから提供される観測情報です。Prism は色、リレーション、またはレイアウトの成功から証明の妥当性や依存関係の最新性を推論することはありません。たとえば `Judgment verified` と `Review dependencies` のように独立した観点を分離して保持し、インスペクターでは正確な観測識別子を維持してください。

ネストされた近傍（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を移動する際は、グラフ遷移を通じてフォーカスと重複ポートの境界が予測可能に保たれるよう、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。同じサブパスからは、React 外部で境界付きビューを検証・投影するためのグラフモデルユーティリティ `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph`、および `defaultKnowledgeGraphLabels` もエクスポートされています。

## 共同編集、下書き、レビューワークフロー {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) と組み合わせることで、
`@omnitron-dev/prism/components/research-editor` はエンドツーエンドの
共同編集および公開レビューのためのプリミティブを提供します：

- **ライブ共同編集とオフライン下書き：** `CollaborativeResearchEditor` は
  `ResearchEditor` を `ResearchCollaboration` と
  `createNetronResearchTransport` でラップし、範囲編集、ピア選択
  （`ResearchPeerSelection`）、リビジョン履歴（`ResearchHistoryTransport`）、
  領域レベルの競合解決（`ResearchMergePlan`）をストリーミングしながら、
  `openResearchDraft` および `listResearchDrafts` を介して耐久性のある
  オフライン下書きを永続化します（同時セッションまたは失効済みセッションでは
  `ResearchDraftConflictError` または `ResearchDraftRevokedError` を送出します）。
- **大規模な論文、図表、比較、ビジュアル数式：** `createResearchArticle` /
  `createResearchArticleAsync` は大規模な科学原稿をソース位置情報付きページに
  インデックス化します（`ResearchArticle`、`ResearchComparison` —
  `initialChangeIndex`、制御された `changeIndex` / `onChangeIndexChange(index, change)`、
  および `renderChangeActions(change, index)` をサポート — Mermaid を読み込む前に
  厳格なテキストのみのフローチャートを可能にしつつ非 Mermaid エンジンをソースブロックとして
  維持する `embeddedMedia?: 'inline' | 'text'` を備えたスタンドアロン `ResearchDiagram`、
  `createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits`；
  `createResearchArticleAsync` に `signal` が渡された場合は最初の同期パースの前に
  マイクロタスクを譲ることで同じターンで置き換えられた編集の処理をスキップし、
  中断時にはタイマーを即座にクリアします）。一方、`ResearchEditor` は論文ページを
  またいだ編集、TipTap でのテーブル再構成、および再インデックス化をまたぐ数式ドラフトの
  保持をサポートします。
- **ディスカッション、提案、ワークフロー（設定／トランスポート型）：** TypeScript
  インターフェースの `ResearchDiscussions`、`ResearchSuggestions`、
  `ResearchWorkflow`、`ResearchNotifications`（`CollaborativeResearchEditor` に
  props として渡される型専用エクスポート）は、アンカー付きパッセージスレッド、
  `@`-メンション、変更提案、および多段階承認ステートを Titan-Lumen RPC
  トランスポートに接続します。
- **レビュールート、分析、受信トレイ：** `ResearchRouteBuilder` は条件付きの
  ネストされた承認ルートとレビュアーステージを編集します（`createResearchRoute`、
  `researchRouteError`）。`ResearchReviewDashboard` と `ResearchReviewInsights` は
  ライブレビューウィンドウのフィルタリング（1 回の訪問あたり同時ページ読み込み数を最大 2 件に
  制限し、後続のリフレッシュを統合します）、トレンドバーから該当ドキュメントへの遷移、
  および認可された CSV/JSON レポートのエクスポート（`exportReviewOverview`、
  `researchReviewMetrics`）を行います。`<ResearchNotificationCenter inbox={...} />` は、
  Netron 経由で既読通知を同期する非 UI の `ResearchInbox` コントローラークラス
  （`new ResearchInbox(transport)`）によって駆動される個人用受信トレイ項目を描画します。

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
