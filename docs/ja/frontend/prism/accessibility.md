---
id: "ja/frontend/prism/accessibility"
slug: "/ja/docs/frontend/prism/accessibility"
title: "アクセシビリティ"
description: "Prism を用いた視覚シミュレーション、キーボード操作、およびアクセシブルな画面構成について説明します。"
locale: "ja"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "360d51da6d1ec533"
---

# アクセシビリティ {#accessibility}

Prism のアクセシビリティ用サブパスは、**視覚シミュレーション**ツール（`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles`、`VISION_MODE_OPTIONS`）をエクスポートしています。一般的な ARIA、スキップリンク、フォーカス、およびキーボード操作のヘルパーは `@omnitron-dev/prism/core` にあります（`SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown`、`useOverlayFocusReturn`）。また、コンポーネントのアクセシビリティは、アプリケーション側で指定するラベル、セマンティクス、およびフォーカスの振る舞いにも依存します。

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

モードには `normal`、`protanopia`、`deuteranopia`、`tritanopia`、`achromatopsia` があります。このフックは `toggle`、`reset`、`isFiltered` も公開します。プロバイダーは SVG フィルターをインストールし、選択されたモードをグローバルに適用します。開発画面やプレビュー画面では、視覚的に確認できるリセットコントロールと併用してください。

| プロバイダーオプション | 意味 |
| --- | --- |
| `defaultMode` | 保存された設定が優先されない場合の初期モード |
| `storageKey` | 永続化用のキー（デフォルトは `prism-vision-mode`） |
| `disablePersistence` | 保存済み設定の読み書きを行わずに開始します |
| `attributeName` | フィルターに使用する属性名（デフォルトは `data-vision`） |

シミュレーションは色に依存した区別箇所の発見に役立ちますが、コントラスト比の測定や規格適合の証明を行うものではなく、キーボード操作や支援技術を用いたテストの代替にはなりません。

## アクセシブルな画面の構成 {#compose-accessible-screens}

| 対象サーフェス | アプリケーション側の責務 |
| --- | --- |
| アイコンのみのアクション | `aria-label` などの明確なアクセシブルネームを指定します。コンパクトな円形アイコンのフォーカスリングには [`iconFocusRingProps`](./theme.md#mixins) を使用します |
| 入力フィールド | ラベルと説明を関連付け、バリデーションエラーをフィールドに結び付けます |
| ダイアログおよびドロワー | 初期フォーカス、Escape キーの動作、およびフォーカスの復元を確認します |
| テーブルおよび比較表示 | 見出しを保持し、ソート状態を公開します。`AdminDataTable` のチェックボックスを `selectionLabels` でローカライズし、バックグラウンドの `refreshing` 更新をまたいで `AdminDataTable` がキーボードフォーカスを退避・復元できるよう安定した行キー（`rowKey` または `row.id`）を指定します。共有レンジでの数値比較には [`ComparisonScale`](./components.md#table) を使用します |
| インタラクティブターゲットおよび無効化されたコントロール | パンくずリストのリンクは `24 × 24` px のターゲットサイズを確保します。利用できない `Editor` ツールバーアクションは実際に無効化され、Tab 順序からスキップされます。装飾目的の [`MapMarker`](./maps.md#mapmarker) ラベルには `interactive={false}` を設定して `inert` を適用します |
| 非同期結果 | 読み込み中、空状態、および失敗状態を提供し、意味のある変化を通知します |
| ステータスカラー | 色に加えてテキストまたはアイコンの形状を含めます |
| モーション | 視覚効果を減らす（reduced-motion）設定を尊重します |

まずはベースとなるコントロールのセマンティクスから検討してください。ボタンをクリック可能な `div` で置き換えるのは避けてください。カスタムレンダラーやスロットを使用すると、デフォルトのコンポーネントが提供するセマンティクスが失われることがあるため、最終的な構成でテストを行ってください。

## メニューとポップオーバー {#menus-and-popovers}

`createPrismTheme` または `PrismProvider` の配下では、メニュー、Select ドロップダウン、およびポップオーバーは `open` が `false` になるとポインター入力を解放します。DOM 上では終了アニメーションが継続して完了する場合がありますが、隣接するコントロールへの次のクリックは即座に機能します。開いているオーバーレイは MUI のクリックアウェイ動作、キーボードナビゲーション、およびフォーカス復元を維持します。ダイアログ内のメニューを閉じても、親ダイアログのモーダル状態は維持されます。

トリガーはマウントされた状態を保ち、アクセシブルネームを設定してください。ネイティブの Escape キー動作およびフォーカス復元機能を使用してください。アニメーションとの兼ね合いでこれらを無効にすると、キーボードユーザーが操作不能になるおそれがあります。Prism の `Select`、`TextField`（`select` 指定時）、`Field.Select`、およびテーブルのページネーションメニューも、フィールドを再マウントせずに素早く Escape と再オープンを行った際、ロービングメニューのフォーカスを選択中のオプションへリセットします。視覚的に即座に非表示にする必要があるインタラクションでは、`@omnitron-dev/prism/ui` からエクスポートされている MUI の `Menu` が、通常のパブリック API 経由で `transitionDuration={{ exit: 0 }}` を受け付けます。

選択後の最初のクリック、即座の再オープン、Escape キーに続く Tab キー操作、およびダイアログ内のメニューをテストしてください。アニメーションが終わるまでブロックされたクリックをリトライするようなテストでは、最初のクリックが失われる不具合を見逃す可能性があります。

## 検証ループ {#verification-loop}

代表的な画面を Tab、Shift+Tab、Enter、Space、および Escape のみを使って操作してください。両方のテーマでフォーカス表示を確認したうえで、ズーム表示や狭いビューポートでのテストも行います。テストアプリケーション向けにリポジトリの `pnpm -F @omnitron-dev/prism test:a11y` スイートを実行し、独自の画面向けのチェックも追加してください。コンポーネントレベルの例については [React テスト](../../testing/react.md) を参照してください。
