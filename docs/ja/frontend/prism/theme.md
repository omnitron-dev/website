---
sidebar_position: 7
id: "ja/frontend/prism/theme"
slug: "/ja/docs/frontend/prism/theme"
title: "テーマ"
description: "パレット、タイポグラフィ、シャドウ、ダークモード、プリセット。"
locale: "ja"
canonicalId: "frontend/prism/theme"
canonicalSha256: "f22ea63bcdecddf8"
---

# テーマ {#theme}

Prism のテーマは、MUI v9 のテーマに拡張機能（カスタムシャドウ、密度トークン、ブランドプリセット、実行時のプライマリカラー上書き）を加えたものです。ファクトリ関数は `createPrismTheme` であり、少数の高レベルなオプションから完全な MUI テーマを構築します。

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

> ほとんどのアプリでは `createPrismTheme` を直接呼び出すことはありません。`<PrismProvider>` が設定ストアからテーマを自動的に構築します。React の外部（SSR、Storybook、テストなど）でテーマが必要な場合に、このファクトリ関数を使用してください。

## パレット {#palette}

`createPrismTheme` は生の MUI `palette` オブジェクトを受け取りません。代わりに `preset` と（任意で）`primaryColor` を指定すると、Prism がライト／ダークのカラースキームやチャネルバリアントを含む完全なパレットを自動的に構築します。生成される `theme.palette` は標準の MUI パレットです。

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

ブランドカラーを設定するには `primaryColor: '#7c4dff'` を渡します。Prism がライト／ダークのシェードおよびコントラストテキストを自動的に導出します。より詳細なカスタマイズを行う場合は、`overrides` オプションを通じて生の MUI オプションをそのまま渡してください（`createPrismTheme({ overrides: { palette: { … } } })`）。

### セマンティックカラートークン {#semantic-colour-tokens}

アプリコード内で 16 進数カラーコード（hex）を直接使用するのは避け、テーマトークンを使用してください。

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

これによりダークモードが自動的に機能し続け、コンポーネントのコードに触れることなくリスキン（外観の切り替え）が可能になります。

### 読みやすいステータスサーフェス {#readable-status-surfaces}

標準およびソフトスタイルのアラート、ソフトチップ、ソフトラベルは、共通のコントラストポリシーに従います。Prism は、セマンティックカラーのトーンを `background.paper` 上に合成された半透明の塗りつぶし色と比較し、利用可能な場合は少なくとも 4.5:1 のコントラスト比を持つトーンを選択します。カラートークンを保持したまま両方のスキームルールを出力するため、カスタム CSS 変数プレフィックスやライブでのライト／ダーク切り替えも引き続き機能します。これは、`PrismProvider` または `createPrismTheme` の配下で直接使用される MUI の `Alert` や `Chip` にも適用されます。

カスタムパレットでは、通常の MUI トーンロールまたは Prism の反転ダークスケールのいずれかを使用できます。指定されたトーンの中に読みやすいものがない場合、またはブラウザーでのみ解決可能な色の場合は、Prism は `text.primary` を使用します。反転ラベルはテーマのホワイトサーフェスとグレーテキストのフォールバックを使用します。ブラウザーで解決される色、カスタムの親背景、アプリケーションの `sx` による上書きについては、最終的な UI でコントラストの確認が必要です。この計算では、半透明の塗りつぶしの下に不透明な `background.paper` があることを前提としています。

アラートの `color` は外観を上書きしますが、意味とアイコンは引き続き `severity` によって選択されます。たとえば、`<Alert severity="warning" color="error">` はエラーパレットと警告アイコンを使用します。状態を説明する際は、色だけでなくテキストも併用してください。

## タイポグラフィ {#typography}

Prism は 3 つのフォントファミリー（`@omnitron-dev/prism/theme` の `typography.fontFamily`）を定義しており、`CreatePrismThemeOptions.fontSize` のデフォルト値は **`16`** px（`12–20` の範囲にクランプ）です。

- **`primary`**（本文 & UI）: `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`**（見出し `h1`–`h6`）: `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`**（コード & 表形式データ）: `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

`<Typography>` または `sx` を通じて適用します。

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## スペーシング {#spacing}

`spacing: 8` は、`theme.spacing(N) === 8 × N` ピクセルであることを意味します。`sx` のショートハンドは数値をスペーシング単位として解釈します。

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

規約: ピクセル値（`p: '16px'`）ではなくスペーシング単位（`p: 2`）を使用してください。これにより、一貫性と調整のしやすさが保たれます。

## シェイプとシャドウ {#shape--shadows}

`borderRadius` オプション（px 単位の数値）で基本の角丸半径を設定します（例: `createPrismTheme({ borderRadius: 8 })`）。これは生成された MUI テーマの `theme.shape.borderRadius` として公開されます。シャドウには、`createShadows(primaryColor?, opacityMultiplier?)` によって生成される標準の 25 段階の MUI `shadows` タプル（およびダークサーフェス用の `darkShadow`）が使用されます（`PrismTheme` は `customShadows` オブジェクトをアタッチ**しません**）。

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`<Paper elevation={N}>` または `sx={{ boxShadow: 2 }}` を使用して、`theme.shadows` から段階を選択します。`@omnitron-dev/prism/theme` はまた、`generateColorScale`、`invertColorScale`、`getContrastRatio`、`getContrastText`、`lighten`、`darken`、`mix`、`hexToRgbChannel`、`cssVarRgba`、`PRESET_INHERENT_MODE`、`PRESET_DISPLAY_NAMES`、`getPresetDisplayName`、`syntaxHighlightStyles` などのカラーおよびミックスインヘルパーや、アニメーションキーフレーム（`spinKeyframes`、`pulseKeyframes`、`shimmerKeyframes`、`fadeInKeyframes`、`slideUpKeyframes`）もエクスポートしています。

## ダークモード {#dark-mode}

Prism は両方の MUI カラースキームをコンパイルします。コンポーネントは色に CSS 変数を使用し、スキーム固有のルールには `theme.applyStyles('dark', styles)` を使用します。`theme.palette.mode` を使ってレンダリングスタイルを選択すべきではありません。

`PrismProvider` は 3 つの明示的な所有権モデルをサポートしています。

| 所有者 | プロバイダー設定 | 設定の更新方法 |
| --- | --- | --- |
| アプリケーション設定 | モード関連の props なし | `usePrismContext().setMode()` または設定ストア |
| 親コンポーネント | `mode` および `onModeChange` | 親が制御された（controlled）prop を更新 |
| ウェブサイト設定 | `modeStorageKey` および任意の `defaultMode` | `usePrismContext().setMode()`（ネイティブ MUI が永続化および同期を実行） |

`mode` と `modeStorageKey` を併用しないでください。制御された（controlled）選択は、グローバルの Prism 設定ストアに書き込まれません。設定値は `light`、`dark`、または `system` であり、`theme.palette.mode` が解決されたパレットになります。`toggleMode()` は現在解決されているパレットとは反対のパレットを選択し、`setMode('system')` は OS の設定への追従を復元します。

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

`PrismProvider` は、ユーザーが **Save**（保存）を選択する前に、カラー、コントラスト、プリセット、またはフォントサイズの変更を確認したいフォーム向けに `appearance` prop を受け取ります。下書き（ドラフト）はフォーム内に保持してください。プレビュー中のフィールドのみを渡し、ライトまたはダークをプレビューする場合は `mode` を別途渡します。**Cancel**（キャンセル）を押すと下書きがクリアされ、保存済みの外観が復元されます。ページをリロードした場合も下書きは破棄されます。

リモートの設定を保存するには、サーバーが下書きを受け入れるのを待ってから、`useSettingsStore.getState().updateSettings(values)` で確定した値を適用します。保存に失敗した場合は、再試行できるよう下書きを保持してください。[プロバイダーの実装](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### 意図しないテーマのちらつき（FOUC）防止（SSR） {#flash-of-wrong-theme-prevention-ssr}

サーバーレイアウトとクライアントツリーで同じ `PrismProvider` 設定（`modeStorageKey` と `defaultMode`）を使用し、表示コンテンツの前に `PrismThemeScript` をレンダリングしてください。これには MUI の `InitColorSchemeScript` とプロバイダーの実際のセレクターが使用されるため、別途サイトブートストラップ、ストレージリスナー、または CSS パレットを追加しないでください。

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

両方のパレットが静的 HTML に含まれます。小さな初期化スクリプトが、React の読み込み前に保存された設定を選択します。明示的に `system` をデフォルトにした場合は、JavaScript やストレージへのアクセスがない環境向けに CSS メディアフォールバックも出力されます。明示的なライト／ダーク設定および強制モードが優先されます。スクリプトは CSP の `nonce` を受け取ります。プロバイダーの外部でレンダリングする場合は、一致する `attribute` を渡してください。

Lumen のような収集型レンダラーでは、Prism は標準のクラスセレクターまたはデータ属性セレクター向けの低優先度キャンバスルールも提供します。リテラル値のパレット背景を使用すれば、外部 CSS が到着する前にブラウザーが保存されたモードで描画できます。CSS 変数として表現された背景には、引き続きその定義が必要です。スクリプトポリシーとスタイルポリシーの両方で同じ nonce を許可してください。サイト独自のスタイルが優先されます。

初回ペイントを検証するには、Light を使用しているシステムで Dark を選択し、外部 CSS の読み込みを遅延させてリロードします。最初のクライアントモジュールが実行される前にドキュメントの背景を確認してください。設定を逆にした場合と System を選択した場合でも同様に繰り返します。

アプリケーションパレットを指定するには、`themeOverrides={({ mode }) => ({ palette: ... })}` を渡します。ファクトリはそのコールバックを**両方の**具体的なモードに対して評価し、`system` に対して評価することはありません。共通のタイポグラフィやコンポーネント定義は、そのコールバックのモードに依存しないようにしてください。コンポーネントのスタイルは `theme.vars` と `theme.applyStyles()` を使用するため、サーバーとクライアントの初期マークアップは安定したまま保たれます。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## プリセット {#presets}

一般的なデザインテイスト向けに事前調整されたパレットです。`preset` オプションで名前を指定して選択します。

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

利用可能なプリセット（`PRESET_NAMES`）: `default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal`。すべてのプリセットは、ペアになったライトパレットとダークパレットを提供します。プリセットのビジュアルアイデンティティは、選択されたモードを置き換えるものではありません。プリセットを選択したうえで、`primaryColor`、`borderRadius`、`density` を重ねて指定してください。

## 密度 {#density}

3 種類の密度により、スペーシング、タイポグラフィ、およびコントロールサイズを調整できます。

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

テーブル、リスト、フォーム、ダイアログが自動的に対応します。情報密度の高い管理画面で便利です。

## ミックスイン {#mixins}

再利用可能なスタイルヘルパーです（ほとんどは `sx` にスプレッドして使用する `CSSObject` を返す関数です）。

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

組み込みミックスイン（`mixins` オブジェクト上のキー）:

| ミックスイン | 効果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | テキストのグラデーション塗りつぶし |
| `bgGradient({ direction, colors, ... })` | 線形グラデーション背景 |
| `bgBlur({ blur, color })` | 背景ぼかし（バックドロップブラー） |
| `borderGradient({ color, borderWidth, borderRadius })` | グラデーションボーダー |
| `maxLine({ lines, lineHeight })` | 省略記号（`...`）付きの複数行切り捨て |
| `scrollbarStyles(theme, { autoHide: true })` | ネイティブテーマ対応スクロールバー（高精度ポインターでのホバー／フォーカス時に表示） |
| `hideScrollX` / `hideScrollY` | スクロールバー非表示コンテナー（オブジェクト） |

（独立したスクロールバー／省略記号ヘルパーも名前付きでエクスポートされています: `customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

## コンポーネントのテーマ上書き {#components-theme-overrides}

`overrides` オプションを通じて生の MUI コンポーネント上書き設定を渡します。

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

プロジェクト全体の規約（例: 「すべてのボタンを `contained` にし、大文字変換を無効にする」）を強制したい場合に便利です。

## CSS 変数のエクスポート {#css-variables-export}

Prism プロバイダー周辺のコンポーネントや CSS では、`var(--prism-palette-primary-main)` のように MUI が出力する変数を使用してください。これらは別のテーマジェネレーターを使うことなく、アクティブなカラースキームと設定されたプレフィックスに追従します。

`generateCssVariables(theme, config)` は、解決された単一のパレットを非 MUI コンシューマー向けの独立した変数辞書へと射影します。

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

戻り値はスタイルシートの文字列ではなくオブジェクトです。ブラウザー環境では、この API はその射影結果をドキュメントにも適用します。ペアになった SSR スキームを提供するものではなく、`PrismThemeScript` の代替にもなりません。プロバイダーと並べて第 2 のモード所有者として実行しないでください。

## アンチパターン {#anti-patterns}

- **コンポーネント内のハードコードされた 16 進数カラーコード:** ダークモードとテーマ切り替えが機能するよう、`theme.palette.X` や `sx={{ color: 'primary.main' }}` を使用してください。
- **あらゆる場所での `px` 指定:** スペーシング単位を使用し、タイポグラフィには相対単位の `rem` を使用してください。
- **ツリー内の複数の `<ThemeProvider>`:** 継承が混乱し、`CssBaseline` ルールが重複します。
- **単発の色指定に対するコンポーネントごとの `styled()`:** 単発の指定には `sx` を、繰り返すパターンには `styled()` を優先してください。
- **競合するモード所有者:** 設定ストア、制御された親コンポーネント、またはネイティブのウェブサイト永続化のいずれかを選択し、サイト独自のストレージリスナーやメディアリスナーを追加しないでください。
- **`styleOverrides` 内での `:not(:first-of-type)` / `:nth-of-type` 兄弟セレクター:** MUI v9 では、従来の of-type パターンが廃止され、明示的な位置クラス（`ToggleButtonGroup` の `firstButton` / `middleButton` / `lastButton` や、他のグループ化コンポーネントの同様のタグ）が採用されています。of-type 形式は、コンシューマーがラッパー要素やフラグメントを追加すると暗黙的に誤動作します。位置クラスが存在しない場合の汎用的な代替としては、子要素の位置に基づくセレクター（`:first-child` / `:last-child` / `:nth-child`）を使用してください。
- **コンポーネントコード内の `forwardRef` ラッパー:** React 19 は `ref` を props 経由で自動的に受け渡すため、props インターフェースに `ref?: Ref<HTMLElement>` を宣言して直接使用してください。`forwardRef` や後続の `displayName` 設定は不要です。

## 共有 Omnitron アイデンティティ — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console とこのドキュメントサイトはどちらも、パレットトークン、MUI テーマオーバーライド、およびベクターブランドマークを `@omnitron-dev/prism/identity` を通じて共有しています：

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
| `omnitronTheme({ mode })` | ライト / ダークのペアとなる MUI オーバーライドと `--omni-*` CSS 変数を返す `PrismProvider.themeOverrides` コールバック |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 生のカラー、フォント、角丸トークンおよび CSS 変数マップ（`OmnitronColorMode`: `'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` をサポートするアクセシブルな SVG マーク（画面外または `prefers-reduced-motion` 設定時はアニメーションを一時停止）と、それに対になるブランドロックアップ |
| `OmnitronSplash` | `OmnitronMark` を中心に構築された全面ローディングスプラッシュ |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | ファビコンや SSR シェル向けの生 SVG パスジオメトリおよび静的 SVG マークアップ |

## 厳選された UI プリミティブ — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` は、重いコンポーネントバンドルを取り込まずにテーマ設定されたプリミティブを利用したいコンシューマー向けの、Prism の軽量な MUI v9 エントリーポイント（116 個のエクスポート）です。`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`Scrollbar`、主要な MUI サーフェス / 入力コンポーネント（`Box`、`Stack`、`Paper`、`Button`、`IconButton`、`Typography`、`Dialog`、`Menu`、`Tooltip` など）、およびローカライズされた日付 / 時刻入力コンポーネント（`PrismDatePicker`、`PrismTimePicker`、`PrismDateTimePicker`、`datePickerEnUS`、`datePickerRuRU`）をエクスポートしています。

## アプリケーションアイコンファミリー {#application-icon-families}

`@omnitron-dev/prism/icons` の `PrismIconProvider` は、ポータルを含むレイアウト、エディター、グラフ、および MUI スロットにセマンティックアイコンセットを提供します（`@omnitron-dev/prism/icons` はさらに `createPrismIcon`、`DuotoneIcon`、および `AddIcon`、`SearchIcon`、`PanelCollapseIcon` などの 45 種類以上の名前付きセマンティックアイコンもエクスポートしています）。`icons` prop は部分的な `PrismIconSet` を受け取り、指定されていないスロットには親またはバンドル済みのアイコンがそのまま使われます。すべてのスロットをコンパイル時に網羅するには `Record<PrismIconName, PrismIconComponent>` を使用し、それらを列挙するには `prismIconNames` を使用してください。提供されたコンポーネントは `SvgIconProps` を受け取り、SVG の ref をフォワードし、MUI のアクセシビリティセマンティクスを保持します。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

アートワークの提供およびライセンス管理はアプリケーション側で行います。プロバイダーがアイコンをフェッチしたり、レンダリングされた DOM を置き換えたりすることはありません。コンポーネントレベルの MUI スロットおよび明示的なアイコン prop が優先され、ネストされたプロバイダーは外側のセットを継承します。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのトークンでテーマ設定されたコンポーネント
- [レイアウト](./layouts.md) — `<DashboardLayout>` は密度設定を参照します
- [フックカタログ](./hooks-catalog.md) — `useSettingsStore`、テーマ対応フック
- [MUI v9 テーマドキュメント](https://mui.com/material-ui/customization/theming/) — 基盤となる仕組み
