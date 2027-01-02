---
sidebar_position: 7
id: "ja/frontend/prism/theme"
slug: "/ja/docs/frontend/prism/theme"
title: "テーマ"
description: "パレット、タイポグラフィ、シャドウ、ダークモード、プリセット。"
locale: "ja"
canonicalId: "frontend/prism/theme"
canonicalSha256: "108ee2d5bb579cc7"
---

# テーマ {#theme}

Prism のテーマは MUI v9 のテーマに拡張機能（カスタムシャドウ、密度トークン、ブランドプリセット、実行時のプライマリカラー上書き）を加えたものです。ファクトリ関数は `createPrismTheme` で、少数の高レベルなオプションから完全な MUI テーマを構築します。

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

> ほとんどのアプリケーションでは、`createPrismTheme` を直接呼び出す必要はありません。`<PrismProvider>` が設定ストアからテーマを自動的に構築してくれます。React の外部（SSR、Storybook、テスト）でテーマが必要な場合にこのファクトリを使用してください。`@mui/material/locale` のすべてのカタログをバンドルに含めないようにするには、`<PrismProvider muiLocale={enUS}>` を介して特定の MUI `Localization` オブジェクトを渡すか（`@omnitron-dev/prism/core` と `/core/ltr` の両方でサポート、デフォルトは `enUS`）、`@omnitron-dev/prism/theme` から `createPrismThemeWithLocale(locale, options)` を呼び出します（文字列ベースの `createPrismTheme({ locale })` は完全なロケールレジストリを保持します）。

## パレット {#palette}

`createPrismTheme` は生の MUI `palette` オブジェクトを受け取りません。代わりに `preset` と（任意で）`primaryColor` を選択すると、Prism がライト／ダークのカラースキームやチャネルバリアントを含む完全なパレットを構築します。生成される `theme.palette` は標準的な MUI パレットです。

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

ブランドカラーを設定するには `primaryColor: '#7c4dff'` を渡します。Prism が明暗のシェードとコントラストテキストを導出します。さらに詳細なカスタマイズを行う場合は、`overrides` オプションを通じて生の MUI オプションを渡します（`createPrismTheme({ overrides: { palette: { … } } })`）。

### セマンティックカラートークン {#semantic-colour-tokens}

アプリケーションコード内で 16 進カラーコードを直接記述するのは避け、テーマトークンを使用してください。

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

これによりダークモードが自動的に機能するようになり、コンポーネントのコードに触れることなくデザイン（スキン）を切り替えられるようになります。

### 視認性の高いステータスサーフェス {#readable-status-surfaces}

標準およびソフトなアラート、ソフトチップ、ソフトラベルは、単一のコントラストポリシーを共有しています。Prism は `background.paper` の上に半透明の塗りを合成した背景に対してセマンティックカラートーンを比較し、利用可能な場合は 4.5:1 以上のコントラスト比を持つトーンを選択します。カラートークンを維持したまま両方のスキームルールを出力するため、カスタム CSS 変数プレフィックスやライブのライト／ダーク切り替えも引き続き機能します。これは、`PrismProvider` または `createPrismTheme` の配下で直接使用される MUI の `Alert` および `Chip` にも適用されます。

カスタムパレットでは、通常の MUI トーナルロールまたは Prism の反転ダークスケールのいずれかを使用できます。指定されたどのトーンも読み取り可能でない場合、またはブラウザーでのみ解決可能なカラーの場合は、Prism は `text.primary` を使用します。反転ラベルは、テーマの白サーフェスとグレーテキストのフォールバックを使用します。ブラウザーで解決されるカラー、カスタムの親背景、およびアプリケーションの `sx` オーバーライドについては、最終的な UI でのコントラストチェックが引き続き必要です。計算では、半透明の塗りの下に不透明な `background.paper` があることを前提としています。

アラートの `color` は外観を上書きしますが、意味とアイコンは引き続き `severity` によって選択されます。たとえば、`<Alert severity="warning" color="error">` は警告アイコンとともにエラーパレットを使用します。状態を説明するには、色だけでなくテキストも併用してください。

## タイポグラフィ {#typography}

Prism は 3 つのフォントファミリーを定義しています（`@omnitron-dev/prism/theme` の `typography.fontFamily`）。`createPrismTheme` は MUI のデフォルトである `typography.fontSize`（`14`）を変更しません。実行時のルート `rem` スケーリング（`12–20` px、デフォルト `16`）は `useSettingsStore` によって管理され、`PrismProvider` によって `<html>` に適用されます。

- **`primary`**（本文・UI）：`'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`**（見出し `h1`–`h6`）：`'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`**（コード・表形式データ）：`'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

`<Typography>` または `sx` で適用します。

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## スペーシング {#spacing}

`spacing: 8` は `theme.spacing(N) === 8 × N` ピクセルを意味します。`sx` のショートハンドは数値をスペーシング単位として解釈します。

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

規約として、ピクセル値（`p: '16px'`）ではなくスペーシング単位（`p: 2`）を使用してください。これによりリズムの一貫性と調整のしやすさが保たれます。

## 形状とシャドウ {#shape--shadows}

基本の角丸半径は `borderRadius` オプション（px 単位の数値）で設定します（`createPrismTheme({ borderRadius: 8 })`）。これは生成される MUI テーマの `theme.shape.borderRadius` として公開されます。シャドウには、`createShadows(primaryColor?, opacityMultiplier?)` によって生成される標準的な 25 段階の MUI `shadows` タプルを使用します（ダークサーフェス用の `darkShadow` も含まれます。`PrismTheme` には `customShadows` オブジェクトは付与**されません**）。

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`<Paper elevation={N}>` または `sx={{ boxShadow: 2 }}` を使用して `theme.shadows` から段階を選択します。`@omnitron-dev/prism/theme` はまた、`generateColorScale`、`invertColorScale`、`getContrastRatio`、`getContrastText`、`lighten`、`darken`、`mix`、`hexToRgbChannel`、`cssVarRgba`、`PRESET_INHERENT_MODE`、`PRESET_DISPLAY_NAMES`、`getPresetDisplayName`、`syntaxHighlightStyles` などのカラーおよびミックスインヘルパーもエクスポートしています。

## ダークモード {#dark-mode}

Prism は両方の MUI カラースキームをコンパイルします。コンポーネントはカラーに CSS 変数を使用し、スキーム固有のルールには `theme.applyStyles('dark', styles)` を使用します。`theme.palette.mode` でレンダリングするスタイルを選択すべきではありません。

`PrismProvider` は 3 つの明示的な所有モデルをサポートしています。

| 所有者 | プロバイダー設定 | 設定の更新方法 |
| --- | --- | --- |
| アプリケーション設定 | mode 系 props なし | `usePrismContext().setMode()` または設定ストア |
| 親コンポーネント | `mode` および `onModeChange` | 親が制御対象（controlled）prop を更新 |
| ウェブサイト設定 | `modeStorageKey` および任意の `defaultMode` | `usePrismContext().setMode()`。ネイティブ MUI が永続化と同期を実行 |

`mode` と `modeStorageKey` を組み合わせて使用しないでください。制御された選択はグローバルな Prism 設定ストアに書き込まれません。ユーザー設定は `light`、`dark`、または `system` であり、`theme.palette.mode` は解決済みのパレットです。`toggleMode()` は解決済みパレットの反対側を選択し、`setMode('system')` は OS への追従を復元します。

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

`PrismProvider` は、ユーザーが **Save** を選択する前にカラー、コントラスト、プリセット、またはフォントサイズの変更を確認できるフォーム向けに `appearance` prop を受け取ります。下書きはフォーム内に保持してください。プレビュー中のフィールドのみを渡し、ライトまたはダークをプレビューする場合は `mode` を別途渡します。**Cancel** すると下書きがクリアされ、保存済みの外観が復元されます。ページを再読み込みした場合も下書きは破棄されます。

リモートの設定を保存するには、サーバーが下書きを受け入れるのを待ってから、`useSettingsStore.getState().updateSettings(values)` で確定した値を適用します。保存に失敗した場合は、再試行できるよう下書きを保持したままにしてください。[プロバイダーの実装](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/prism/src/core/provider-root.tsx)

### RTL バンドルを含まない固定 LTR プロバイダー（`@omnitron-dev/prism/core/ltr`） {#fixed-ltr-provider}

実行時の RTL 反転を必要としない左から右（LTR）のアプリケーションでは、`@omnitron-dev/prism/core` の代わりに `@omnitron-dev/prism/core/ltr` から `PrismProvider`、`PrismThemeScript`、`PrismThemeScriptContext`、`createPrismSsrThemeScope`、`PrismContext`、`usePrismContext` をインポートできます。LTR エントリーは `stylis-plugin-rtl` をインポートせずに、同じ Emotion キャッシュ、パレット、ベースライン、ローカライズを共有します。

- `features.rtl` は `false` に強制され、`theme.direction` は `'ltr'` のままになります。
- `defaultSettings.direction` は無視され、`setDirection()` は no-op となり、以前にストレージへ永続化された RTL 設定があっても上書きせずそのまま残します。
- サーバーとクライアントのエントリー全体で一貫して `@omnitron-dev/prism/core/ltr` をインポートしてください。同じバンドル内のどこかで完全な `@omnitron-dev/prism/core` エントリーをインポートすると、`stylis-plugin-rtl` が再びバンドルに含まれます。

### 誤ったテーマの一時表示（FOWT）の防止（SSR） {#flash-of-wrong-theme-prevention-ssr}

サーバーレイアウトとクライアントツリーで同じ `PrismProvider` 設定（`modeStorageKey` および `defaultMode`）を使用し、表示コンテンツの前に `PrismThemeScript` をレンダリングします。これは MUI の `InitColorSchemeScript` とプロバイダーの実際のセレクターを使用するため、別途サイトのブートストラップ、ストレージリスナー、または CSS パレットを追加しないでください。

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

両方のパレットは静的 HTML 内に存在します。小さな初期スクリプトが React の読み込み前に保存された設定を選択します。明示的な `system` デフォルトを指定すると、JavaScript やストレージにアクセスできないリーダー向けに CSS メディアフォールバックも出力されます。明示的なライト／ダーク設定および強制モードが優先されます。このスクリプトは CSP `nonce` を受け取り、プロバイダーの外部でレンダリングする場合は一致する `attribute` を渡します。

Lumen などの収集型レンダラーでは、Prism は標準のクラスまたはデータ属性セレクター向けに低優先度のキャンバスルールも提供します。リテラルなパレット背景を使用すれば、ブラウザーは外部 CSS が届く前に保存されたモードを描画できます。CSS 変数として表現された背景には引き続きその定義が必要です。スクリプトポリシーとスタイルポリシーの両方で同じ nonce を許可してください。サイト独自のスタイルが優先されます。

初回ペイントを検証するには、Light を使用しているシステムで Dark を選択し、外部 CSS の読み込みを遅延させてリロードします。最初のクライアントモジュールが実行される前にドキュメントの背景を確認してください。設定を逆にした場合と System を選択した場合でも同様に繰り返します。

アプリケーションパレットを使用するには、`themeOverrides={({ mode }) => ({ palette: ... })}` を渡します。ファクトリはそのコールバックを**両方**の具象モードに対して評価し、`system` に対しては評価しません。共通のタイポグラフィとコンポーネント定義は、そのコールバックのモードに依存しないようにしてください。コンポーネントスタイルでは `theme.vars` と `theme.applyStyles()` を使用し、サーバーとクライアントの初期マークアップが安定した状態を保つようにします。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## プリセット {#presets}

一般的な美学に合わせて事前調整されたパレットです。`preset` オプションで名前を指定して選択します。

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

利用可能なプリセット（`PRESET_NAMES`）は、`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal` です。すべてのプリセットはペアになったライトパレットとダークパレットを提供します。プリセットのビジュアルアイデンティティは選択されたモードを置き換えるものではありません。プリセットを選択したうえで、その上に `primaryColor`、`borderRadius`、`density` を重ねて設定します。

## 密度 {#density}

3 段階の密度により、スペーシング・タイポグラフィ・コントロールサイズを調整します。

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

テーブル、リスト、フォーム、ダイアログが自動的に連動します。情報密度の高い管理画面で有用です。

## ミックスイン {#mixins}

再利用可能なスタイルヘルパーです（ほとんどは `sx` にスプレッドできる `CSSObject` を返す関数です）。

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

組み込みミックスイン（`mixins` オブジェクトのキー）：

| ミックスイン | 効果 |
| --- | --- |
| `textGradient(direction, ...colors)` | グラデーションテキスト塗り |
| `bgGradient({ direction, colors, ... })` | 線形グラデーション背景 |
| `bgBlur({ blur, color })` | 背景ぼかし（Backdrop blur） |
| `borderGradient({ color, borderWidth, borderRadius })` | グラデーションボーダー |
| `maxLine({ lines, lineHeight })` | 省略記号付きの複数行テキスト切り詰め |
| `scrollbarStyles(theme, { autoHide: true })` | ネイティブテーマ対応スクロールバー（高精度ポインターでホバー／フォーカス時に表示） |
| `hideScrollX` / `hideScrollY` | スクロールバー非表示コンテナ（オブジェクト） |

（独立したスクロールバー／省略記号ヘルパーも名前付きでエクスポートされています：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

広いヒットターゲットではなく内側のアイコンを円形のキーボードフォーカス枠で囲むべきコンパクトなアイコン付きコントロールでは、`@omnitron-dev/prism/theme`（またはパッケージルート）からインポートした `iconFocusRingProps(options?: IconFocusRingOptions)` をフォーカス可能なボタンまたはリンクにスプレッドし、正方形のアイコンラッパーに `data-prism-focus-icon`（またはカスタム `iconSelector`）を付与します。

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

`iconFocusRingProps` は `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }` を返します。`&:has(...)` を介して `:focus-visible` / `.Mui-focusVisible` の円形アウトラインを一致する子孫アイコンに移動させ、`forced-colors: active` 下では `Highlight` に適応し、すでにキーボードフォーカスされているコントロールをポインターでクリックした際にはリングを抑制し、`:has()` またはアイコンセレクターが存在しない場合には優雅にフォールバックします。

## コンポーネントテーマのオーバーライド {#components-theme-overrides}

`overrides` オプションを通じて生の MUI コンポーネントオーバーライドを渡します。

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

プロジェクト全体の規約（「すべてのボタンは contained とし、大文字変換を行わない」など）を統一的に適用する場合に便利です。

## CSS 変数のエクスポート {#css-variables-export}

Prism プロバイダー周辺のコンポーネントや CSS では、`var(--prism-palette-primary-main)` など、MUI が出力する変数を使用してください。これらは別のテーマジェネレーターを使わなくても、アクティブなカラースキームと設定済みのプレフィックスに追従します。

`generateCssVariables(theme, config)` は、解決済みの単一パレットを、MUI 以外のコンシューマー向けの独立した変数ディクショナリに投影します。

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

戻り値はスタイルシートの文字列ではなくオブジェクトです。ブラウザー環境では、この API は投影結果をドキュメントにも組み込みます。ペアとなる SSR スキームを提供したり `PrismThemeScript` を置き換えたりするものではないため、プロバイダーと並べて第 2 のモード所有者として実行しないでください。

## アンチパターン {#anti-patterns}

- **コンポーネント内への 16 進数カラーのハードコード。** ダークモードおよびテーマ切り替えが機能するように、`theme.palette.X` または `sx={{ color: 'primary.main' }}` を使用してください。
- **あらゆる場所での `px` の使用。** スペーシング単位を使用し、タイポグラフィには相対単位の `rem` を使用してください。
- **ツリー内での複数の `<ThemeProvider>` の配置。** 継承の混乱や `CssBaseline` ルールの重複を招きます。
- **単発の色指定に対するコンポーネントごとの `styled()` の使用。** 単発のスタイルには `sx` を優先し、繰り返し使われるパターンには `styled()` を使用してください。
- **モード所有者の競合。** 設定ストア、制御された親コンポーネント、またはネイティブの Web サイト永続化のいずれかを選択し、サイトごとのストレージやメディアリスナーを追加しないでください。
- **`styleOverrides` 内での `:not(:first-of-type)` / `:nth-of-type` 兄弟セレクターの使用。** MUI v9 では従来の of-type パターンが廃止され、明示的な位置クラス（`ToggleButtonGroup` の `firstButton` / `middleButton` / `lastButton` や、その他のグループ化コンポーネントにおける同様のタグ）が採用されています。コンシューマーがラッパー要素やフラグメントを追加すると of-type 形式は暗黙的に誤動作するため、位置クラスが存在しない場合は子位置セレクター（`:first-child` / `:last-child` / `:nth-child`）が汎用的な代替手段となります。
- **コンポーネントコード内の `forwardRef` ラッパー。** React 19 では `ref` が props 経由で自動的に受け渡されるため、props インターフェースに `ref?: Ref<HTMLElement>` を宣言して直接使用してください。`forwardRef` も、それに伴う `displayName` の設定も不要です。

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
| `omnitronTheme({ mode })` | ペアとなるライト／ダークの MUI オーバーライドと `--omni-*` CSS 変数を返す `PrismProvider.themeOverrides` コールバック |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 生のカラー、フォント、角丸トークンおよび CSS 変数マップ（`OmnitronColorMode`: `'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` をサポートするアクセシブルな SVG マーク（画面外または `prefers-reduced-motion` 下ではアニメーションを一時停止）と、ペアとなるブランドロックアップ |
| `OmnitronSplash` | `OmnitronMark` を中心に構築された全面ローディングスプラッシュ |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | ファビコンや SSR シェル向けの生の SVG パスジオメトリおよび静的 SVG マークアップ |

## 厳選 UI プリミティブ — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` は、重いコンポーネントバンドルを取り込まずにテーマ適用済みのプリミティブを利用したいコンシューマー向けの、Prism の軽量な MUI v9 エントリーポイント（118 エクスポート）です。`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`（アイコン／アバター／削除コントロールの縮小を防ぎ、密度に応じた `minHeight` を維持しながら、スペースを含まない長いチップラベルを折り返すためのオプトインヘルパー。親要素は `minWidth: 0` を維持してください）、`Scrollbar`、コア MUI サーフェス／入力コンポーネント（`Box`、`Stack`、`Paper`、`Button`、`IconButton`、`Typography`、`Dialog`、`Menu`、`Tooltip`、`Select`、`TextField` など）、およびローカライズされた日付／時刻入力（`PrismDatePicker`、`PrismTimePicker`、`PrismDateTimePicker`、`datePickerEnUS`、`datePickerRuRU`）をエクスポートしています。

`@omnitron-dev/prism/ui` からエクスポートされる `Select` および `TextField`（`select` 指定時）は MUI のプリミティブをラップしており、ドロップダウンメニューを閉じた直後に再度開いた際、フィールドを再マウントせずにロービングフォーカスを選択中のオプションへリセットします。どちらのラッパーも、`native`、カスタムの `slots.select`、`MenuProps.slots.list`、およびテーマレベルの `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list` オーバーライドを保持します。

`Button`、`Chip`、および `TextField` のテーマオーバーライドは `pxToRem` / `rem` 単位でスケーリングされます。これにはボタンのフォントサイズ、アイコンサイズ、`circle`/`square` の形状、チップの高さ（ルート要素での `minHeight: 'calc(1lh + 2px)'`、および固定 px の `.MuiChip-labelSmall`/`Medium` 縮小オーバーライドを伴わないスケーラブルな MUI ラベル）、入力のラインボックス、パディング、ラベルマージン、縮小されたアウトラインラベルのノッチ変形などが含まれており、コンパクト密度と標準密度のいずれにおいてもブラウザーのテキストサイズ 200% でラベルや値が判読可能かつ途切れない状態を保ちます。

## アプリケーションアイコンファミリー {#application-icon-families}

`@omnitron-dev/prism/icons` の `PrismIconProvider` は、ポータルを含むレイアウト、エディター、グラフ、および MUI スロットにセマンティックアイコンセットを供給します（`@omnitron-dev/prism/icons` は `createPrismIcon`、`DuotoneIcon`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`［モードオプションとは区別される、外観メニュー起動用の `themePicker` スロット］、`CameraIcon`［`camera` スロット］、さらに `AddIcon`、`SearchIcon`、`PanelCollapseIcon` などの 45 種類以上の名前付きセマンティックアイコンもエクスポートしています）。`icons` prop は部分的な `PrismIconSet` を受け取り、レンダリングされるスロットごとにオーバーライドを遅延解決します（SSR 中にローダーを呼び出すことなく、React コンポーネント、`forwardRef`、`memo`、および `lazy` ラッパーを検証します）。不足しているスロットには親またはバンドル済みのアイコンが維持されます。ページごとの選択的バンドルに向けて検証済みのアイコンスロットのサブセットを取得するには `selectPrismIcons(profile, names)` を使用し（未知のスロットや無効なコンポーネントの場合は `TypeError` をスローします）、すべてのスロットのコンパイル時カバレッジには `Record<PrismIconName, PrismIconComponent>` を、列挙には `prismIconNames` を使用してください。渡されるコンポーネントは `SvgIconProps` を受け入れ、SVG の ref を転送し、MUI のアクセシビリティセマンティクスを保持します。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

アートワークの提供およびライセンス管理はアプリケーション側で行います。プロバイダーはアイコンを取得したり、レンダリング済みの DOM を置換したりしません。コンポーネントレベルの MUI スロットと明示的なアイコン props が優先され、ネストされたプロバイダーは外側のセットを継承します。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのトークンでテーマ適用されたコンポーネント
- [レイアウト](./layouts.md) — `<DashboardLayout>` は密度設定を読み取ります
- [フックカタログ](./hooks-catalog.md) — `useSettingsStore`、テーマ対応フック
- [MUI v9 テーマ設定ドキュメント](https://mui.com/material-ui/customization/theming/) — 基盤となる仕様
