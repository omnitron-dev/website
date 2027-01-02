---
id: "ja/frontend/prism/accessibility"
slug: "/ja/docs/frontend/prism/accessibility"
title: "アクセシビリティ"
description: "Prism による色覚シミュレーション、キーボード操作、およびアクセシブルな構成について解説します。"
locale: "ja"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# アクセシビリティ {#accessibility}

Prism のアクセシビリティサブパスでは、**色覚シミュレーション**ツールとして
`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles`、および
`VISION_MODE_OPTIONS` をエクスポートしています。一般的な ARIA、スキップリンク、
フォーカス、キーボード操作のヘルパーは `@omnitron-dev/prism/core` に配置されています
（`SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、
`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown`、
および `useOverlayFocusReturn`）。コンポーネントのアクセシビリティは、アプリケーション側が
提供するラベル、セマンティクス、およびフォーカスの振る舞いにも依存します。

## 色覚のシミュレーション {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

モードには `normal`、`protanopia`、`deuteranopia`、`tritanopia`、および
`achromatopsia` があります。フックからは `toggle`、`reset`、および `isFiltered` も
公開されています。プロバイダーは SVG フィルターをインストールし、選択されたモードを
グローバルに適用します。表示されたリセット操作とともに、開発環境またはプレビュー画面で
使用してください。

| プロバイダーオプション | 意味 |
| --- | --- |
| `defaultMode` | 永続化された設定が優先されない場合の初期モード |
| `storageKey` | 永続化キー。デフォルトは `prism-vision-mode` |
| `disablePersistence` | 保存された設定の読み書きを行わずに開始します |
| `attributeName` | フィルターに使用する属性名。デフォルトは `data-vision` |

シミュレーションは色に依存した区別を見つけ出すのに役立ちます。コントラストの測定や
適合性の証明を行うものではなく、キーボードや支援技術を用いたテストの代替にはなりません。

## アクセシブルな画面の構成 {#compose-accessible-screens}

| 対象領域 | アプリケーション側の責務 |
| --- | --- |
| アイコンのみのアクション | `aria-label` などの明確なアクセシブルネームを提供します。コンパクトな円形アイコンのフォーカスリングには [`iconFocusRingProps`](./theme.md#mixins) を使用してください |
| 入力項目 | ラベルと説明を関連付け、バリデーションエラーをフィールドに接続します |
| ダイアログとドロワー | 初期フォーカス、Escape キーの動作、およびフォーカスの復元を確認します。一時的な `Drawer` は表示中の `title` から `aria-labelledby` を自動的に関連付け、ローカライズされた `closeLabel` をサポートし、`44 × 44` px の閉じるボタンを強制し、`useOverlayFocusReturn` を介して順序付きの `fallbackFocusRef` 配列を受け取ります（`visualViewport`、クリッピングされたスクロールコンテナ、およびスティッキー要素との重なりをチェックします） |
| テーブルと比較 | 見出しを保持し、ソート状態を公開します。`AdminDataTable` のチェックボックスを `selectionLabels` でローカライズします。行詳細ドロワーが更新や空状態（empty state）をまたいで永続的なフォーカスフォールバックを必要とする場合は `viewportRef` を渡します。安定した行キー（`rowKey` または `row.id`）を指定することで、`AdminDataTable` がバックグラウンドでの `refreshing` 更新、行の展開／ソート（フラットな兄弟 `detail:` 行）、無効化されたヘッダーコントロール、消える一括操作、およびページネーション遷移（空になるページを含む）をまたいでキーボードフォーカスと未保存のセル編集を保持できるようにします。クリップされた `:focus-visible` コントロールの自動水平表示や 200% 文字サイズでの一括操作を折り返す `scrollMarginBlock` を活用し、共通範囲の数値比較には [`ComparisonScale`](./components.md#table) を使用します |
| インタラクティブなターゲットと無効化されたコントロール | パンくずリストのリンクは `24 × 24` px のターゲットを確保します。スクロール可能な `Tabs` は内側のフォーカスアウトライン（`outlineOffset: -4`）を使用し、フォーカスが別の場所へ移動した場合は遅延された閉じる操作時のフォーカス復元をキャンセルします。`ConfirmDialog` は、`busy` または `disabled` によってフォーカス中のアクションボタンが無効化されたときにフォーカスを `[role="dialog"]` へ移動し、`Escape` がダイアログ内に留まるようにします。`FilterToolbar` は真偽値チップに `aria-pressed` を、数値範囲の境界に `<fieldset>`/`<legend>` を公開します。`DurationPicker` は高倍率ズーム時に長い翻訳済み単位ラベルを折り返し、`onValidityChange` および `role="alert"` を通じて無効な入力下書きを報告します。`CountrySelect` は装飾的な国旗をアクセシビリティツリーから除外したまま各国を 1 回だけ読み上げさせ、単体の `FlagIcon` は画像エラーのフォールバック時に `role="img"` + `aria-label` を保持します。利用できない `Editor` ツールバーのアクションは完全に無効化され、Tab 移動順序からスキップされます。装飾的な [`MapMarker`](./maps.md#mapmarker) ラベルには `interactive={false}` を設定して `inert` を適用します |
| 非同期結果 | 読み込み中、空、および失敗の各状態を提供し、意味のある変更を読み上げ通知します |
| ステータスカラー | 色に加えてテキストまたはアイコンの形状を含めます |
| モーション | 視覚効果の軽減設定を尊重します（`prefers-reduced-motion: reduce` の場合、`FormAlert` の `autoScroll` は `'instant'` に切り替わり、一時的な `Drawer` は `transitionDuration={0}` を使用します） |

まずはベースとなるコントロールのセマンティクスから始めてください。ボタンをクリック可能な
`div` で置き換えることは避けてください。カスタムレンダラーやスロットはデフォルトの
コンポーネントが提供するセマンティクスを失わせる可能性があるため、最終的な組み合わせを
テストしてください。

## メニューとポップオーバー {#menus-and-popovers}

`createPrismTheme` または `PrismProvider` の配下では、メニュー、Select ドロップダウン、
およびポップオーバーは `open` が `false` になるとポインター入力を解放します。終了
アニメーションが DOM 上で完了する前であっても、隣接するコントロールへの次のクリックは
即座に機能します。開いているオーバーレイは MUI のクリックアウェイ動作、キーボード
ナビゲーション、およびフォーカス復元を維持します。ダイアログ内でメニューを閉じても、
親ダイアログはモーダル状態のまま保たれます。

トリガーはマウントしたままにし、アクセシブルネームを付与してください。ネイティブの
Escape キーおよびフォーカス復元の動作を使用してください。アニメーションを補うために
これらを無効にすると、キーボードユーザーが操作不能になるおそれがあります。Prism の
`Select`、`TextField`（`select` 指定時）、`Field.Select`、`DurationPicker` の
単位セレクター、およびテーブルのページネーションメニューは、フィールドを再マウントする
ことなく、素早い Escape + 再オープンの際にも選択中のオプションへロービングメニュー
フォーカスをリセットします。`AdminDataTable` では、ポータル化された 1 ページあたりの
行数メニューが開いている間に読み取り処理が割り込んだ場合、そのメニューは即座に閉じられます。
インタラクションで即時の視覚的な削除が必要な場合、`@omnitron-dev/prism/ui` から
エクスポートされる MUI の `Menu` は、通常の公開 API を通じて
`transitionDuration={{ exit: 0 }}` を受け付けます。

選択後の最初のクリック、即座の再オープン、Escape に続く Tab 移動、およびダイアログ内の
メニューをテストしてください。アニメーションが終わるまでブロックされたクリックをリトライする
テストでは、最初のクリックが失われる問題を見逃す可能性があります。

## 検証ループ {#verification-loop}

代表的な画面を Tab、Shift+Tab、Enter、Space、および Escape のみを使って操作して
みてください。両方のテーマで可視フォーカスを確認した上で、ズーム表示と狭いビューポートでの
テストを行います。リポジトリのテストアプリケーション向けに
`pnpm -F @omnitron-dev/prism test:a11y` スイートを実行し、独自の画面に対するチェックも
追加してください。コンポーネントレベルの例については、
[React テスト](../../testing/react.md)を参照してください。
