---
sidebar_position: 7
id: "ja/frontend/prism/theme"
slug: "/ja/docs/frontend/prism/theme"
title: "テーマ"
description: "パレット、タイポグラフィ、シャドウ、ダークモード、プリセット。"
locale: "ja"
canonicalId: "frontend/prism/theme"
canonicalSha256: "3c4a18414827e790"
---

# テーマ {#theme}

Prismのテーマは、MUI v9のテーマに独自拡張（カスタムシャドウ、密度トークン、ブランドプリセット、実行時のプライマリカラー上書き）を加えたものです。ファクトリ関数は `createPrismTheme` で、少数の高レベルオプションから完全なMUIテーマを構築します。

```tsx
import { createPrismTheme } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({
  preset:       'luxury',   // brand palette (see Presets below)
  mode:         'dark',     // 'light' | 'dark' | 'system'
  primaryColor: '#7c4dff',  // runtime primary override (hex)
  borderRadius: 8,          // base radius in px (not `shape`)
  density:      'standard', // 'compact' | 'standard' | 'comfortable'
});
```

> ほとんどのアプリでは `createPrismTheme` を直接呼び出す必要はありません。`<PrismProvider>` が設定ストアからテーマを構築します。Reactの外部（SSR、Storybook、テストなど）でテーマが必要な場合にこのファクトリを使用してください。

## パレット {#palette}

`createPrismTheme` は生のMUI `palette` オブジェクトを受け取りません。代わりに `preset` と（任意で）`primaryColor` を指定すると、Prismがライト／ダークのカラースキームやチャネルバリアントを含む完全なパレットを構築します。生成される `theme.palette` は標準的なMUIパレットです：

```typescript
theme.palette = {
  mode: 'light' | 'dark',
  primary:   { main, light, dark, contrastText },
  secondary: { main, light, dark, contrastText },
  error / warning / info / success: { main, light, dark, contrastText },
  text:       { primary, secondary, disabled },
  background: { default, paper, neutral },   // 'neutral' for subtle section bg
  action:     { active, hover, selected, disabled, disabledBackground, focus },
  divider,
}
```

ブランドカラーを設定するには `primaryColor: '#7c4dff'` を渡します。Prismがライト／ダークのシェードとコントラストテキストを導出します。より深いカスタマイズを行う場合は、`overrides` オプション経由で生のMUIオプションを渡してください（`createPrismTheme({ overrides: { palette: { … } } })`）。

### セマンティックカラートークン {#semantic-colour-tokens}

アプリコード内での16進カラーコードの直接使用は避け、テーマトークンを使用してください：

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

これによりダークモードが自動的に機能し続け、コンポーネントコードに触れることなくリスキンできるようになります。

### 可読性の高いステータスサーフェス {#readable-status-surfaces}

StandardおよびSoftのAlert、Soft Chip、Soft Labelは共通のコントラストポリシーに従います。Prismはセマンティックカラートーンと `background.paper` 上に合成された半透明の塗りつぶしを比較し、利用可能な場合は4.5:1以上のコントラストを持つトーンを選択します。カラートークン自体は保持され、両方のスキームルールが出力されるため、カスタムCSS変数プレフィックスや動的なライト／ダーク切り替えも引き続き機能します。これは `PrismProvider` または `createPrismTheme` 配下で直接使用されるMUIの `Alert` および `Chip` も対象とします。

カスタムパレットでは、通常のMUIトーンロールとPrismの反転ダークスケールのどちらも使用できます。指定されたトーンのいずれも可読でない場合、またはブラウザ側でのみ色を解決できる場合、Prismは `text.primary` を使用します。反転ラベルはテーマの白サーフェスとグレーテキストのフォールバックを使用します。ブラウザで解決される色、カスタムの親背景、アプリケーションの `sx` による上書きについては、最終的なUIでのコントラスト確認が必要です。計算では半透明の塗りつぶしの下に不透明な `background.paper` があることを前提としています。

Alertの `color` はその見た目を上書きし、`severity` は引き続き意味とアイコンを選択します。たとえば、`<Alert severity="warning" color="error">` は警告アイコンとともにエラーパレットを使用します。状態を説明するには色だけでなくテキストも併用してください。

## タイポグラフィ {#typography}

Prismは3つのフォントファミリー（`@omnitron-dev/prism/theme` の `typography.fontFamily`）を定義し、`CreatePrismThemeOptions.fontSize` のデフォルト値を **`16`** px（`12–20` にクランプ）に設定しています：

- **`primary`**（本文・UI）：`'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`**（見出し `h1`–`h6`）：`'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`**（コード・表形式データ）：`'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key defaults from packages/prism/src/theme/typography.ts:
// fontSize: 16 (base px), htmlFontSize: 16
// h1: { fontSize: '3rem',    fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.025em' }
// h2: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.25 }
// subtitle1: { fontSize: '1rem',     fontWeight: 500, lineHeight: 1.5 }
// subtitle2: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.5 }
// body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.625 }
// body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.625 }
// caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.5 }
// overline:  { fontSize: '0.75rem',  fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }
// button:    { fontWeight: 600, textTransform: 'none' }
```

`<Typography>` または `sx` 経由で適用します：

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## スペーシング {#spacing}

`spacing: 8` は `theme.spacing(N) === 8 × N` ピクセルを意味します。`sx` ショートハンドでは数値をスペーシング単位として解釈します：

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

規約として、ピクセル値（`p: '16px'`）ではなくスペーシング単位（`p: 2`）を使用してください。これによりリズムの一貫性と調整可能性が保たれます。

## シェイプとシャドウ {#shape--shadows}

ベースとなる角丸半径は `borderRadius` オプション（px単位の数値）で設定します（`createPrismTheme({ borderRadius: 8 })`）。これは生成されたMUIテーマ上で `theme.shape.borderRadius` として公開されます。シャドウには `createShadows(primaryColor?, opacityMultiplier?)` によって生成される標準的な25段階のMUI `shadows` タプル（およびダークサーフェス用の `darkShadow`。`PrismTheme` は `customShadows` オブジェクトを**付与しません**）を使用します：

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`<Paper elevation={N}>` または `sx={{ boxShadow: 2 }}` を使って `theme.shadows` から段階を選択します。`@omnitron-dev/prism/theme` は、`generateColorScale`、`invertColorScale`、`getContrastRatio`、`getContrastText`、`lighten`、`darken`、`mix`、`hexToRgbChannel`、`cssVarRgba`、`PRESET_INHERENT_MODE`、`PRESET_DISPLAY_NAMES`、`getPresetDisplayName`、`syntaxHighlightStyles`、およびアニメーションキーフレーム（`spinKeyframes`、`pulseKeyframes`、`shimmerKeyframes`、`fadeInKeyframes`、`slideUpKeyframes`）などのカラー／mixinヘルパーもエクスポートしています。

## ダークモード {#dark-mode}

Prismは両方のMUIカラースキームをコンパイルします。コンポーネントは色にCSS変数を使用し、スキーム固有のルールには `theme.applyStyles('dark', styles)` を使用します。`theme.palette.mode` を使って描画スタイルを分岐すべきではありません。

`PrismProvider` は3つの明示的な所有権モデルをサポートします：

| 所有者 | プロバイダー設定 | 設定の更新方法 |
| --- | --- | --- |
| アプリケーション設定 | mode系プロップなし | `usePrismContext().setMode()` または設定ストア |
| 親コンポーネント | `mode` と `onModeChange` | 親が制御対象プロップを更新 |
| Webサイト設定 | `modeStorageKey` と任意の `defaultMode` | `usePrismContext().setMode()`（ネイティブMUIが永続化と同期を実施） |

`mode` と `modeStorageKey` を組み合わせないでください。制御された選択はグローバルなPrism設定ストアに書き込まれません。設定値は `light`、`dark`、または `system` であり、`theme.palette.mode` は解決されたパレットを表します。`toggleMode()` は現在の解決済みパレットの反対側を選択し、`setMode('system')` はOSの追従を復元します。

```tsx
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { IconButton } from '@omnitron-dev/prism/ui';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';

function ModeToggle() {
  const { settings, toggleMode } = usePrismContext();
  return (
    <IconButton aria-label="Switch colour theme" onClick={toggleMode}>
      <ThemeModeIcon mode={settings.mode} />
    </IconButton>
  );
}

export function App() {
  return <PrismProvider><ModeToggle /></PrismProvider>;
}
```

### 保存前に変更をプレビューする {#preview-before-saving}

`PrismProvider` は、ユーザーが **Save** を選択する前にカラー、コントラスト、プリセット、フォントサイズの変更を確認できるフォーム向けに `appearance` プロップを受け取ります。下書きはフォーム内に保持してください。プレビュー中のフィールドのみを渡し、ライトまたはダークをプレビューする場合は `mode` を別途渡します。**Cancel** を押すと下書きがクリアされ、保存済みの外観が復元されます。ページをリロードした場合も下書きは破棄されます。

リモート設定を保存するには、サーバーが下書きを受け入れるのを待ってから、`useSettingsStore.getState().updateSettings(values)` で確定した値を適用します。保存に失敗した場合は、再試行できるよう下書きを保持したままにします。[プロバイダー実装](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/prism/src/core/provider-root.tsx)

### RTLバンドルなしの固定LTRプロバイダー（`@omnitron-dev/prism/core/ltr`） {#fixed-ltr-provider}

実行時のRTL反転を必要としない左から右（LTR）表記のアプリケーションでは、`@omnitron-dev/prism/core` の代わりに `@omnitron-dev/prism/core/ltr` から `PrismProvider`、`PrismThemeScript`、`PrismThemeScriptContext`、`createPrismSsrThemeScope`、`PrismContext`、`usePrismContext` をインポートできます。LTRエントリは `stylis-plugin-rtl` をインポートすることなく、同じEmotionキャッシュ、パレット、ベースライン、ローカライゼーションを共有します：

- `features.rtl` は強制的に `false` になり、`theme.direction` は `'ltr'` のままになります。
- `defaultSettings.direction` は無視され、`setDirection()` は何もしない（no-op）ようになります。これにより、以前にストレージへ永続化されたRTL設定は上書きされることなくそのまま残ります。
- サーバーとクライアントのエントリ全体で一貫して `@omnitron-dev/prism/core/ltr` をインポートしてください。同じバンドル内のどこかで完全な `@omnitron-dev/prism/core` エントリをインポートすると、`stylis-plugin-rtl` が再びバンドルに取り込まれます。

### テーマのちらつき（FOUC）防止（SSR） {#flash-of-wrong-theme-prevention-ssr}

サーバーレイアウトとクライアントツリーで同じ `PrismProvider` 設定（`modeStorageKey` および `defaultMode`）を使用し、表示コンテンツより前に `PrismThemeScript` をレンダリングしてください。これはMUIの `InitColorSchemeScript` とプロバイダーの実際のセレクタを使用するため、別途サイト用のブートストラップ、ストレージリスナー、CSSパレットを追加しないでください。

```tsx
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import type { ReactNode } from 'react';

export function SiteTheme({ children }: { children: ReactNode }) {
  return (
    <PrismProvider modeStorageKey="site-theme" defaultMode="system">
      <PrismThemeScript modeStorageKey="site-theme" defaultMode="system" />
      {children}
    </PrismProvider>
  );
}
```

静的HTMLには両方のパレットが含まれます。小さな初期化スクリプトがReactの読み込み前に保存された設定を選択します。明示的な `system` デフォルトを指定した場合、JavaScriptやストレージへのアクセスがない閲覧者向けにCSSメディアクエリのフォールバックも出力されます。明示的なライト／ダーク設定および強制モードが優先されます。このスクリプトはCSPの `nonce` を受け取ります。プロバイダーの外部でレンダリングする場合は、一致する `attribute` を渡してください。

Lumenなどの収集型レンダラーでは、Prismは標準のクラスまたはデータ属性セレクタに対する低優先度のキャンバスルールも提供します。リテラルのパレット背景が設定されていれば、外部CSSが到着する前にブラウザが保存されたモードで背景を描画できます。CSS変数として表現された背景にはその定義が別途必要です。スクリプトとスタイルの両方のポリシーで同じnonceを許可してください。サイト独自のスタイルが優先されます。

初回ペイントを確認するには、システム設定がLightの状態でDarkを選択し、外部CSSを遅延させてリロードします。最初のクライアントモジュールが実行される前のドキュメント背景を検査してください。設定を逆にした場合とSystemを選択した場合でも同様に繰り返します。

アプリケーションパレットをカスタマイズするには、`themeOverrides={({ mode }) => ({ palette: ... })}` を渡します。ファクトリはこのコールバックを**両方**の具象モードに対して評価し、`system` に対しては評価しません。共通のタイポグラフィやコンポーネント定義は、そのコールバックのmodeに依存しないように保ってください。コンポーネントスタイルでは `theme.vars` と `theme.applyStyles()` を使用し、サーバーとクライアントの初期マークアップが安定するようにします。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## プリセット {#presets}

一般的なデザインテイストに合わせて事前調整されたパレットです。`preset` オプションで名前を指定して選択します：

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

利用可能なプリセット（`PRESET_NAMES`）：`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal`。すべてのプリセットが対になるライトパレットとダークパレットを提供します。プリセットの視覚的アイデンティティは選択されたモードを置き換えるものではありません。プリセットを選び、その上に `primaryColor`、`borderRadius`、`density` を重ねてください。

## 密度 {#density}

3段階の密度設定により、スペーシング、タイポグラフィ、コントロールサイズが調整されます：

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

テーブル、リスト、フォーム、ダイアログが自動的に連動します。情報密度の高い管理画面に便利です。

## Mixin {#mixins}

再利用可能なスタイルヘルパーです（ほとんどが `sx` にスプレッドできる `CSSObject` を返す関数です）：

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

組み込みのMixin（`mixins` オブジェクトのキー）：

| Mixin | 効果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | グラデーションテキスト塗りつぶし |
| `bgGradient({ direction, colors, ... })` | 線形グラデーション背景 |
| `bgBlur({ blur, color })` | 背景ぼかし（バックドロップブラー） |
| `borderGradient({ color, borderWidth, borderRadius })` | グラデーションボーダー |
| `maxLine({ lines, lineHeight })` | 省略記号付き複数行切り詰め |
| `scrollbarStyles(theme, { autoHide: true })` | テーマ対応ネイティブスクロールバー（精密ポインターではホバー／フォーカス時に表示） |
| `hideScrollX` / `hideScrollY` | スクロールバー非表示コンテナ（オブジェクト） |

（スタンドアロンのスクロールバー／省略記号ヘルパーも個別にエクスポートされています：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

広いヒットターゲットではなく内側のアイコンを円形のキーボードフォーカスアウトラインで囲みたいコンパクトなアイコン付きコントロールでは、`@omnitron-dev/prism/theme`（またはパッケージルート）からインポートした `iconFocusRingProps(options?: IconFocusRingOptions)` をフォーカス可能なボタンやリンクにスプレッドし、正方形のアイコンラッパーに `data-prism-focus-icon`（またはカスタムの `iconSelector`）を付与します：

```tsx
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { iconFocusRingProps, type IconFocusRingOptions } from '@omnitron-dev/prism/theme';

const ringOptions: IconFocusRingOptions = { offset: 2 };

export function CompactIconAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <ButtonBase aria-label={label} onClick={onClick} {...iconFocusRingProps(ringOptions)}>
      <Box component="span" data-prism-focus-icon sx={{ display: 'inline-flex' }}>
        ★
      </Box>
    </ButtonBase>
  );
}
```

`iconFocusRingProps` は `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }` を返します。`&:has(...)` を通じて `:focus-visible`／`.Mui-focusVisible` の円形アウトラインを一致する子孫アイコンへ移し、`forced-colors: active` 環境では `Highlight` に適応し、すでにキーボードフォーカスが当たっているコントロールをポインターでクリックした際にはリングを抑制し、`:has()` またはアイコンセレクタが存在しない場合でもグレースフルにフォールバックします。

## コンポーネントテーマの上書き {#components-theme-overrides}

`overrides` オプション経由で生のMUIコンポーネント上書きを渡します：

```typescript
createPrismTheme({
  overrides: {
    components: {
      MuiButton: {
        defaultProps:  { variant: 'contained', size: 'medium' },
        styleOverrides: {
          root: { borderRadius: 8, textTransform: 'none' },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined', size: 'small' },
      },
    },
  },
});
```

プロジェクト全体の規約（例：「すべてのボタンをcontainedにし、大文字変換を無効化する」）を強制するのに便利です。

## CSS変数のエクスポート {#css-variables-export}

Prismプロバイダー周辺のコンポーネントやCSSには、`var(--prism-palette-primary-main)` のようにMUIが出力する変数を使用してください。別のテーマジェネレーターを使わなくても、アクティブなカラースキームと設定されたプレフィックスに追従します。

`generateCssVariables(theme, config)` は、単一の解決済みパレットを非MUIコンシューマー向けの別個の変数辞書へと射影します：

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

戻り値はスタイルシート文字列ではなくオブジェクトです。ブラウザ環境では、このAPIは生成した射影をドキュメントにもインストールします。対になるSSRスキームを提供したり `PrismThemeScript` を置き換えたりするものではないため、プロバイダーと並行して第2のモード所有者として実行しないでください。

## アンチパターン {#anti-patterns}

- **コンポーネント内での 16 進カラーコードのハードコーディング。** ダークモードやテーマの切り替えが正しく機能するよう、
  `theme.palette.X` や `sx={{ color: 'primary.main' }}` を使用してください。
- **あらゆる場所での `px` 指定。** スペーシング単位を使用し、タイポグラフィには相対的な `rem` を使用してください。
- **ツリー内での複数の `<ThemeProvider>` の配置。** 継承の混乱や `CssBaseline` ルールの重複を引き起こします。
- **単発の色指定に対するコンポーネントごとの `styled()` の使用。** 単発のスタイルには `sx` を、繰り返し使用するパターンには `styled()` を使用してください。
- **モード所有者の競合。** 設定ストア、制御された親コンポーネント、またはネイティブの Web サイト永続化のいずれか 1 つを選択し、サイト独自のストレージやメディアクエリリスナーを追加しないでください。
- **`styleOverrides` での `:not(:first-of-type)` / `:nth-of-type` 兄弟セレクタの使用。** MUI v9 では従来の of-type パターンが廃止され、明示的な位置クラス（`ToggleButtonGroup` における `firstButton` / `middleButton` / `lastButton` や、その他のグループ化コンポーネントにおける同様のタグ）が採用されました。利用側がラッパー要素やフラグメントを追加すると of-type 形式はサイレントに誤動作するため、位置クラスが存在しない場合の汎用的な代替としては子要素の位置指定（`:first-child` / `:last-child` / `:nth-child`）を使用してください。
- **コンポーネントコードでの `forwardRef` ラッパーの使用。** React 19 では `ref` が props を通じて自動的に渡されるため、props インターフェースで `ref?: Ref<HTMLElement>` を宣言して直接使用してください。`forwardRef` も、それに伴う `displayName` の設定も不要です。

## 共有 Omnitron アイデンティティ — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console とこのドキュメントサイトはどちらも、`@omnitron-dev/prism/identity` を通じてパレットトークン、MUI テーマオーバーライド、およびベクターブランドマークを共有しています。

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';
import {
  omnitronTheme,
  OmnitronBrand,
  OmnitronMark,
  OmnitronSplash,
  omnitronTokens,
  omnitronCssVariables,
} from '@omnitron-dev/prism/identity';
import type { ReactNode } from 'react';

export function BrandedShell({ children }: { children: ReactNode }) {
  return (
    <PrismProvider themeOverrides={omnitronTheme}>
      <OmnitronBrand size={28} />
      <OmnitronMark size={24} state="loading" label="Syncing" />
      {children}
    </PrismProvider>
  );
}
```

| エクスポート | 用途 |
| --- | --- |
| `omnitronTheme({ mode })` | ライト／ダーク両対応の MUI オーバーライドと `--omni-*` CSS 変数のペアを返す `PrismProvider.themeOverrides` コールバック |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 生のカラー・フォント・角丸トークンおよび CSS 変数マップ（`OmnitronColorMode`: `'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` をサポートするアクセシブルな SVG マーク（画面外または `prefers-reduced-motion` 有効時はアニメーションを一時停止）およびペアとなるブランドロックアップ |
| `OmnitronSplash` | `OmnitronMark` を中心に構築された全面ローディングスプラッシュ |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | ファビコンや SSR シェル向けの生 SVG パスジオメトリおよび静的 SVG マークアップ |

## 厳選された UI プリミティブ — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` は、重いコンポーネントバンドルを取り込まずにテーマ適用済みのプリミティブを利用したいコンシューマー向けの、Prism の軽量な MUI v9 エントリポイント（116 個のエクスポート）です。`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar`、コア MUI サーフェス／入力コンポーネント（`Box`、`Stack`、`Paper`、`Button`、`IconButton`、`Typography`、`Dialog`、`Menu`、`Tooltip` など）、およびローカライズされた日付／時刻入力コンポーネント（`PrismDatePicker`、`PrismTimePicker`、`PrismDateTimePicker`、`datePickerEnUS`、`datePickerRuRU`）をエクスポートしています。

## アプリケーションアイコンファミリー {#application-icon-families}

`@omnitron-dev/prism/icons` の `PrismIconProvider` は、ポータルを含むレイアウト、エディタ、グラフ、および MUI スロットにセマンティックアイコンセットを提供します（`@omnitron-dev/prism/icons` は `createPrismIcon`、`DuotoneIcon`、および `AddIcon`、`SearchIcon`、`PanelCollapseIcon` をはじめとする 45 以上の名前付きセマンティックアイコンもエクスポートしています）。`icons` prop は部分的な `PrismIconSet` を受け取り、指定されていないスロットには親プロバイダーまたはバンドル済みのアイコンが保持されます。すべてのスロットをコンパイル時に網羅するには `Record<PrismIconName, PrismIconComponent>` を使用し、一覧を列挙するには `prismIconNames` を使用してください。提供されるコンポーネントは `SvgIconProps` を受け取り、SVG の ref をフォワードして MUI のアクセシビリティセマンティクスを保持します。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

アートワークの提供およびライセンス管理はアプリケーション側で行います。プロバイダーはアイコンのフェッチやレンダリング済み DOM の置換を行いません。コンポーネントレベルの MUI スロットおよび明示的なアイコン props が優先され、ネストされたプロバイダーは外側のセットを継承します。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのトークンでテーマ設定されるコンポーネント
- [レイアウト](./layouts.md) — `<DashboardLayout>` は密度設定を読み取ります
- [フックカタログ](./hooks-catalog.md) — `useSettingsStore`、テーマ対応フック
- [MUI v9 テーマ設定ドキュメント](https://mui.com/material-ui/customization/theming/) — 基盤となる仕組み
