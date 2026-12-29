---
id: "ja/frontend/prism/accessibility"
slug: "/ja/docs/frontend/prism/accessibility"
title: "アクセシビリティ"
description: "Prism を用いた色覚シミュレーション、キーボード操作、およびアクセシブルな画面構成について説明します。"
locale: "ja"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "aebb3284f0d9240b"
---

# アクセシビリティ {#accessibility}

Prism のアクセシビリティサブパスは、**色覚シミュレーション**ツール（`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles`、`VISION_MODE_OPTIONS`）をエクスポートしています。一般的な ARIA、スキップリンク、フォーカス、およびキーボード操作のヘルパーは `@omnitron-dev/prism/core` に配置されています（`SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown`、`useOverlayFocusReturn`）。コンポーネントのアクセシビリティは、アプリケーション側から提供されるラベル、セマンティクス、およびフォーカス挙動にも依存します。

## 色覚シミュレーション {#simulate-colour-perception}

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

モードには `normal`、`protanopia`、`deuteranopia`、`tritanopia`、`achromatopsia` があります。このフックは `toggle`、`reset`、`isFiltered` も公開しています。プロバイダーは SVG フィルターをインストールし、選択されたモードをグローバルに適用します。開発環境やプレビュー画面で、視認しやすいリセットコントロールと併せて使用してください。

| プロバイダーオプション | 意味 |
| --- | --- |
| `defaultMode` | 保存済みの設定が優先されない場合の初期モード |
| `storageKey` | 永続化キー（デフォルトは `prism-vision-mode`） |
| `disablePersistence` | 保存された設定の読み書きを行わずに開始します |
| `attributeName` | フィルターに使用する属性（デフォルトは `data-vision`） |

シミュレーションは、色に依存した区別を特定するのに役立ちます。ただし、コントラストの測定や適合性の証明を行うものではなく、キーボードや支援技術を用いたテストの代替にもなりません。

## アクセシブルな画面の構成 {#compose-accessible-screens}

| サーフェス | アプリケーションの責務 |
| --- | --- |
| アイコンのみのアクション | `aria-label` などの明確なアクセシブルネームを指定します。コンパクトな円形アイコンのフォーカスリングには [`iconFocusRingProps`](./theme.md#mixins) を使用します |
| 入力フィールド | ラベルと説明を関連付け、バリデーションエラーをフィールドに接続します |
| ダイアログおよびドロワー | 初期フォーカス、Escape キーの挙動、およびフォーカスの復元を確認します |
| テーブルと比較表示 | 見出しを維持し、ソート状態を公開します。`AdminDataTable` のチェックボックスは `selectionLabels` でローカライズし、共通範囲の数値比較には [`ComparisonScale`](./components.md#table) を使用します |
| インタラクティブなターゲットと無効化されたコントロール | パンくずリストのリンクは `24 × 24` px のターゲットサイズを確保します。利用できない `Editor` ツールバーのアクションは実際に無効化され、Tab 順序からスキップされます。装飾的な [`MapMarker`](./maps.md#mapmarker) ラベルには `interactive={false}` を設定して `inert` を適用します |
| 非同期結果 | ローディング、空状態、および失敗状態を提供し、意味のある変化を通知します |
| ステータスカラー | 色だけでなく、テキストやアイコンの形状も併せて含めます |
| モーション | 視覚効果の軽減（reduced-motion）設定を尊重します |

まずは基盤となるコントロールのセマンティクスから始めましょう。ボタンをクリック可能な `div` で置き換えることは避けてください。カスタムレンダラーやスロットは、デフォルトのコンポーネントが提供するセマンティクスを取り除いてしまう可能性があるため、最終的な構成をテストしてください。

## メニューとポップオーバー {#menus-and-popovers}

`createPrismTheme` または `PrismProvider` の配下では、メニュー、Select ドロップダウン、およびポップオーバーは `open` が `false` になるとポインター入力を解放します。終了アニメーションは DOM 上で完了まで再生される場合がありますが、隣接するコントロールへの次のクリックは即座に機能します。開いているオーバーレイは、MUI のクリックアウェイ挙動、キーボードナビゲーション、およびフォーカス復元を維持します。ダイアログ内のメニューを閉じても、親ダイアログはモーダル状態のまま維持されます。

トリガーはマウントしたままにし、アクセシブルネームを付与してください。ネイティブの Escape キーおよびフォーカス復元機能を使用してください。アニメーションを補うためにこれらを無効にすると、キーボードユーザーが操作不能になる可能性があります。インタラクションで即座の視覚的削除が必要な場合、`@omnitron-dev/prism/ui` からエクスポートされている MUI `Menu` は、通常の公開 API を通じて `transitionDuration={{ exit: 0 }}` を受け付けます。

選択直後の最初のクリック、即時の再オープン、Escape に続く Tab 操作、およびダイアログ内のメニューをテストしてください。アニメーションが終わるまでブロックされたクリックをリトライするテストでは、最初のクリックが失われる問題を見逃す可能性があります。

## 検証ループ {#verification-loop}

Tab、Shift+Tab、Enter、Space、Escape のみを使用して代表的な画面を操作してください。両方のテーマでフォーカスの視認性を確認し、その後ズームおよび狭いビューポートでのテストを行います。テストアプリケーション向けにリポジトリの `pnpm -F @omnitron-dev/prism test:a11y` スイートを実行し、独自の画面に対するチェックも追加してください。コンポーネントレベルの例については、[React テスト](../../testing/react.md) を参照してください。
