---
id: "ja/frontend/prism/accessibility"
slug: "/ja/docs/frontend/prism/accessibility"
title: "アクセシビリティ"
description: "Prism を使った色覚シミュレーション、キーボード操作、およびアクセシブルな画面構成。"
locale: "ja"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# アクセシビリティ {#accessibility}

Prism のアクセシビリティサブパスは、**色覚シミュレーション**ツール（`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles`、および `VISION_MODE_OPTIONS`）をエクスポートします。汎用的な ARIA ユーティリティライブラリはエクスポートしません。コンポーネントのアクセシビリティは、アプリケーション側で指定されるラベル、セマンティクス、およびフォーカスの挙動にも依存します。

## 色覚特性のシミュレーション {#simulate-colour-perception}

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

モードには `normal`、`protanopia`、`deuteranopia`、`tritanopia`、および `achromatopsia` があります。このフックは `toggle`、`reset`、`isFiltered` も公開します。プロバイダーは SVG フィルターをインストールし、選択されたモードをグローバルに適用します。開発画面やプレビュー画面で、視認できるリセット用コントロールとあわせて使用してください。

| プロバイダーオプション | 意味 |
| --- | --- |
| `defaultMode` | 永続化された設定が優先されない場合の初期モード |
| `storageKey` | 永続化キー。デフォルトは `prism-vision-mode` |
| `disablePersistence` | 保存された設定の読み書きを行わずに開始する |
| `attributeName` | フィルターに使用される属性。デフォルトは `data-vision` |

シミュレーションは色に依存した識別箇所を見つけるのに役立ちます。コントラストの測定、規格適合の証明、あるいはキーボードや支援技術によるテストの代替にはなりません。

## アクセシブルな画面の構成 {#compose-accessible-screens}

| 対象箇所 | アプリケーション側の責務 |
| --- | --- |
| アイコンのみのアクション | `aria-label` などの明確なアクセシブルネームを指定する |
| 入力フィールド | ラベルと説明を関連付け、バリデーションエラーをフィールドに結び付ける |
| ダイアログとドロワー | 初期フォーカス、Escape キーの挙動、およびフォーカスの復元を検証する |
| テーブル | 見出しを保持し、ソート状態を公開し、行アクションにラベルを付ける |
| 非同期の結果 | 読み込み中・空・失敗の各状態を提供し、重要な変更を通知する |
| ステータスカラー | 色だけでなくテキストやアイコンの形状も併記する |
| モーション | 視差効果を減らす設定を尊重する |

まずはベースとなるコントロールのセマンティクスから始めましょう。ボタンをクリック可能な `div` に置き換えるのは避けてください。カスタムレンダラーやスロットを使用すると、デフォルトのコンポーネントが提供するセマンティクスが失われる場合があるため、最終的な構成をテストしてください。

## メニューとポップオーバー {#menus-and-popovers}

`createPrismTheme` または `PrismProvider` の配下では、`open` が `false` になるとメニュー、Select ドロップダウン、およびポップオーバーはポインター入力を解放します。DOM 上では終了アニメーションが継続して完了する場合がありますが、隣接するコントロールに対する次のクリックは即座に機能します。開いているオーバーレイは、MUI のクリックアウェイ挙動、キーボードナビゲーション、およびフォーカス復元を維持します。ダイアログ内のメニューを閉じても、親ダイアログのモーダル状態は維持されます。

トリガー要素はマウントしたままにし、アクセシブルネームを付与してください。ネイティブの Escape キーおよびフォーカス復元の挙動を使用してください。アニメーションを補うためにこれらを無効にすると、キーボードユーザーが操作不能になるおそれがあります。インタラクションで即座に視覚的な非表示が必要な場合は、`@omnitron-dev/prism/ui` からエクスポートされている MUI の `Menu` が、通常のパブリック API を通じて `transitionDuration={{ exit: 0 }}` を受け付けます。

選択後の最初のクリック、即時の再オープン、Escape キーに続く Tab キーの操作、およびダイアログ内のメニューをテストしてください。アニメーションが終わるまでブロックされたクリックをリトライするテストでは、最初のクリックが失われる問題を見逃す可能性があります。

## 検証ループ {#verification-loop}

Tab、Shift+Tab、Enter、Space、および Escape のみを使用して代表的な画面を操作してください。両方のテーマでフォーカス表示が視認できることを確認し、その後ズームや狭いビューポートでのテストを行います。テストアプリケーションに対してリポジトリの `pnpm -F @omnitron-dev/prism test:a11y` スイートを実行し、独自の画面向けのチェックも追加してください。コンポーネントレベルの例については、[React テスト](../../testing/react.md)を参照してください。
