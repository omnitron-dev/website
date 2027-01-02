---
id: "ja/frontend/prism/accessibility"
slug: "/ja/docs/frontend/prism/accessibility"
title: "アクセシビリティ"
description: "Prismによる視覚シミュレーション、キーボード操作、およびアクセシブルな画面構成。"
locale: "ja"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
---

# アクセシビリティ {#accessibility}

Prismのアクセシビリティサブパスは、**視覚シミュレーション**ツール（`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles`、`VISION_MODE_OPTIONS`）をエクスポートしています。一般的なARIA、スキップリンク、フォーカス、およびキーボード操作のヘルパーは、`@omnitron-dev/prism/core`（`SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown`、`useOverlayFocusReturn`）に含まれています。コンポーネントのアクセシビリティは、アプリケーション側で指定するラベル、セマンティクス、およびフォーカス動作にも依存します。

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

モードには、`normal`、`protanopia`、`deuteranopia`、`tritanopia`、および`achromatopsia`があります。また、このフックは`toggle`、`reset`、`isFiltered`も公開しています。プロバイダーはSVGフィルターを組み込み、選択したモードをグローバルに適用します。開発画面やプレビュー画面で、視認しやすいリセットコントロールと併用してください。

| プロバイダーオプション | 説明 |
| --- | --- |
| `defaultMode` | 保存された設定が優先されない場合の初期モード |
| `storageKey` | 永続化キー。デフォルトは`prism-vision-mode`です |
| `disablePersistence` | 保存された設定を読み書きせずに開始します |
| `attributeName` | フィルターに使用される属性。デフォルトは`data-vision`です |

シミュレーションは色に依存した区別を見つけ出すのに役立ちますが、コントラストの測定や適合性の証明を行ったり、キーボードおよび支援技術によるテストを代替したりするものではありません。

## アクセシブルな画面の構成 {#compose-accessible-screens}

| 対象領域 | アプリケーションの責務 |
| --- | --- |
| アイコンのみのアクション | `aria-label`などの明確なアクセシブル名を指定します。コンパクトな円形アイコンのフォーカスリングには[`iconFocusRingProps`](./theme.md#mixins)を使用します |
| 入力フィールド | ラベルと説明を関連付け、バリデーションエラーをフィールドに紐付けます |
| ダイアログとドロワー | 初期フォーカス、Escapeキーの動作、およびフォーカスの復元を確認します。一時的な`Drawer`は、表示されている`title`から`aria-labelledby`を自動接続し、ローカライズされた`closeLabel`に対応し、`44 × 44` pxの閉じるボタンを強制適用し、`useOverlayFocusReturn`経由で順序付き`fallbackFocusRef`配列を受け取ります（`visualViewport`、スクロールコンテナによるクリッピング、およびスティッキー要素との重なりをチェックします） |
| テーブルと比較 | 見出しを保持します。ソート状態を公開し、`selectionLabels`で`AdminDataTable`のチェックボックスをローカライズします。行詳細ドロワーが再読み込みや空の状態をまたいで永続的なフォーカスフォールバックを必要とする場合は`viewportRef`を渡します。また、バックグラウンドの`refreshing`更新（展開されたキー付き詳細行の内部を含む）やページネーション遷移（空になったページを含む）をまたいで`AdminDataTable`がキーボードフォーカスを保持できるよう、安定した行キー（`rowKey`または`row.id`）を指定します。クリップされた`:focus-visible`コントロールの自動水平表示およびテキストサイズ200%での一括操作の折り返しを利用し、共通範囲の数値比較には[`ComparisonScale`](./components.md#table)を使用します |
| インタラクティブターゲットと無効化されたコントロール | パンくずリストのリンクには`24 × 24` pxのターゲットサイズが強制適用されます。スクロール可能な`Tabs`は内側のフォーカスアウトライン（`outlineOffset: -4`）を使用し、フォーカスが別の場所へ移動した場合は遅延された閉じる際のフォーカス復元をキャンセルします。`ConfirmDialog`は、`busy`または`disabled`によってフォーカス中のアクションボタンが無効化されたときにフォーカスを`[role="dialog"]`へ移し、`Escape`がダイアログ内にとどまるようにします。`FilterToolbar`はブール値チップに`aria-pressed`を、数値範囲に`<fieldset>`/`<legend>`の境界を公開します。`DurationPicker`は無効な入力下書きを`onValidityChange`および`role="alert"`で報告します。利用できない`Editor`ツールバーアクションは実際に無効化され、Tab順序からスキップされます。装飾的な[`MapMarker`](./maps.md#mapmarker)ラベルには`interactive={false}`を設定して`inert`を適用します |
| 非同期結果 | 読み込み中、空、および失敗の状態を提供し、重要な変更を読み上げ通知します |
| ステータスカラー | 色に加えて、テキストまたはアイコンの形状も併記します |
| モーション | 視覚効果の軽減設定を尊重します（`prefers-reduced-motion: reduce`の環境下では、`FormAlert`の`autoScroll`は`'instant'`に切り替わり、一時的な`Drawer`は`transitionDuration={0}`を使用します） |

まず、基盤となるコントロールのセマンティクスから検討してください。ボタンをクリック可能な`div`で置き換えることは避けてください。カスタムレンダラーやスロットを使用すると、デフォルトのコンポーネントが提供するセマンティクスが失われる可能性があるため、最終的な構成をテストしてください。

## メニューとポップオーバー {#menus-and-popovers}

`createPrismTheme`または`PrismProvider`の配下では、メニュー、Selectドロップダウン、およびポップオーバーは、`open`が`false`になった時点でポインター入力を解放します。DOM上で終了アニメーションが継続していても、隣接するコントロールへの次のクリックは即座に機能します。開いているオーバーレイは、MUIのクリックアウェイ動作、キーボードナビゲーション、およびフォーカス復元を維持します。ダイアログ内のメニューを閉じても、親ダイアログのモーダル状態は維持されます。

トリガーはマウントしたままにし、アクセシブルな名前を付けてください。ネイティブのEscapeキーおよびフォーカス復元動作を使用してください。アニメーションを補うためにこれらを無効にすると、キーボードユーザーが操作できなくなる恐れがあります。Prismの`Select`、`TextField`（`select`指定時）、`Field.Select`、`DurationPicker`の単位セレクター、およびテーブルページネーションメニューは、Escapeキーの後に素早く再オープンした場合でも、フィールドを再マウントすることなくロービングメニューフォーカスを選択済みオプションにリセットします。`AdminDataTable`では、ポータル化された1ページあたりの行数メニューが開いている最中に読み取り処理が割り込むと、そのメニューは即座に閉じられます。操作上、視覚的に即座に消去する必要がある場合、`@omnitron-dev/prism/ui`からエクスポートされているMUIの`Menu`は、通常の公開APIを通じて`transitionDuration={{ exit: 0 }}`を受け付けます。

選択後の最初のクリック、即時の再オープン、Escapeキーに続くTabキーの操作、およびダイアログ内のメニューをテストしてください。アニメーションが終わるまでブロックされたクリックをリトライするテストでは、最初のクリックが失われる問題を見逃す可能性があります。

## 検証ループ {#verification-loop}

Tab、Shift+Tab、Enter、Space、およびEscapeキーのみを使用して代表的な画面を操作してください。両方のテーマでフォーカスが視覚的に表示されることを確認し、次に拡大表示（ズーム）と狭いビューポートでのテストを行います。テストアプリケーションに対してリポジトリの`pnpm -F @omnitron-dev/prism test:a11y`スイートを実行し、独自の画面向けのチェックも追加してください。コンポーネントレベルの例については、[Reactのテスト](../../testing/react.md)を参照してください。
