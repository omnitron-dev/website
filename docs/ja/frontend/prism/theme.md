---
sidebar_position: 7
id: "ja/frontend/prism/theme"
slug: "/ja/docs/frontend/prism/theme"
title: "テーマ"
description: "パレット、タイポグラフィ、シャドウ、ダークモード、プリセット。"
locale: "ja"
canonicalId: "frontend/prism/theme"
canonicalSha256: "26e2118fa2f44d9c"
---

# テーマ {#theme}

Prism のテーマは、MUI v9 のテーマに拡張機能（カスタムシャドウ、密度トークン、ブランドプリセット、実行時のプライマリカラー上書き）を加えたものです。ファクトリ関数である `createPrismTheme` は、少数の高レベルなオプションから完全な形式の MUI テーマを構築します。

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

> ほとんどのアプリケーションでは `createPrismTheme` を直接呼び出す必要はありません。`<PrismProvider>` が設定ストアからテーマを自動的に構築します。React の外部（SSR、Storybook、テスト）でテーマが必要な場合にこのファクトリを使用してください。`@mui/material/locale` のすべてのカタログがバンドルされるのを避けるには、`<PrismProvider muiLocale={enUS}>` を通じて特定の MUI `Localization` オブジェクトを渡すか（`@omnitron-dev/prism/core` と `/core/ltr` の両方でサポートされており、デフォルトは `enUS` です）、`@omnitron-dev/prism/theme` から `createPrismThemeWithLocale(locale, options)` を呼び出してください（文字列ベースの `createPrismTheme({ locale })` は完全なロケールレジストリを保持します）。

## パレット {#palette}

`createPrismTheme` は生の MUI `palette` オブジェクトを受け取りません。代わりに `preset` と（任意で）`primaryColor` を選択すると、Prism がライト/ダークのカラースキームやチャネルバリアントを含む完全なパレットを構築します。生成される `theme.palette` は標準の MUI パレットです。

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

ブランドカラーを設定するには、`primaryColor: '#7c4dff'` を渡します。Prism がライト/ダークのシェードとコントラストテキストを導出します。より詳細なカスタマイズを行う場合は、`overrides` オプションを通じて生の MUI オプションを渡してください（`createPrismTheme({ overrides: { palette: { … } } })`）。

### セマンティックカラートークン {#semantic-colour-tokens}

アプリケーションコードでは 16 進数カラーコードの使用を避け、テーマトークンを使用してください。

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

これによりダークモードが自動的に機能し続け、コンポーネントのコードに触れることなくスキンの再変更が可能になります。

### 読みやすいステータスサーフェス {#readable-status-surfaces}

標準およびソフトなアラート、ソフトチップ、ソフトラベルは単一のコントラストポリシーを共有します。Prism はセマンティックカラートーンを、`background.paper` の上に合成された半透明の塗りつぶしと比較し、利用可能な場合は少なくとも 4.5:1 のコントラストを持つトーンを選択します。カラートークンを保持したまま両方のスキームルールを出力するため、カスタム CSS 変数プレフィックスやライブでのライト/ダーク切り替えも引き続き機能します。これは `PrismProvider` または `createPrismTheme` の配下で直接使用される MUI の `Alert` および `Chip` にも適用されます。

カスタムパレットでは、通常の MUI トーンロールまたは Prism の反転ダークスケールのいずれかを使用できます。指定されたトーンのいずれも読みやすくない場合や、ブラウザでのみ色を解決できる場合、Prism は `text.primary` を使用します。反転ラベルはテーマの白サーフェスとグレーテキストのフォールバックを使用します。ブラウザで解決される色、カスタムの親背景、およびアプリケーションの `sx` オーバーライドについては、最終的な UI でのコントラストチェックが引き続き必要です。計算は半透明の塗りつぶしの下に不透明な `background.paper` があることを前提としています。

アラートの `color` は外観を上書きしますが、意味とアイコンは引き続き `severity` によって選択されます。たとえば、`<Alert severity="warning" color="error">` はエラーパレットと警告アイコンを使用します。状態を説明するには色だけでなくテキストも使用してください。

## タイポグラフィ {#typography}

Prism は 3 つのフォントファミリー（`@omnitron-dev/prism/theme` の `typography.fontFamily`）を定義し、`CreatePrismThemeOptions.fontSize` のデフォルトを **`16`** px（`12–20` にクランプ）に設定しています。

- **`primary`**（本文および UI）: `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`**（見出し `h1`–`h6`）: `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`**（コードおよび表形式データ）: `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

## シェイプとシャドウ {#shape--shadows}

`borderRadius` オプション（px 単位の数値）でベースの角丸を設定します（例：`createPrismTheme({ borderRadius: 8 })`）。これは生成される MUI テーマの `theme.shape.borderRadius` として公開されます。シャドウには、`createShadows(primaryColor?, opacityMultiplier?)` によって生成される標準の 25 段階の MUI `shadows` タプルを使用します（さらにダークサーフェス用の `darkShadow` もあります。`PrismTheme` には `customShadows` オブジェクトは**付与されません**）。

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`theme.shadows` から段階を選択するには、`<Paper elevation={N}>` または `sx={{ boxShadow: 2 }}` を使用します。`@omnitron-dev/prism/theme` は、`generateColorScale`、`invertColorScale`、`getContrastRatio`、`getContrastText`、`lighten`、`darken`、`mix`、`hexToRgbChannel`、`cssVarRgba`、`PRESET_INHERENT_MODE`、`PRESET_DISPLAY_NAMES`、`getPresetDisplayName`、`syntaxHighlightStyles`、およびアニメーションキーフレーム（`spinKeyframes`、`pulseKeyframes`、`shimmerKeyframes`、`fadeInKeyframes`、`slideUpKeyframes`）などのカラーおよびミックスインヘルパーもエクスポートしています。

## ダークモード {#dark-mode}

Prism は両方の MUI カラースキームをコンパイルします。コンポーネントは色に CSS 変数を使用し、スキーム固有のルールには `theme.applyStyles('dark', styles)` を使用します。レンダリングされるスタイルを `theme.palette.mode` で選択すべきではありません。

`PrismProvider` は 3 つの明示的な所有モデルをサポートしています。

| 所有者 | プロバイダー設定 | 設定の更新方法 |
| --- | --- | --- |
| アプリケーション設定 | mode 系 props なし | `usePrismContext().setMode()` または設定ストア |
| 親コンポーネント | `mode` および `onModeChange` | 親が制御された prop を更新 |
| ウェブサイト設定 | `modeStorageKey` および任意の `defaultMode` | `usePrismContext().setMode()`（ネイティブ MUI が永続化と同期を実行） |

`mode` と `modeStorageKey` を組み合わせて使用しないでください。制御された選択はグローバルな Prism 設定ストアに書き込まれません。ユーザー設定は `light`、`dark`、または `system` であり、`theme.palette.mode` は解決済みのパレットです。`toggleMode()` は反対の解決済みパレットを選択し、`setMode('system')` は OS のトラッキングを復元します。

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

`PrismProvider` は、ユーザーが **Save** を選択する前にカラー、コントラスト、プリセット、またはフォントサイズの変更を確認したいフォーム向けに `appearance` prop を受け取ります。ドラフトはフォーム内に保持してください。プレビュー中のフィールドのみを渡し、ライトまたはダークをプレビューする場合は `mode` を別途渡します。**Cancel** を押すとドラフトがクリアされ、保存済みの外観が復元されます。ページをリロードした場合もドラフトは破棄されます。

リモート設定を保存するには、サーバーがドラフトを受け入れるのを待ってから、`useSettingsStore.getState().updateSettings(values)` で確定した値を適用します。保存に失敗した場合は、再試行できるようドラフトを保持してください。[プロバイダー実装](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/prism/src/core/provider-root.tsx)

### RTL バンドルなしの固定 LTR プロバイダー（`@omnitron-dev/prism/core/ltr`） {#fixed-ltr-provider}

実行時の RTL 反転を必要としない左横書き（LTR）アプリケーションでは、`@omnitron-dev/prism/core` の代わりに `@omnitron-dev/prism/core/ltr` から `PrismProvider`、`PrismThemeScript`、`PrismThemeScriptContext`、`createPrismSsrThemeScope`、`PrismContext`、および `usePrismContext` をインポートできます。LTR エントリーは `stylis-plugin-rtl` をインポートすることなく、同じ Emotion キャッシュ、パレット、ベースライン、ローカライゼーションを共有します。

- `features.rtl` は強制的に `false` となり、`theme.direction` は `'ltr'` のまま維持されます。
- `defaultSettings.direction` は無視され、`setDirection()` は no-op（何もしない処理）になるため、ストレージに以前永続化されていた RTL 設定が上書きされることなくそのまま残ります。
- サーバーとクライアントのエントリー全体で一貫して `@omnitron-dev/prism/core/ltr` をインポートしてください。同じバンドル内のどこかで完全な `@omnitron-dev/prism/core` エントリーをインポートすると、`stylis-plugin-rtl` が再びバンドルに含まれます。

### 誤ったテーマのフラッシュ防止（SSR） {#flash-of-wrong-theme-prevention-ssr}

サーバーレイアウトとクライアントツリーで同じ `PrismProvider` 設定（`modeStorageKey` および `defaultMode`）を使用し、表示コンテンツの前に `PrismThemeScript` をレンダリングしてください。これには MUI の `InitColorSchemeScript` とプロバイダーの実際のセレクタが使用されるため、別途サイトブートストラップ、ストレージリスナー、または CSS パレットを追加しないでください。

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

静的 HTML には両方のパレットが含まれています。小さな初期スクリプトが React の読み込み前に保存された設定を選択します。明示的な `system` デフォルトを指定すると、JavaScript やストレージアクセスがない閲覧者向けに CSS メディアフォールバックも出力されます。明示的なライト/ダーク設定および強制モードが優先されます。スクリプトは CSP の `nonce` を受け取り、プロバイダーの外部でレンダリングする場合は一致する `attribute` を渡してください。

Lumen のような収集型レンダラーでは、Prism は標準のクラスまたはデータ属性セレクタに対する低優先度のキャンバスルールも提供します。リテラルのパレット背景を使用すると、ブラウザは外部 CSS が届く前に保存されたモードを描画できます。CSS 変数として表現された背景には、引き続きその定義が必要です。スクリプトポリシーとスタイルポリシーの両方で同じ nonce を許可してください。サイト独自のスタイルが優先されます。

ファーストペイントを検証するには、Light を使用しているシステム上で Dark を選択し、外部 CSS を遅延させてリロードします。最初のクライアントモジュールが実行される前のドキュメント背景を確認してください。設定を逆にした場合と System を選択した場合でも同様に繰り返してください。

アプリケーションパレットの場合は、`themeOverrides={({ mode }) => ({ palette: ... })}` を渡してください。ファクトリはそのコールバックを**両方**の具象モードに対して評価し、`system` に対しては評価しません。共通のタイポグラフィとコンポーネント定義は、そのコールバックのモードに依存しないようにしてください。コンポーネントのスタイルは `theme.vars` と `theme.applyStyles()` を使用することで、サーバーとクライアントの初期マークアップの安定性を保ちます。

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

利用可能なプリセット（`PRESET_NAMES`）は、`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal` です。すべてのプリセットがライトとダークのペアのパレットを提供します。そのビジュアルアイデンティティは選択されたモードを置き換えるものではありません。プリセットを選択したうえで、`primaryColor`、`borderRadius`、`density` を重ねて設定できます。

## 密度 {#density}

3 種類の密度により、スペーシング、タイポグラフィ、コントロールサイズを調整します。

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

テーブル、リスト、フォーム、ダイアログが自動的に応答します。情報密度の高い管理画面に便利です。

## ミックスイン {#mixins}

再利用可能なスタイルヘルパーです（ほとんどは `sx` にスプレッドして使用できる `CSSObject` を返す関数です）。

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

組み込みミックスイン（`mixins` オブジェクトのキー）：

| ミックスイン | 効果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | グラデーションテキスト塗りつぶし |
| `bgGradient({ direction, colors, ... })` | 線形グラデーション背景 |
| `bgBlur({ blur, color })` | 背景ぼかし（バックドロップブラー） |
| `borderGradient({ color, borderWidth, borderRadius })` | グラデーションボーダー |
| `maxLine({ lines, lineHeight })` | 省略記号付き複数行切り詰め |
| `scrollbarStyles(theme, { autoHide: true })` | ネイティブテーマ対応スクロールバー。精密ポインターでのホバー・フォーカス時に表示 |
| `hideScrollX` / `hideScrollY` | スクロールバー非表示コンテナ（オブジェクト） |

（スタンドアロンのスクロールバー/省略記号ヘルパーも名前付きでエクスポートされています：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

円形のキーボードフォーカスアウトラインが広いヒットターゲットではなく内側のアイコンを囲むようにすべきコンパクトなアイコン付きコントロールでは、`@omnitron-dev/prism/theme`（またはパッケージルート）から `iconFocusRingProps(options?: IconFocusRingOptions)` をフォーカス可能なボタンまたはリンクにスプレッドし、正方形のアイコンラッパーに `data-prism-focus-icon`（またはカスタムの `iconSelector`）をマークしてください。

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

`iconFocusRingProps` は `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }` を返します。これは `&:has(...)` を介して `:focus-visible` / `.Mui-focusVisible` の円形アウトラインを一致する子孫アイコンへ移動し、`forced-colors: active` 下で `Highlight` に適応し、すでにキーボードフォーカスされているコントロールをポインターでクリックした際にリングを抑制し、`:has()` またはアイコンセレクタが存在しない場合は適切にフォールバックします。

## コンポーネントのテーマオーバーライド {#components-theme-overrides}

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

プロジェクト全体の規約（例：「すべてのボタンを contained にし、大文字変換を無効にする」）を強制したい場合に便利です。

## CSS 変数のエクスポート {#css-variables-export}

Prism プロバイダー周辺のコンポーネントや CSS では、`var(--prism-palette-primary-main)` のような MUI が出力する変数を使用してください。これらは別のテーマジェネレーターを使わずに、アクティブなカラースキームと設定されたプレフィックスに従います。

`generateCssVariables(theme, config)` は、解決済みの単一パレットを、MUI 以外のコンシューマー向けに別の変数辞書へ射影します。

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

戻り値はスタイルシート文字列ではなくオブジェクトです。ブラウザー環境では、この API はドキュメントへの射影も適用します。ペアとなる SSR スキームの提供や `PrismThemeScript` の置き換えは行わないため、プロバイダーの横で 2 つ目のモード所有者として実行しないでください。

## アンチパターン {#anti-patterns}

- **コンポーネント内での 16 進数カラーのハードコード。** ダークモードおよびテーマ切り替えが機能するよう、`theme.palette.X` / `sx={{ color: 'primary.main' }}` を使用してください。
- **あらゆる場所での `px` 使用。** スペーシング単位を使用し、タイポグラフィには相対的な `rem` を使用してください。
- **ツリー内の複数の `<ThemeProvider>`。** 継承の混乱や `CssBaseline` ルールの重複を招きます。
- **単発のカラー指定のためのコンポーネント単位の `styled()`。** 単発の指定には `sx` を、繰り返し使用するパターンには `styled()` を優先してください。
- **競合するモード所有者。** 設定ストア、制御された親コンポーネント、またはネイティブのウェブサイト永続化のいずれかを選択し、サイトごとのストレージやメディアリスナーを追加しないでください。
- **`styleOverrides` における `:not(:first-of-type)` / `:nth-of-type` 兄弟セレクター。** MUI v9 では、従来の of-type パターンを廃止し、明示的な位置クラス（`ToggleButtonGroup` の `firstButton` / `middleButton` / `lastButton` や、その他のグループ化コンポーネントにおける同様のタグ）を採用しました。コンシューマーがラッパー要素やフラグメントを追加すると of-type 形式は静かに誤動作します。位置クラスが存在しない場合の汎用的な代替手段としては、子位置セレクター（`:first-child` / `:last-child` / `:nth-child`）を使用してください。
- **コンポーネントコード内の `forwardRef` ラッパー。** React 19 は `ref` を props 経由で自動的に受け渡します。props インターフェースに `ref?: Ref<HTMLElement>` を宣言して直接使用してください。`forwardRef` や後続の `displayName` 設定は不要です。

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
| `omnitronTheme({ mode })` | ペアとなるライト/ダークの MUI オーバーライドと `--omni-*` CSS 変数を返す `PrismProvider.themeOverrides` コールバック |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 生のカラー、フォント、角丸トークンおよび CSS 変数マップ（`OmnitronColorMode`: `'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` をサポートするアクセシブルな SVG マーク（画面外または `prefers-reduced-motion` 有効時にアニメーションを一時停止）とペアとなるブランドロックアップ |
| `OmnitronSplash` | `OmnitronMark` を中心に構築された全面ローディングスプラッシュ |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | ファビコンや SSR シェル向けの生の SVG パスジオメトリおよび静的 SVG マークアップ |

## 厳選された UI プリミティブ — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` は、重いコンポーネントバンドルを取り込まずにテーマ適用済みのプリミティブを利用したいコンシューマー向けの、Prism の軽量な MUI v9 エントリーポイント（118 個のエクスポート）です。`PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`（アイコン・アバター・削除コントロールの縮小を防ぎつつ密度対応の `minHeight` を維持しながら、スペースなしの長いチップラベルを折り返すオプトインヘルパー。親要素には `minWidth: 0` を維持してください）、`Scrollbar`、主要な MUI サーフェス／入力コンポーネント（`Box`、`Stack`、`Paper`、`Button`、`IconButton`、`Typography`、`Dialog`、`Menu`、`Tooltip` など）、およびローカライズされた日時入力コンポーネント（`PrismDatePicker`、`PrismTimePicker`、`PrismDateTimePicker`、`datePickerEnUS`、`datePickerRuRU`）をエクスポートしています。

## アプリケーションアイコンファミリー {#application-icon-families}

`@omnitron-dev/prism/icons` の `PrismIconProvider` は、ポータルを含むレイアウト、エディター、グラフ、および MUI スロットにセマンティックアイコンセットを供給します（`@omnitron-dev/prism/icons` はさらに、`createPrismIcon`、`DuotoneIcon`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`［モードオプションとは区別される外観メニューランチャー用の `themePicker` スロット］、`CameraIcon`［`camera` スロット］、および `AddIcon`、`SearchIcon`、`PanelCollapseIcon` といった 45 種類以上の名前付きセマンティックアイコンもエクスポートしています）。`icons` prop は部分的な `PrismIconSet` を受け取り、レンダリングされるスロットごとにオーバーライドを遅延解決します（SSR 中にローダーを呼び出すことなく React コンポーネント、`forwardRef`、`memo`、`lazy` ラッパーを検証します）。未指定のスロットは親またはバンドル済みのアイコンを保持します。ページごとの選択的バンドリングのために検証済みのアイコンスロットのサブセットを取得するには `selectPrismIcons(profile, names)`（不明なスロットや無効なコンポーネントに対しては `TypeError` をスローします）、すべてのスロットをコンパイル時に網羅するには `Record<PrismIconName, PrismIconComponent>`、それらを列挙するには `prismIconNames` を使用してください。渡されるコンポーネントは `SvgIconProps` を受け取り、SVG の ref を転送し、MUI のアクセシビリティセマンティクスを保持します。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

アートワークの提供およびライセンス管理はアプリケーション側で行います。プロバイダーはアイコンの取得やレンダリング済み DOM の置換を行いません。コンポーネントレベルの MUI スロットおよび明示的なアイコン props が優先され、ネストされたプロバイダーは外側のセットを継承します。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのトークンでテーマ設定されるコンポーネント
- [レイアウト](./layouts.md) — `<DashboardLayout>` は密度設定を読み取ります
- [フックカタログ](./hooks-catalog.md) — `useSettingsStore`、テーマ対応フック
- [MUI v9 テーマ設定ドキュメント](https://mui.com/material-ui/customization/theming/) — 基盤となる仕組み
