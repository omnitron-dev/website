---
id: "ja/frontend/prism/accessibility"
slug: "/ja/docs/frontend/prism/accessibility"
title: "アクセシビリティ"
description: "Prism を使用した色覚シミュレーション、キーボード操作、およびアクセシブルな画面構成について説明します。"
locale: "ja"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# アクセシビリティ {#accessibility}

Prism の accessibility サブパスでは、**色覚シミュレーション（vision simulation）** ツールとして `VisionModeProvider`、`useVisionMode`、`getVisionModeStyles`、`VISION_MODE_OPTIONS` をエクスポートしています。一般的な ARIA、スキップリンク、フォーカス、およびキーボード操作のヘルパーは `@omnitron-dev/prism/core` にあります（`SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown`、`useOverlayFocusReturn`）。また、コンポーネントのアクセシビリティは、アプリケーション側で指定するラベル、セマンティクス、およびフォーカスの挙動にも依存します。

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

利用可能なモードは `normal`、`protanopia`、`deuteranopia`、`tritanopia`、`achromatopsia` です。このフックは `toggle`、`reset`、`isFiltered` も公開します。プロバイダーは SVG フィルターをインストールし、選択したモードをグローバルに適用します。開発環境やプレビュー画面で、視認できるリセットコントロールと組み合わせて使用してください。

| プロバイダーオプション | 意味 |
| --- | --- |
| `defaultMode` | 永続化された設定が優先されない場合の初期モード |
| `storageKey` | 永続化キー。デフォルトは `prism-vision-mode` |
| `disablePersistence` | 保存された設定の読み書きを行わずに開始する |
| `attributeName` | フィルターに使用する属性。デフォルトは `data-vision` |

シミュレーションは、色に依存した識別箇所を発見するのに役立ちます。ただし、コントラスト比の測定や規格適合性の証明を行うものではなく、キーボード操作や支援技術を用いたテストの代替にはなりません。

## アクセシブルな画面の構成 {#compose-accessible-screens}

| 対象 | アプリケーション側の責務 |
| --- | --- |
| アイコンのみのアクション | `aria-label` などの明確なアクセシブルネームを提供する |
| 入力フィールド | ラベルと説明を関連付け、バリデーションエラーをフィールドに紐付ける |
| ダイアログとドロワー | 初期フォーカス、Escape キーの挙動、およびフォーカスの復元を確認する |
| テーブル | 見出しを保持し、ソート状態を公開して行アクションにラベルを付ける |
| 非同期の結果表示 | 読み込み中・空・失敗の各状態を提供し、意味のある変化を通知する |
| ステータスカラー | 色に加えてテキストやアイコンの形状を含める |
| モーション | 視差効果を減らす（reduced-motion）設定を尊重する |

基盤となるコントロールのセマンティクスを起点にしてください。ボタンをクリック可能な `div` に置き換えることは避けてください。カスタムレンダラーやスロットを使用すると、デフォルトのコンポーネントが提供するセマンティクスが失われる場合があるため、最終的な構成をテストしてください。

## メニューとポップオーバー {#menus-and-popovers}

`createPrismTheme` または `PrismProvider` の配下では、メニュー、Select ドロップダウン、ポップオーバーは `open` が `false` になるとポインター入力を解放します。終了アニメーションが DOM 上で継続している間も、隣接するコントロールへの次のクリックは即座に機能します。開いているオーバーレイは、MUI のクリックアウェイ（領域外クリックによる閉じる動作）、キーボードナビゲーション、およびフォーカス復元を維持します。ダイアログ内のメニューを閉じても、親ダイアログのモーダル状態は維持されます。

トリガーはマウントしたままにし、アクセシブルネームを付与してください。標準の Escape キーおよびフォーカス復元の挙動を使用してください。アニメーションの都合でこれらを無効にすると、キーボードユーザーが操作不能になるおそれがあります。操作上、視覚的に即座に消える必要がある場合、`@omnitron-dev/prism/ui` からエクスポートされる MUI の `Menu` は、通常の公開 API を通じて `transitionDuration={{ exit: 0 }}` を受け付けます。

選択直後の最初のクリック、即時の再オープン、Escape キーに続く Tab キー操作、およびダイアログ内のメニューをテストしてください。アニメーション終了までブロックされたクリックをリトライするテストでは、最初のクリックが失われる問題を見逃す可能性があります。

## 検証ループ {#verification-loop}

Tab、Shift+Tab、Enter、Space、Escape キーのみを使用して代表的な画面を操作してください。両方のテーマでフォーカス表示が視認できることを確認し、続いてズームや狭いビューポートでのテストを行います。テストアプリケーション向けにリポジトリの `pnpm -F @omnitron-dev/prism test:a11y` スイートを実行し、独自の画面に対するチェックも追加してください。コンポーネントレベルの例については、[React テスト](../../testing/react.md)を参照してください。
