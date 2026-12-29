---
sidebar_position: 12
id: "ja/frontend/prism/research"
slug: "/ja/docs/frontend/prism/research"
title: "リサーチワークスペース"
description: "共有の MUI テーマを備えた科学文書、ブロック編集、および型付きナレッジグラフです。"
locale: "ja"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# リサーチワークスペース {#research-workspaces}

Prism は、研究・科学技術向けアプリケーション向けに独立して組み合わせ可能なコンポーネントを提供します。

| コンポーネント | インポート | 責務 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Markdown、数式、ダイアグラム、インデックス付き複数ページ記事、ページ分割された比較ビュー、および正確なソースマップ付き引用（`createResearchArticle`、`createResearchQuoteMapper`）のレンダリング |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | ライブな Netron コラボレーション（`ResearchCollaboration`、`createNetronResearchTransport`）、永続的なオフライン下書き（`openResearchDraft`、`listResearchDrafts`）、リビジョン履歴、アンカー付きディスカッション、および提案機能を備えた科学ブロック、テーブル、ビジュアル LaTeX 数式の編集 |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 条件付きマルチステージ・レビュールートの設計（`createResearchRoute`、`researchRouteError`）、レビュー分析とトレンドの確認（`exportReviewOverview`、`researchReviewMetrics`）、および個人用受信トレイ通知の管理 |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | フォーカスを保持したナビゲーションと境界付きポートを用いた、エンティティ、型付きリレーション、およびネストされた近傍の検査 |

各コンポーネントに対応する `styles.css` サブパスをインポートしてください。これらはアプリケーションの Prism テーマ配下でレンダリングします。ボタン、検索フィールド、挿入ダイアログ、ブロックメニューには MUI が使用されているため、アプリケーションのコンポーネントオーバーライドやロケール設定がワークスペース内にも適用されます。

`parseResearchMarkdown` は、数式レンダラーを読み込むことなくインライン数式とブロック数式を認識します。明示的な `{#id}` 見出しアンカー、名前空間付きの `#fragment` リンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、外側のペアに追加のコロンを用いたネストされたコールアウト、フラット化前に適用される深度制限付きのリテラルな未対称開始記号、コード／数式／生 HTML 内の維持されたフェンス、および完全な HTML コメントまたは単純な対になった `<div>` の直後のコールアウト。複雑な HTML ブロックには空行が必要であり、デフォルトの `'research'` プロファイルでは見出しをリテラルとして扱います）を宣言するドキュメントをレンダリングする場合は、`ResearchDocument` または `parseResearchMarkdown` に `sourceProfile="docusaurus"` を渡してください。リーダーとエディターは Prism が宣言している KaTeX 依存関係を通じてレンダリングされ、Markdown トークナイザーは Prism に同梱されています。コンシューマーが別のレンダラーバージョンをオーバーライドする必要はありません。ダイアグラムは本来の幅まで中央に配置され、狭い画面では水平スクロールする前に 75% まで縮小されます。カスタムレンダラーでも、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` と `useDiagramFontRevision(fontFamily)` を通じて同じサイズ調整を共有できます。

## 単一のビジュアルシステム {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

カラーは `theme.palette` から、エディターとグラフの角丸半径は `theme.shape.borderRadius` から取得されます。グローバルな `button` や `input` の CSS を追加するのではなく、[Prism テーマ](./theme.md)を通じてこれらをオーバーライドしてください。科学向けコンポーネントは、継承可能な 2 つの CSS 変数も公開しています。

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

1 つ目は構造的な境界線を制御します。2 つ目はキーボードフォーカスとエディターの挿入インジケーターを制御します。選択状態はレイアウトを動かすことなく色を変更します。React Flow のノード、コントロール、エッジ、および検索可能なインデックスも同じパレットを継承します。ネイティブのキャンバスコントロールはグラフのスコープ内に留まります。

`className` と `sx` によりインスタンス単位の合成が可能です。グラフおよびエディターのラベルは設定可能であり、コントロールをローカライズするには `labels` オブジェクトを渡します。グラフの `renderDetails` スロットには、Prism をアプリケーションのバックエンドに結合させることなく、アプリケーション固有のリビジョン情報や検証情報を含めることができます。

## ドキュメントとナレッジのセマンティクスを分離して維持する {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

`ResearchEditor` は `initialSource` を受け取ります。その `onChange` コールバックは `ResearchSnapshot` を返します。現在の正確なソースを取得するには `getSource()` を呼び出してください。命令型の `ResearchEditorHandle.getSnapshot()` も、最後に配信されたトランザクションを含む同じ状態を読み取ります。ProseMirror フィルターがドキュメント、ブロックソース、またはリンク編集トランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力を保持したまま編集ダイアログを開いた状態に保ちます。異なるエディションを読み込む場合は React のキーを置き換えるか、置き換える前に既存の下書きを明示的に調整してください。`readOnly` は contenteditable サーフェス自体の編集を無効にします。

登録済みの科学ウィジェットは、明示的な型／バージョンエントリを使用します。ドキュメント側から新しい実行可能ウィジェットを認可することはできません。サポートされていないソースブロックはそのまま保持され、ホストのウィジェットレジストリを変更しても下書きは破棄されません。

`KnowledgeGraph` は、安定したエンティティ ID とリレーション ID を持つ `KnowledgeGraphData` を受け取ります。リレーションには順序付きの入力／出力ポートがあり、任意のペア単位のエッジにフラット化されることはありません。このコンポーネントは投影前に参照を検証し、`visibleBudget` によって表示される近傍を制限します。省略されたリレーションは明示的にカウントされます。ドラッグ操作は `onLayoutChange` を通じて視覚的な座標を変更するだけであり、ナレッジリレーション自体は変更しません。

エッジのロールはまとめて計測・配置され、ノードの境界も避けつつ重ならないラベルボックスが生成されます。点線の引き出し線（リーダー）は移動されたラベルとの関連付けを維持し、重複するロールが統合されることはありません。`edgeLabelGap` と `edgeLabelMaxWidth` で間隔と折り返しを設定します。全体表示（Fit-to-view）にはラベルの範囲も含まれます。線をクリックするとリレーションが選択され、ドラッグは引き続き座標のみを変更します。グラフを展開すると全画面ダイアログが開き、そのアクセシブル名は表示されているグラフタイトル（`labels.title`）から取得されます。Escape キーを押すか折りたたむ（Collapse）と、インラインの展開ボタン（`labels.expand` / `labels.collapse`）にキーボードフォーカスが戻ります。

永続化、権限管理、リビジョン選択、および証明チェックはホスト側が所有します。視覚的な選択状態やレンダリングされた数式は証明証書ではありません。検証済みのステータスや診断情報は、`renderDetails` および通常の Prism コンポーネントを通じてホストから提供してください。

## インプレースでの数式編集 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

インライン数式とディスプレイ数式はドキュメント内で直接開きます。数式をクリックするか、隣接するインライン数式に矢印キーで入ります。`Ctrl/Command + Shift + M` でインライン数式を挿入します。`Escape` または `Enter` でドキュメントに戻ります。`Shift + Enter` は引き続き MathLive 側で利用できます。境界での矢印キーは数式の外へ移動します。到達可能なテキストの隣接要素がないディスプレイ数式では、抜ける際に編集可能な段落が 1 つ作成されます。数式の編集は、LaTeX ソースフィールドからの編集を含め、ドキュメントの元に戻す／やり直し（undo/redo）履歴に組み込まれます。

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

`math.labels` はホストコントロールをローカライズし、`math.locale` は MathLive のロケールを選択します。MathLive はドキュメント全体で共通のロケールと仮想キーボードを使用します。1 つのページ上にある複数のエディターは、アプリケーションのロケールを共有する必要があります。ホストは `math.options` を通じてマクロ、インラインショートカット、およびキーバインドを設定できます。これらは初期の信頼された設定であるため、置き換える場合は入力コンポーネントを再マウントしてください。インポートされたドキュメントのテキストが実行可能な設定を提供することはありません。

`MathInput` は単独でも使用できます。制御された `value` と `onChange` を指定してください。`false` を返すと編集が同期的に拒否されます。`onExit` はフォーカスをホストに戻し、`onHistory` は undo/redo をホストのトランザクション履歴に委譲します。`readOnly`、ラベル、および値はリアクティブなまま維持されます。下書きの保存と競合解決はホスト側が所有します。

ビジュアルエンジンには [MathLive](https://mathlive.io/mathfield/guides/integration/) が使用されており、初回編集時に読み込まれます。フォントはローカルにバンドルされており、このコンポーネントが CDN アセット、音声ファイル、または計算エンジンを読み込むことはありません。MUI コントロールとキーボードのカラーは Prism テーマを継承します。サニタイザーは、アクティブなマークアップや外部リソースへの参照を除去しつつ、数式レイアウト、編集可能な入力シンク、およびローカルの SVG アイコンを保持します。ビジュアルの読み込みに失敗した場合でも、LaTeX ソースフィールドは引き続き使用できます。

未編集のブロックは、改行コードを含め正確なソースを保持します。編集されたブロックは Markdown/LaTeX としてシリアライズされ、隣接する未編集のブロックはバイト単位で同一のまま維持されます。サポートされていない数式メタデータは、ソース保持型のブロックエディター内に留まります。空のビジュアルスロットは `\placeholder{}` として明示的に保存されます。構文エラーはソースとともに表示されたままになります。入力およびドキュメントの制限を超えた場合、切り詰められた式を保存するのではなく、変更をアトミックに拒否します。

これはあくまで記法編集の機能です。数学的同値性の確立、証明の検証、または証明書の付与を行うものではなく、それらの操作はホストの検証サービスに属します。長さの制限は、任意の LaTeX や信頼されたユーザー定義マクロに対する実行時間の上限を保証するものではありません。

### ナレッジグラフにおける観測バッジ {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` および `KnowledgeRelation` は、オプションの `badges: readonly KnowledgeBadge[]` を受け取ります。各バッジには `label` とオプションの MUI `tone`（`default`、`info`、`success`、`warning`、`error`）があります。キャンバスとインデックスは同じ折り返し可能な MUI チップをレンダリングし、バッジのテキストもインデックス検索の対象になります。観測を更新しても、オブジェクトの同一性、選択状態、および接続構造（incidence structure）は保持されます。

バッジはホストから提供される観測情報です。Prism は色、リレーション、またはレイアウトの成功から証明の妥当性や依存関係の最新性を推論することはありません。たとえば `Judgment verified` と `Review dependencies` のように独立した次元は分離したまま維持し、インスペクター内でも正確な観測の同一性を保持してください。

ネストされた近傍を移動する際（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）は、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用して、グラフの遷移全体でフォーカスと重複ポートの境界が予測可能に保たれるようにしてください。同じサブパスからは、React 外部で境界付きビューを検証・投影するためのグラフモデルユーティリティ `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph`、および `defaultKnowledgeGraphLabels` もエクスポートされています。

## 共同編集、下書き、レビューワークフロー {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) と組み合わせることで、
`@omnitron-dev/prism/components/research-editor` はエンドツーエンドの
共同編集および公開レビュー用プリミティブを提供します。

- **リアルタイム共同編集とオフライン下書き:** `CollaborativeResearchEditor` は
  `ResearchEditor` を `ResearchCollaboration` および
  `createNetronResearchTransport` でラップし、範囲編集のストリーミング、ピアの選択状態
  （`ResearchPeerSelection`）、リビジョン履歴（`ResearchHistoryTransport`）、
  領域レベルの競合解決（`ResearchMergePlan`）を提供するとともに、`openResearchDraft`
  および `listResearchDrafts` を通じて永続的なオフライン下書きを保存します
  （同時セッションや取り消されたセッションでは `ResearchDraftConflictError` または
  `ResearchDraftRevokedError` を送出します）。
- **大規模な論文、表、ビジュアル数式:** `createResearchArticle` /
  `createResearchArticleAsync` は、大規模な科学論文原稿をソース位置付きのページへと
  インデックス化します（`ResearchArticle`、`ResearchComparison`、
  `createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits`。
  `createResearchArticleAsync` に `signal` が渡された場合、最初の同期パースの前に
  マイクロタスクへ制御を譲ることで同一ターン内の後続編集によって不要となった処理をスキップし、
  中断時にはタイマーを即座にクリアします）。一方、`ResearchEditor` は論文ページを
  またいだ編集、TipTap での表の再構成、再インデックス化をまたいだ数式下書きの保持を
  サポートします。
- **ディスカッション、変更提案、ワークフロー:** `ResearchDiscussions`、
  `ResearchSuggestions`、`ResearchWorkflow`、`ResearchNotifications` は、
  特定の箇所にアンカーされたスレッド、`@` メンション、変更提案、および多段階の
  承認ステータスを Titan-Lumen の RPC トランスポートに接続します。
- **レビュールート、分析、受信トレイ:** `ResearchRouteBuilder` は条件付きの
  ネストされた承認ルートとレビュアーステージを編集します（`createResearchRoute`、
  `researchRouteError`）。`ResearchReviewDashboard` と `ResearchReviewInsights`
  はリアルタイムのレビュー期間をフィルタリングし（アクセスあたりの同時ページ読み込みを
  最大 2 件に制限し、後続のリフレッシュを統合します）、トレンドバーから該当ドキュメントへ
  遷移して、認可された CSV/JSON レポートをエクスポートします（`exportReviewOverview`、
  `researchReviewMetrics`）。`ResearchNotificationCenter` と `ResearchInbox`
  は個人の受信トレイ項目を表示し、Netron 経由で既読通知を同期します。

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
