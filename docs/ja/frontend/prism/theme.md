---
sidebar_position: 7
id: "ja/frontend/prism/theme"
slug: "/ja/docs/frontend/prism/theme"
title: "テーマ"
description: "パレット、タイポグラフィ、シャドウ、ダークモード、プリセット。"
locale: "ja"
canonicalId: "frontend/prism/theme"
canonicalSha256: "39a3d0925456a44a"
---

# テーマ {#theme}

Prism のテーマは、MUI v9 のテーマに独自の拡張（カスタムシャドウ、密度トークン、ブランドプリセット、実行時のプライマリカラー上書き）を加えたものです。ファクトリ関数は `createPrismTheme` で、少数の高レベルなオプションから完全な MUI テーマを構築します。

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

> ほとんどのアプリケーションでは `createPrismTheme` を直接呼び出す必要はありません。`<PrismProvider>` が設定ストアから自動的にテーマを構築します。React の外部（SSR、Storybook、テストなど）でテーマが必要な場合にのみ、このファクトリ関数を使用してください。`@mui/material/locale` のすべてのカタログがバンドルされるのを避けるには、`<PrismProvider muiLocale={enUS}>` のように特定の MUI `Localization` オブジェクトを渡すか（`@omnitron-dev/prism/core` と `/core/ltr` の両方でサポートされており、デフォルトは `enUS` です）、`@omnitron-dev/prism/theme` から `createPrismThemeWithLocale(locale, options)` を呼び出してください（文字列ベースの `createPrismTheme({ locale })` は完全なロケールレジストリを保持します）。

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

ブランドカラーを設定するには `primaryColor: '#7c4dff'` を渡します。Prism がライト／ダークのシェードとコントラストテキストを自動で導出します。さらに詳細なカスタマイズを行う場合は、`overrides` オプションを通じて生の MUI オプションを渡してください（`createPrismTheme({ overrides: { palette: { … } } })`）。

### セマンティックカラートークン {#semantic-colour-tokens}

アプリケーションコード内で 16 進数カラーコードを直接記述するのは避け、テーマトークンを使用してください。

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

これにより、ダークモードが自動的に機能し続けるだけでなく、コンポーネントのコードを変更せずにテーマの着せ替えを行えます。

### 読みやすいステータスサーフェス {#readable-status-surfaces}

Standard および Soft アラート、Soft チップ、Soft ラベルは共通のコントラストポリシーに従います。Prism は、セマンティックカラートーンを `background.paper` 上に合成した半透明の塗りつぶし色と比較し、利用可能な場合は 4.5:1 以上のコントラスト比を持つトーンを選択します。この際、カラートークンを保持したまま両方のスキームルールを出力するため、カスタム CSS 変数プレフィックスや動的なライト／ダーク切り替えも引き続き機能します。これは `PrismProvider` または `createPrismTheme` の配下で直接使用される MUI の `Alert` および `Chip` にも適用されます。

カスタムパレットでは、通常の MUI トーナルロールと Prism の反転ダークスケールのどちらでも使用できます。指定されたトーンのいずれも十分な可読性を満たさない場合や、色がブラウザによってのみ解決可能な場合、Prism は `text.primary` を使用します。反転ラベルは、テーマの白サーフェスとグレーテキストのフォールバックを使用します。ブラウザによって解決される色、カスタムの親背景、およびアプリケーション側の `sx` による上書きについては、最終的な UI でのコントラスト確認が必要です。計算では、半透明の塗りつぶしの背後に不透明な `background.paper` があることを前提としています。

アラートの `color` は見た目を上書きしますが、意味とアイコンは引き続き `severity` によって選択されます。たとえば、`<Alert severity="warning" color="error">` は、エラーパレットの配色と警告アイコンを組み合わせて表示します。状態を説明する際は、色だけでなくテキストも併用してください。

## タイポグラフィ {#typography}

Prism では 3 つのフォントファミリーを定義しています（`@omnitron-dev/prism/theme` 内の `typography.fontFamily`）。`createPrismTheme` は MUI のデフォルトの `typography.fontSize`（`14`）を変更しません。実行時のルート `rem` スケーリング（`12–20` px、デフォルトは `16`）は `useSettingsStore` によって管理され、`PrismProvider` により `<html>` に適用されます。

- **`primary`**（本文および UI）: `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`**（見出し `h1`–`h6`）: `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`**（コードおよび表形式データ）: `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key variant defaults from packages/prism/src/theme/typography.ts:
// (MUI's default fontSize: 14 / htmlFontSize: 16 are not overridden here;
//  root 12–20 px scaling is driven by PrismProvider + useSettingsStore.)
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

`<Typography>` または `sx` を使用して適用します。

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## スペーシング {#spacing}

`spacing: 8` の場合、`theme.spacing(N) === 8 × N` ピクセルになります。`sx` のショートハンドでは、数値がスペーシング単位として解釈されます。

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

規約として、ピクセル値（`p: '16px'`）ではなくスペーシング単位（`p: 2`）を使用してください。これにより、一貫したリズムを保ちながら後から調整しやすくなります。

## シェイプとシャドウ {#shape--shadows}

`borderRadius` オプション（px 単位の数値）で基本の角丸を設定します（例: `createPrismTheme({ borderRadius: 8 })`）。これは生成された MUI テーマの `theme.shape.borderRadius` に反映されます。シャドウには、`createShadows(primaryColor?, opacityMultiplier?)` によって生成される標準の 25 段階の MUI `shadows` タプルを使用します（ダークサーフェス用の `darkShadow` も含まれます。`PrismTheme` は `customShadows` オブジェクトを**付与しません**）。

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`theme.shadows` から段階を指定するには、`<Paper elevation={N}>` または `sx={{ boxShadow: 2 }}` を使用します。`@omnitron-dev/prism/theme` では、`generateColorScale`、`invertColorScale`、`getContrastRatio`、`getContrastText`、`lighten`、`darken`、`mix`、`hexToRgbChannel`、`cssVarRgba`、`PRESET_INHERENT_MODE`、`PRESET_DISPLAY_NAMES`、`getPresetDisplayName`、`syntaxHighlightStyles` などのカラーおよびミックスインヘルパーもエクスポートしています。

## ダークモード {#dark-mode}

Prism は両方の MUI カラースキームをコンパイルします。コンポーネントでは、色に CSS 変数を使用し、スキーム固有のルールには `theme.applyStyles('dark', styles)` を使用します。`theme.palette.mode` を使って描画スタイルを分岐させるべきではありません。

`PrismProvider` は、3 つの明示的な所有モデルをサポートしています。

| 所有者 | プロバイダー設定 | 設定の更新方法 |
| --- | --- | --- |
| アプリケーション設定 | mode 関連の props を指定しない | `usePrismContext().setMode()` または設定ストア |
| 親コンポーネント | `mode` および `onModeChange` | 親コンポーネントが制御された prop を更新 |
| ウェブサイト設定 | `modeStorageKey` および任意の `defaultMode` | `usePrismContext().setMode()`。ネイティブ MUI が永続化と同期を担当 |

`mode` と `modeStorageKey` を組み合わせて使用しないでください。制御モードでの選択は、グローバルな Prism 設定ストアには書き込まれません。設定値は `light`、`dark`、または `system` であり、`theme.palette.mode` は解決されたパレットです。`toggleMode()` は現在解決されているパレットの反対側を選択し、`setMode('system')` は OS の設定への追従を復元します。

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

### 保存前の変更プレビュー {#preview-before-saving}

`PrismProvider` は、ユーザーが **Save** を選択する前に色、コントラスト、プリセット、フォントサイズの変更を確認できるフォーム向けに `appearance` prop を受け取ります。下書きはフォーム内に保持してください。プレビュー中のフィールドのみを渡し、ライト／ダークをプレビューする場合は `mode` を別途渡します。**Cancel** を選択すると下書きがクリアされ、保存済みの外観に戻ります。ページを再読み込みした場合も下書きは破棄されます。

リモートの設定を保存するには、サーバーが下書きを受け入れるのを待ってから、`useSettingsStore.getState().updateSettings(values)` で確定済みの値を適用してください。保存に失敗した場合は、再試行できるよう下書きを保持したままにします。[Provider implementation](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/prism/src/core/provider-root.tsx)

### RTL バンドルを含まない固定 LTR プロバイダー（`@omnitron-dev/prism/core/ltr`） {#fixed-ltr-provider}

実行時の RTL 反転を必要としない左横書き（LTR）アプリケーションでは、`@omnitron-dev/prism/core` の代わりに `@omnitron-dev/prism/core/ltr` から `PrismProvider`、`PrismThemeScript`、`PrismThemeScriptContext`、`createPrismSsrThemeScope`、`PrismContext`、`usePrismContext` をインポートできます。LTR エントリは、`stylis-plugin-rtl` をインポートせずに同じ Emotion キャッシュ、パレット、ベースライン、ローカライゼーションを共有します。

- `features.rtl` は強制的に `false` になり、`theme.direction` は `'ltr'` のまま維持されます。
- `defaultSettings.direction` は無視され、`setDirection()` は no-op となるため、ストレージに以前永続化されていた RTL 設定があっても上書きされずそのまま残ります。
- サーバーとクライアントのエントリ全体で一貫して `@omnitron-dev/prism/core/ltr` をインポートしてください。同じバンドル内のどこかで完全な `@omnitron-dev/prism/core` エントリをインポートすると、`stylis-plugin-rtl` が再びバンドルに含まれてしまいます。

### FOUC（誤ったテーマの一時表示）の防止（SSR） {#flash-of-wrong-theme-prevention-ssr}

サーバーレイアウトとクライアントツリーで同じ `PrismProvider` 設定（`modeStorageKey` および `defaultMode`）を使用し、表示コンテンツの前に `PrismThemeScript` をレンダリングしてください。これは MUI の `InitColorSchemeScript` とプロバイダーの実際のセレクターを使用するため、別途サイトのブートストラップ、ストレージリスナー、CSS パレットを追加しないでください。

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

静的 HTML には両方のパレットが含まれています。小さな初期化スクリプトが、React の読み込み前に保存済みの設定を選択します。明示的な `system` デフォルトを指定した場合は、JavaScript やストレージアクセスがない環境向けに CSS メディアクエリのフォールバックも出力されます。明示的なライト／ダーク設定および強制モードが優先されます。スクリプトは CSP の `nonce` を受け取ります。プロバイダーの外部でレンダリングする場合は、対応する `attribute` を渡してください。

Lumen のような収集型レンダラーでは、Prism は標準のクラスセレクターまたは data 属性セレクターに対して低優先度のキャンバスルールも提供します。リテラル値のパレット背景を使用している場合、ブラウザは外部 CSS が到着する前に保存済みのモードで描画できます。CSS 変数として表された背景にはその定義が引き続き必要です。スクリプトとスタイルの両方のポリシーで同じ nonce を許可してください。サイト独自のスタイルが優先されます。

初回ペイントを検証するには、Light を使用しているシステム上で Dark を選択し、外部 CSS の読み込みを遅延させてリロードしてください。最初のクライアントモジュールが実行される前にドキュメントの背景を確認します。設定を逆にした場合と System を選択した場合でも同様に繰り返して確認してください。

アプリケーションパレットを指定するには、`themeOverrides={({ mode }) => ({ palette: ... })}` を渡します。ファクトリはそのコールバックを **両方** の具象モードに対して評価し、`system` に対しては評価しません。共通のタイポグラフィやコンポーネント定義は、そのコールバックの mode に依存しないようにしてください。コンポーネントスタイルでは `theme.vars` と `theme.applyStyles()` を使用することで、サーバーとクライアントの初期マークアップの一貫性を保つことができます。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## プリセット {#presets}

一般的な美観に合わせてあらかじめ調整されたパレットです。`preset` オプションで名前を指定して選択します。

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

利用可能なプリセット（`PRESET_NAMES`）は、`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal` です。すべてのプリセットには対になるライトパレットとダークパレットが用意されています。プリセットのビジュアルアイデンティティは、選択されたモードを置き換えるものではありません。プリセットを選択したうえで、その上に `primaryColor`、`borderRadius`、`density` を重ねて設定できます。

## 密度（Density） {#density}

3 段階の密度により、スペーシング、タイポグラフィ、コントロールサイズを調整できます。

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

テーブル、リスト、フォーム、ダイアログが自動的に連動します。情報密度の高い管理画面に便利です。

## ミックスイン {#mixins}

再利用可能なスタイルヘルパーです（ほとんどは `sx` にスプレッドできる `CSSObject` を返す関数です）。

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

組み込みのミックスイン（`mixins` オブジェクトのキー）は次のとおりです。

| ミックスイン | 効果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | グラデーションのテキスト塗りつぶし |
| `bgGradient({ direction, colors, ... })` | 線形グラデーション背景 |
| `bgBlur({ blur, color })` | 背景のぼかし（Backdrop blur） |
| `borderGradient({ color, borderWidth, borderRadius })` | グラデーションボーダー |
| `maxLine({ lines, lineHeight })` | 省略記号付きの複数行テキスト切り詰め |
| `scrollbarStyles(theme, { autoHide: true })` | テーマ対応のネイティブスクロールバー（高精度ポインターでのホバー／フォーカス時に表示） |
| `hideScrollX` / `hideScrollY` | スクロールバーを非表示にするコンテナ（オブジェクト） |

（スクロールバーや省略記号用のスタンドアロンヘルパーとして、`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin` も名前付きでエクスポートされています。）

広いヒットターゲット全体ではなく内側のアイコンを囲む円形のキーボードフォーカス枠が必要なコンパクトなアイコン付きコントロールでは、`@omnitron-dev/prism/theme`（またはパッケージルート）から `iconFocusRingProps(options?: IconFocusRingOptions)` をフォーカス可能なボタンまたはリンクにスプレッドし、正方形のアイコンラッパーに `data-prism-focus-icon`（またはカスタムの `iconSelector`）を付与してください。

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

`iconFocusRingProps` は `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }` を返します。これは `&:has(...)` を介して `:focus-visible` / `.Mui-focusVisible` の円形アウトラインを一致する子孫アイコンへ移動させ、`forced-colors: active` の環境では `Highlight` に適応し、すでにキーボードフォーカスされているコントロールをポインターでクリックした際にはリングを抑制し、`:has()` やアイコンセレクターが存在しない場合でも優雅にフォールバックします。

## コンポーネントテーマの上書き {#components-theme-overrides}

`overrides` オプションを通じて生の MUI コンポーネント上書きを渡します。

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

プロジェクト全体の規約（例：「すべてのボタンを contained にし、大文字変換を無効化する」）を強制するのに便利です。

## CSS 変数のエクスポート {#css-variables-export}

Prism プロバイダー配下のコンポーネントや CSS では、`var(--prism-palette-primary-main)` のように MUI が出力する変数を使用してください。これらの変数は、別のテーマジェネレーターを使わなくても、アクティブなカラースキームと設定されたプレフィックスに追従します。

`generateCssVariables(theme, config)` は、単一の解決済みパレットを MUI 以外のコンシューマー向けに独立した変数辞書へと射影します:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

戻り値はスタイルシートの文字列ではなくオブジェクトです。ブラウザー環境では、この API はその射影をドキュメントにも適用します。ペアとなる SSR スキームの提供や `PrismThemeScript` の置き換えは行わないため、プロバイダーと並べて第 2 のモード所有者として実行しないでください。

## アンチパターン {#anti-patterns}

- **コンポーネント内での 16 進数カラーのハードコーディング。** ダークモードおよびテーマの切り替えが機能するように、`theme.palette.X` / `sx={{ color: 'primary.main' }}` を使用してください。
- **あらゆる場所での `px` の使用。** スペーシング単位を使用し、タイポグラフィには相対単位の `rem` を使用してください。
- **ツリー内の複数の `<ThemeProvider>`。** 継承が混乱し、`CssBaseline` のルールが重複します。
- **単発の色指定に対するコンポーネントごとの `styled()`。** 単発のスタイルには `sx` を優先し、繰り返し使われるパターンには `styled()` を使用してください。
- **競合するモード所有者。** 設定ストア、制御された親コンポーネント、またはネイティブの Web サイト永続化のいずれかを選択し、サイト独自のストレージ／メディアリスナーを追加しないでください。
- **`styleOverrides` における `:not(:first-of-type)` / `:nth-of-type` 兄弟セレクター。** MUI v9 では従来の of-type パターンが廃止され、明示的な位置クラス（`ToggleButtonGroup` の `firstButton` / `middleButton` / `lastButton` や、他のグループ化コンポーネントの同様のタグ）が採用されました。コンシューマーがラッパー要素やフラグメントを追加すると of-type 形式は静かに誤動作します。位置クラスが存在しない場合の汎用的な代替手段としては、子要素の位置セレクター（`:first-child` / `:last-child` / `:nth-child`）を使用してください。
- **コンポーネントコードにおける `forwardRef` ラッパー。** React 19 では `ref` が props を通じて自動的に渡されるため、props インターフェースに `ref?: Ref<HTMLElement>` を宣言して直接使用してください。`forwardRef` や後続の `displayName` 設定は不要です。

## 共有 Omnitron アイデンティティ — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console とこのドキュメントサイトは、パレットトークン、MUI テーマオーバーライド、およびベクターブランドマークを `@omnitron-dev/prism/identity` を通じて共有しています:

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
| `omnitronTheme({ mode })` | ペアとなるライト／ダークの MUI オーバーライドと `--omni-*` CSS 変数を返す `PrismProvider.themeOverrides` コールバック |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 生のカラー、フォント、角丸トークンおよび CSS 変数マップ（`OmnitronColorMode`: `'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` をサポートするアクセシブルな SVG マーク（画面外または `prefers-reduced-motion` 有効時にはアニメーションを一時停止）およびペアのブランドロックアップ |
| `OmnitronSplash` | `OmnitronMark` を中心に構築された全面ローディングスプラッシュ |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | ファビコンや SSR シェル用の生の SVG パスジオメトリおよび静的 SVG マークアップ |

## 厳選された UI プリミティブ — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` は、重いコンポーネントバンドルを取り込まずにテーマ設定されたプリミティブを利用したいコンシューマー向けの、Prism の軽量な MUI v9 エントリーポイント（118 エクスポート）です。`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`（アイコン／アバター／削除コントロールの縮小を防ぎ、密度に応じた `minHeight` を維持しながら、スペースを含まない長いチップラベルを折り返すオプトインのヘルパー。親要素には `minWidth: 0` を設定してください）、`Scrollbar`、コアとなる MUI サーフェス／入力コンポーネント（`Box`、`Stack`、`Paper`、`Button`、`IconButton`、`Typography`、`Dialog`、`Menu`、`Tooltip`、`Select`、`TextField` など）、およびローカライズされた日付／時刻入力コンポーネント（`PrismDatePicker`、`PrismTimePicker`、`PrismDateTimePicker`、`datePickerEnUS`、`datePickerRuRU`）をエクスポートします。

`@omnitron-dev/prism/ui` からエクスポートされる `Select` と `TextField`（`select` 指定時）は MUI のプリミティブをラップしており、ドロップダウンメニューを閉じた直後に再度開いても、フィールドを再マウントせずにロービングフォーカスを選択中のオプションへリセットします。どちらのラッパーも、`native`、カスタムの `slots.select`、`MenuProps.slots.list`、およびテーマレベルの `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list` によるオーバーライドを保持します。

## アプリケーションアイコンファミリー {#application-icon-families}

`@omnitron-dev/prism/icons` の `PrismIconProvider` は、ポータルを含むレイアウト、エディター、グラフ、および MUI スロットに対してセマンティックアイコンセットを提供します（`@omnitron-dev/prism/icons` はさらに、`createPrismIcon`、`DuotoneIcon`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`［モードオプションとは区別される外観メニューランチャー用の `themePicker` スロット］、`CameraIcon`［`camera` スロット］、および `AddIcon`、`SearchIcon`、`PanelCollapseIcon` といった 45 種類以上の名前付きセマンティックアイコンもエクスポートします）。`icons` プロパティは部分的な `PrismIconSet` を受け取り、レンダリングされるスロットごとにオーバーライドを遅延解決します（SSR 時にローダーを呼び出すことなく React コンポーネント、`forwardRef`、`memo`、`lazy` ラッパーを検証します）。指定されていないスロットは、親プロバイダーまたはバンドル済みのアイコンを維持します。ページごとの選択的バンドリングのために検証済みアイコンスロットのサブセットを取得するには `selectPrismIcons(profile, names)` を使用し（不明なスロットや無効なコンポーネントがある場合は `TypeError` をスローします）、すべてのスロットをコンパイル時に網羅するには `Record<PrismIconName, PrismIconComponent>` を、列挙するには `prismIconNames` を使用してください。渡されるコンポーネントは `SvgIconProps` を受け取り、SVG の ref をフォワードし、MUI のアクセシビリティセマンティクスを保持します。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

アートワークの提供およびライセンス管理はアプリケーション側で行います。プロバイダーはアイコンのフェッチやレンダリング済み DOM の置換を行いません。コンポーネントレベルの MUI スロットおよび明示的なアイコンプロパティが優先され、ネストされたプロバイダーは外側のセットを継承します。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのトークンでテーマ設定されるコンポーネント
- [レイアウト](./layouts.md) — `<DashboardLayout>` は密度を読み取ります
- [フックカタログ](./hooks-catalog.md) — `useSettingsStore`、テーマ対応フック
- [MUI v9 テーマ設定ドキュメント](https://mui.com/material-ui/customization/theming/) — 基盤となる仕組み
