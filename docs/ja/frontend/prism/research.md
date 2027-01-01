---
sidebar_position: 12
id: "ja/frontend/prism/research"
slug: "/ja/docs/frontend/prism/research"
title: "リサーチワークスペース"
description: "共通の MUI テーマを用いた科学ドキュメント、ブロック編集、および型付きナレッジグラフです。"
locale: "ja"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# リサーチワークスペース {#research-workspaces}

Prism は、リサーチアプリケーション向けに独立して組み合わせ可能なコンポーネントを提供します。

| コンポーネント | インポート | 責務 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Markdown、数式、スタンドアロン Mermaid 図（`embeddedMedia="text"` による厳格なテキストフローチャート許可リスト）、インデックス付き複数ページ記事、ページ分割された比較（制御／非制御の変更ナビゲーションおよび `renderChangeActions` 付き）、および正確なソースマップ済み引用（`createResearchArticle`、`createResearchQuoteMapper`）を描画します |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Netron によるリアルタイム共同編集（`ResearchCollaboration`、`createNetronResearchTransport`）、永続的なオフライン下書き（`openResearchDraft`、`listResearchDrafts`）、リビジョン履歴、アンカー付きディスカッション、および提案機能を備え、科学ブロック、表、ビジュアル LaTeX 数式を編集します |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 条件付きマルチステージレビュールートの設計（`createResearchRoute`、`researchRouteError`）、レビュー分析および傾向の検証（`exportReviewOverview`、`researchReviewMetrics`）、個人受信トレイの通知管理を行います |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | フォーカスを保持するナビゲーションと境界付きポートを用いて、エンティティ、型付きリレーション、およびネストされた近傍を検査します |

各コンポーネントに対応する `styles.css` サブパスをインポートし、アプリケーションの Prism テーマ配下で描画してください。ボタン、検索フィールド、挿入ダイアログ、ブロックメニューには MUI が使用されているため、アプリケーションのコンポーネントオーバーライドやロケール設定もワークスペース内に適用されます。

`parseResearchMarkdown` は、数式レンダラーを読み込むことなくインライン数式およびブロック数式を認識します。明示的な `{#id}` 見出しアンカー、名前空間付き `#fragment` リンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、外側のペアにコロンを追加することによるネストされたコールアウト、フラット化前に深度制限が適用されるリテラルな未対応開始記号、コード／数式／生 HTML 内で保持されるフェンス、および完全な HTML コメントまたは単純な対になった `<div>` の直後に続くコールアウト。複雑な HTML ブロックには空行が必要であり、デフォルトの `'research'` プロファイルは見出しをリテラルとして扱います）を宣言するドキュメントを描画する場合は、`ResearchDocument` または `parseResearchMarkdown` に `sourceProfile="docusaurus"` を渡してください。リーダーとエディターは Prism が宣言する KaTeX 依存関係を通じて描画され、Markdown トークナイザーは Prism に同梱されています。利用側で別のレンダラーバージョンをオーバーライドする必要はありません。図は本来の幅まで中央揃えで表示され、狭い画面では 75% まで縮小された後に横スクロールします。カスタムレンダラーでも、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` および `useDiagramFontRevision(fontFamily)` を通じて同じサイズ設定を共有できます。

## 統一されたビジュアルシステム {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

色は `theme.palette` から取得され、エディターとグラフの角丸は `theme.shape.borderRadius` から取得されます。グローバルな `button` や `input` の CSS を追加するのではなく、[Prism テーマ](./theme.md)を通じてこれらをオーバーライドしてください。科学系コンポーネントは、継承可能な 2 つの CSS 変数も公開しています。

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

1 つ目は構造上の境界を制御し、2 つ目はキーボードフォーカスとエディターの挿入インジケーターを制御します。選択状態になるとレイアウトを動かすことなく色が変化します。React Flow のノード、コントロール、エッジ、および検索可能なインデックスも同じパレットを継承します。ネイティブのキャンバスコントロールのスコープはグラフ内に限定されたままとなります。

`className` と `sx` によりインスタンス単位の合成が可能です。グラフやエディターのラベルは設定可能であり、`labels` オブジェクトを渡すことでコントロールをローカライズできます。グラフの `renderDetails` スロットには、Prism をそのアプリケーションのバックエンドに結合させることなく、アプリケーション固有のリビジョン情報や検証情報を含めることができます。

## ドキュメントとナレッジのセマンティクスを分離する {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

`ResearchEditor` は `initialSource` を受け取ります。`onChange` コールバックは `ResearchSnapshot` を配信し、`getSource()` を呼び出すことで現在の正確なソースを取得できます。命令型メソッド `ResearchEditorHandle.getSnapshot()` は、最後に配信されたトランザクションを含む同じ状態を読み取ります。ProseMirror フィルターがドキュメント、ブロックソース、またはリンク編集のトランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力を保持したまま編集ダイアログを開いた状態に保ちます。別の版を読み込む際は React の key を置き換えるか、置き換える前に既存の下書きを明示的に調整してください。`readOnly` は contenteditable サーフェス自体の編集を無効化します。

登録済みの科学ウィジェットは、明示的な type/version エントリを使用します。ドキュメントから新しい実行可能ウィジェットを認可することはできません。サポートされていないソースブロックはそのまま保持され、ホストのウィジェットレジストリを変更しても下書きは破棄されません。

`KnowledgeGraph` は、安定したエンティティ ID およびリレーション ID を持つ `KnowledgeGraphData` を受け取ります。リレーションは順序付きの入出力ポートを持ち、任意のペアワイズエッジへとフラット化されることはありません。このコンポーネントは投影前に参照を検証し、`visibleBudget` によって表示される近傍を制限します。省略されたリレーションは明示的にカウントされます。ドラッグ操作は `onLayoutChange` を通じて視覚的な座標を変更しますが、ナレッジリレーション自体を変更することはありません。

エッジのロールはまとめて計測・配置され、ノードの境界も避けながら互いに重ならないラベルボックスが配置されます。点線の引き出し線により、離れた位置に配置されたラベルとの関連付けが維持され、重複するロールがマージされることはありません。`edgeLabelGap` と `edgeLabelMaxWidth` で間隔と折り返しを設定します。全体表示（Fit-to-view）にはラベルの範囲も含まれます。線をクリックするとリレーションが選択され、ドラッグ操作では引き続き座標のみが変更されます。グラフを展開するとフルスクリーンダイアログが開き、そのアクセシブル名は表示されているグラフタイトル（`labels.title`）から取得されます。Escape キーを押すか折りたたむと、インラインの展開ボタン（`labels.expand` / `labels.collapse`）にキーボードフォーカスが戻ります。

永続化、権限、リビジョン選択、および証明検証はホスト側が担います。視覚的な選択や描画された数式は証明証明書ではありません。検証済みステータスと診断情報は、`renderDetails` や通常の Prism コンポーネントを通じてホストから提供してください。

## インプレースでの数式編集 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

インライン数式とディスプレイ数式はドキュメント内で直接開きます。数式をクリックするか、矢印キーで隣接するインライン数式に移動してください。`Ctrl/Command + Shift + M` でインライン数式を挿入します。`Escape` または `Enter` でドキュメントに戻り、`Shift + Enter` は MathLive 側で引き続き利用できます。境界の矢印キーで数式の外へ移動します。到達可能な隣接テキストを持たないディスプレイ数式では、終了時に編集可能な段落が 1 つ作成されます。LaTeX ソースフィールドからの編集を含め、数式の編集はドキュメントの元に戻す／やり直し履歴に組み込まれます。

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

`math.labels` はホストコントロールをローカライズし、`math.locale` は MathLive のロケールを選択します。MathLive はドキュメント全体で共通のロケールと仮想キーボードを使用します。同一ページ上のエディターはアプリケーションのロケールを共有する必要があります。ホストは `math.options` を通じてマクロ、インラインショートカット、およびキーバインドを設定できます。これらは信頼された初期設定であるため、置き換える場合は入力コンポーネントを再マウントしてください。インポートされたドキュメントテキストから実行可能な設定が供給されることはありません。

`MathInput` は単独でも使用できます。制御された `value` と `onChange` を指定してください。`onChange` から `false` を返すと、その編集は同期的に拒否されます。`onExit` はフォーカスをホストに返し、`onHistory` は元に戻す／やり直しをホストのトランザクション履歴に委譲します。`readOnly`、ラベル、および値はリアクティブに保たれます。下書きの保存と競合解決はホスト側が担います。

ビジュアルエンジンには [MathLive](https://mathlive.io/mathfield/guides/integration/) が採用されており、初回編集時に読み込まれます。フォントはローカルにバンドルされており、このコンポーネントが CDN アセット、サウンドファイル、または計算エンジンを読み込むことはありません。MUI コントロールとキーボードの色は Prism テーマを継承します。サニタイザーは、アクティブなマークアップや外部リソース参照を除去しつつ、数式レイアウト、編集可能な入力シンク、およびローカル SVG アイコンを保持します。ビジュアルエンジンの読み込みに失敗した場合でも、LaTeX ソースフィールドは引き続き利用できます。

未編集のブロックは、改行コードを含めて元のソースをそのまま保持します。編集されたブロックは Markdown/LaTeX としてシリアライズされ、隣接する未編集のブロックはバイト単位で同一のまま保たれます。サポートされていない数式メタデータは、ソースを保持するブロックエディター内に留まります。空のビジュアルスロットは `\placeholder{}` として明示的に保存されます。構文エラーはソースとともに表示されたままになります。入力およびドキュメントの制限を超えた場合、切り詰められた式を保存するのではなく、変更をアトミックに拒否します。

これはあくまで記法の編集機能です。数学的な同値性の確立、証明の検証、証明書の付与を行うものではなく、それらの操作はホストの検証サービスが担います。長さの制限は、任意の LaTeX や信頼されたユーザー定義マクロに対する処理時間の上限を保証するものではありません。

### ナレッジグラフにおける観測バッジ {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` および `KnowledgeRelation` は、任意の `badges: readonly KnowledgeBadge[]` を受け取ります。各バッジには `label` と任意の MUI `tone`（`default`、`info`、`success`、`warning`、`error`）を指定できます。キャンバスとインデックスは折り返し表示される同じ MUI チップを描画し、バッジのテキストはインデックス検索の対象になります。観測を更新しても、オブジェクト ID、選択状態、および接続構造は保持されます。

バッジはホストから提供される観測情報です。Prism は色、リレーション、またはレイアウトの成功から証明の妥当性や依存関係の最新性を推測することはありません。たとえば `Judgment verified` と `Review dependencies` のように独立した観点は分離して扱い、インスペクター内では正確な観測 ID を保持してください。

ネストされた近傍（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を移動する際は、グラフ遷移を通じてフォーカスと重複ポートの境界が予測可能に保たれるよう、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。同じサブパスからは、React 外部で境界付きビューの検証および投影を行うためのグラフモデルユーティリティ `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph`、および `defaultKnowledgeGraphLabels` もエクスポートされています。

## 共同編集、下書き、およびレビューワークフロー {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) と組み合わせることで、`@omnitron-dev/prism/components/research-editor` はエンドツーエンドの共同編集および公開レビュー用プリミティブを提供します。

- **リアルタイム共同編集とオフライン下書き:** `CollaborativeResearchEditor` は `ResearchEditor` を `ResearchCollaboration` および `createNetronResearchTransport` でラップし、範囲編集のストリーミング、ピアの選択状態（`ResearchPeerSelection`）、リビジョン履歴（`ResearchHistoryTransport`）、領域レベルの競合解決（`ResearchMergePlan`）を実現しつつ、`openResearchDraft` および `listResearchDrafts` を介して永続的なオフライン下書きを保存します（同時実行セッションや失効済みセッションでは `ResearchDraftConflictError` または `ResearchDraftRevokedError` を送出します）。
- **大規模記事、図表、比較、および数式表現:** `createResearchArticle` / `createResearchArticleAsync` は大規模な学術論文をソース位置情報付きのページにインデックス化します（`ResearchArticle`、`ResearchComparison` — `initialChangeIndex`、制御された `changeIndex` / `onChangeIndexChange(index, change)`、および `renderChangeActions(change, index)` をサポート —、スタンドアロンの `ResearchDiagram` — `embeddedMedia?: 'inline' | 'text'` により、Mermaid 以外のエンジンをソースブロックのまま維持しつつ Mermaid 読み込み前に厳密なテキストのみのフローチャートを描画可能 —、`createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits` を含みます。また、`createResearchArticleAsync` に `signal` が渡された場合は、最初の同期パースの前にマイクロタスクを 1 つ譲ることで同一ターン内で置き換えられた編集の処理をスキップし、中断時には即座にタイマーをクリアします）。さらに `ResearchEditor` は、記事ページをまたいだ編集、TipTap でのテーブル再構成、および再インデックス化をまたぐ数式下書きの保持をサポートします。
- **ディスカッション、提案、およびワークフロー:** `ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow`、および `ResearchNotifications` は、特定の箇所にアンカーされたスレッド、`@` メンション、変更提案、および多段階の承認ステータスを Titan-Lumen RPC トランスポートに接続します。
- **レビュールート、分析、および受信トレイ:** `ResearchRouteBuilder` は条件付きのネストされた承認ルートとレビュアーステージを編集します（`createResearchRoute`、`researchRouteError`）。`ResearchReviewDashboard` と `ResearchReviewInsights` はリアルタイムのレビューウィンドウをフィルタリングし（1 回の訪問あたりの同時ページ読み込みを最大 2 件に制限し、後続のリフレッシュを統合します）、トレンドバーから該当ドキュメントへ移動し、認可された CSV/JSON レポートをエクスポートします（`exportReviewOverview`、`researchReviewMetrics`）。`ResearchNotificationCenter` と `ResearchInbox` は個人の受信トレイ項目を表示し、Netron 経由で既読通知を同期します。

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
