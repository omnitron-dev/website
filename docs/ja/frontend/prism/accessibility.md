---
id: "ja/frontend/prism/accessibility"
slug: "/ja/docs/frontend/prism/accessibility"
title: "アクセシビリティ"
description: "Prism における色覚シミュレーション、キーボード操作、およびアクセシブルな画面構成について説明します。"
locale: "ja"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# アクセシビリティ {#accessibility}

Prism の accessibility サブパスは、**色覚シミュレーション** ツール（`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles`、`VISION_MODE_OPTIONS`）をエクスポートします。汎用的な ARIA、スキップリンク、フォーカス、およびキーボード操作のヘルパーは `@omnitron-dev/prism/core` に含まれています（`SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown`、`useOverlayFocusReturn`）。コンポーネントのアクセシビリティは、アプリケーション側で指定するラベル、セマンティクス、およびフォーカス挙動にも依存します。

## 色覚をシミュレートする {#simulate-colour-perception}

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

モードには `normal`、`protanopia`、`deuteranopia`、`tritanopia`、`achromatopsia` があります。このフックは `toggle`、`reset`、`isFiltered` も公開します。プロバイダーは SVG フィルターをインストールし、選択したモードをグローバルに適用します。開発画面やプレビュー画面では、視覚的に確認できるリセット用コントロールと組み合わせて使用してください。

| プロバイダーオプション | 説明 |
| --- | --- |
| `defaultMode` | 保存された設定が優先されない場合の初期モード |
| `storageKey` | 永続化キー。デフォルトは `prism-vision-mode` |
| `disablePersistence` | 保存された設定を読み書きせずに開始します |
| `attributeName` | フィルターに使用する属性。デフォルトは `data-vision` |

シミュレーションは、色に依存した区別を特定するのに役立ちます。ただし、コントラストの計測や適合性の証明を行うものではなく、キーボード操作や支援技術を用いたテストの代替にはなりません。

## アクセシブルな画面を構成する {#compose-accessible-screens}

| 対象 | アプリケーション側の責務 |
| --- | --- |
| アイコンのみのアクション | `aria-label` などの明確なアクセシブル名を指定し、コンパクトな円形のアイコンフォーカスリングには [`iconFocusRingProps`](./theme.md#mixins) を使用します |
| 入力フィールド | ラベルと説明を関連付け、バリデーションエラーをフィールドに紐付けます |
| ダイアログとドロワー | 初期フォーカス、Escape キーの挙動、およびフォーカスの復元を確認します |
| テーブルと比較表示 | 見出しを保持し、ソート状態を公開します。`AdminDataTable` のチェックボックスは `selectionLabels` でローカライズし、バックグラウンドの `refreshing` 更新時（キー付き詳細行を展開した内部を含む）やキーボードによるページネーション遷移時（空になるページを含む）に `AdminDataTable` がキーボードフォーカスを一時退避・復元できるよう、安定した行キー（`rowKey` または `row.id`）を指定します。また、共通範囲の数値比較には [`ComparisonScale`](./components.md#table) を使用します |
| インタラクティブターゲットと無効化されたコントロール | パンくずリストのリンクは `24 × 24` px のターゲットサイズを強制します。スクロール可能な `Tabs` は内側のフォーカスアウトライン（`outlineOffset: -4`）を使用し、スクローラーの両端でフォーカスリングがクリップされないようにします。`ConfirmDialog` は処理中（busy）にアクションボタンが無効化されるとフォーカスを `[role="dialog"]` に移し、`Escape` がダイアログ内に留まるようにします。利用できない `Editor` ツールバーのアクションは実際に無効化され、Tab 順序からスキップされます。装飾的な [`MapMarker`](./maps.md#mapmarker) ラベルには `interactive={false}` を設定して `inert` を適用します |
| 非同期結果 | 読み込み中、空、失敗の各状態を提供し、意味のある変更を通知します |
| ステータスカラー | 色に加えてテキストまたはアイコンの形状を含めます |
| モーション | 視差効果を減らす（reduced-motion）設定を尊重します |

まずは基盤となるコントロールのセマンティクスから始めましょう。ボタンをクリック可能な `div` で置き換えることは避けてください。カスタムレンダラーやスロットを使用すると、デフォルトのコンポーネントが提供するセマンティクスが失われる場合があるため、最終的な構成でテストを行ってください。

## メニューとポップオーバー {#menus-and-popovers}

`createPrismTheme` または `PrismProvider` の配下では、メニュー、Select ドロップダウン、およびポップオーバーは `open` が `false` になるとポインター入力を解放します。DOM 上では終了アニメーションが完了するまで残る場合がありますが、隣接するコントロールへの次のクリックは即座に機能します。開いているオーバーレイでは、MUI のクリックアウェイ挙動、キーボードナビゲーション、およびフォーカス復元が維持されます。ダイアログ内のメニューを閉じても、親ダイアログのモーダル状態は維持されます。

トリガーはマウントされた状態を維持し、アクセシブル名を付与してください。ネイティブの Escape キーおよびフォーカス復元挙動をそのまま使用してください。アニメーションの都合でこれらを無効にすると、キーボードユーザーが操作不能になるおそれがあります。Prism の `Select`、`TextField`（`select` 指定時）、`Field.Select`、およびテーブルのページネーションメニューは、フィールドを再マウントせずに高速で Escape キーを押して再度開いた場合でも、メニュー内の移動フォーカスを選択中のオプションにリセットします。`AdminDataTable` では、読み取り処理によって中断された場合、ポータルで開かれている 1 ページあたりの行数メニューは即座に閉じられます。操作上、視覚的にも即座に非表示にする必要がある場合、`@omnitron-dev/prism/ui` からエクスポートされる MUI `Menu` は、通常の公開 API を通じて `transitionDuration={{ exit: 0 }}` を受け付けます。

選択後の最初のクリック、即時の再オープン、Escape に続く Tab 操作、およびダイアログ内のメニューをテストしてください。アニメーションが終わるまでブロックされたクリックをリトライするテストでは、最初のクリックが失われる不具合を見逃す可能性があります。

## 検証ループ {#verification-loop}

Tab、Shift+Tab、Enter、Space、Escape のみを使用して代表的な画面を操作してみてください。両方のテーマで可視フォーカスを確認し、続いて拡大表示と狭いビューポートをテストします。テスト用アプリケーションに対してリポジトリの `pnpm -F @omnitron-dev/prism test:a11y` スイートを実行し、独自の画面向けのチェックも追加してください。コンポーネントレベルの例については、[React のテスト](../../testing/react.md)を参照してください。
