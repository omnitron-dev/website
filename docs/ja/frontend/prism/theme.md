---
sidebar_position: 7
id: "ja/frontend/prism/theme"
slug: "/ja/docs/frontend/prism/theme"
title: "テーマ"
description: "パレット、タイポグラフィ、シャドウ、ダークモード、プリセット。"
locale: "ja"
canonicalId: "frontend/prism/theme"
canonicalSha256: "89a34b634b855a88"
---

# テーマ {#theme}

Prism のテーマは、MUI v9 のテーマに拡張機能（カスタムシャドウ、密度トークン、ブランドプリセット、ランタイムのプライマリカラー上書き）を加えたものです。ファクトリ関数は `createPrismTheme` であり、少数の高レベルなオプションから完全な MUI テーマを構築します。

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

> ほとんどのアプリでは `createPrismTheme` を直接呼び出すことはありません。`<PrismProvider>` が設定ストアからテーマを自動的に構築します。React の外部（SSR、Storybook、テスト）でテーマが必要な場合にこのファクトリを使用してください。

## パレット {#palette}

`createPrismTheme` は生の MUI `palette` オブジェクトを受け取りません。代わりに `preset` と（必要に応じて）`primaryColor` を指定すると、Prism がライト／ダークのカラースキームやチャネルバリアントを含む完全なパレットを自動構築します。生成される `theme.palette` は標準の MUI パレットです。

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

ブランドカラーを設定するには `primaryColor: '#7c4dff'` を渡します。Prism がライト／ダークのシェードとコントラストテキストを導出します。より細かいカスタマイズを行う場合は、`overrides` オプションを通じて生の MUI オプションを渡してください（`createPrismTheme({ overrides: { palette: { … } } })`）。

### セマンティックカラートークン {#semantic-colour-tokens}

アプリケーションコードでは 16 進数カラーコードの使用を避け、テーマトークンを使用してください。

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

これによりダークモードが自動的に機能し、コンポーネントコードを変更せずにリスキンを行えます。

### 可読性の高いステータスサーフェス {#readable-status-surfaces}

標準アラート、ソフトアラート、ソフトチップ、ソフトラベルは共通のコントラストポリシーに従います。Prism は、`background.paper` の上に合成された半透明の塗りつぶし色に対してセマンティックカラートーンを比較し、利用可能な場合は 4.5:1 以上のコントラスト比を持つトーンを選択します。カラートークンを保持しつつ両方のスキームルールを出力するため、カスタム CSS 変数プレフィックスやライブのライト／ダーク切り替えも引き続き機能します。これは、`PrismProvider` または `createPrismTheme` の配下で直接使用される MUI の `Alert` および `Chip` にも適用されます。

カスタムパレットでは、通常の MUI トーンロールまたは Prism の反転ダークスケールのいずれかを使用できます。提供されたトーンのいずれも可読でない場合、または色がブラウザによってのみ解決可能な場合、Prism は `text.primary` を使用します。反転ラベルは、テーマの白サーフェスとグレーテキストのフォールバックを使用します。ブラウザで解決される色、カスタムの親要素の背景、およびアプリケーション側の `sx` による上書きについては、最終的な UI でのコントラスト確認が必要です。この計算は、半透明の塗りつぶしの下に不透明な `background.paper` があることを前提としています。

アラートの `color` は外観を上書きしますが、意味とアイコンは引き続き `severity` によって選択されます。たとえば、`<Alert severity="warning" color="error">` は警告アイコンとともにエラーパレットを使用します。状態を説明する際は、色だけでなくテキストも併用してください。

## タイポグラフィ {#typography}

```typescript
typography: {
  fontFamily:     '"Inter", "Roboto", sans-serif',
  fontSize:       14,            // base px
  htmlFontSize:   16,            // for rem conversion
  fontWeightLight:     300,
  fontWeightRegular:   400,
  fontWeightMedium:    500,
  fontWeightBold:      700,

  h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '2rem',   fontWeight: 700, lineHeight: 1.25 },
  // … h3, h4, h5, h6
  subtitle1: { fontSize: '1rem',     fontWeight: 600, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.5 },
  body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.4 },
  overline:  { fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' },
  button:    { fontWeight: 600, textTransform: 'none' },     // Prism default: no SHOUTY buttons
}
```

`<Typography>` または `sx` 経由で適用します。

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

規約: ピクセル値（`p: '16px'`）ではなくスペーシング単位（`p: 2`）を使用してください。これにより一貫したリズムを保ち、調整も容易になります。

## シェイプとシャドウ {#shape--shadows}

ベースの角丸半径は `borderRadius` オプション（ピクセル数値）で設定します（`createPrismTheme({ borderRadius: 8 })`）。これは生成された MUI テーマの `theme.shape.borderRadius` として公開されます。シャドウは自動生成されます。

```typescript
shadows: [
  'none',
  '0 1px 2px rgba(0,0,0,0.05)',
  '0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.06)',
  // … 24 steps
]

customShadows: {
  z1:   '...',     // softer cards
  z4:   '...',     // floating panels
  z8:   '...',     // modals
  z16:  '...',     // popovers
  primary:   '...', // primary-tinted shadow
  secondary: '...',
  error: '...',
  warning: '...',
  info: '...',
  success: '...',
}
```

`shadows` には `<Paper elevation={N}>` を、カスタムバリアントには `sx` 経由で `boxShadow: 'customShadows.z4'` を使用してください。

## ダークモード {#dark-mode}

Prism は両方の MUI カラースキームをコンパイルします。コンポーネントは色に CSS 変数を使用し、スキーム固有のルールには `theme.applyStyles('dark', styles)` を使用します。レンダリングされるスタイルの選択に `theme.palette.mode` を使用すべきではありません。

`PrismProvider` は 3 つの明示的な所有権モデルをサポートしています。

| 所有者 | プロバイダ設定 | 設定値の更新 |
| --- | --- | --- |
| アプリケーション設定 | モード関連の props なし | `usePrismContext().setMode()` または設定ストア |
| 親コンポーネント | `mode` および `onModeChange` | 親が制御された prop を更新 |
| Web サイト設定 | `modeStorageKey` および任意の `defaultMode` | `usePrismContext().setMode()`（ネイティブ MUI が永続化と同期を実行） |

`mode` と `modeStorageKey` を併用しないでください。制御された選択は、グローバルの Prism 設定ストアに書き込まれることはありません。設定値は `light`、`dark`、または `system` であり、`theme.palette.mode` は解決済みのパレットを表します。`toggleMode()` は現在の解決済みパレットと反対のパレットを選択し、`setMode('system')` は OS の設定への追従を復元します。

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

`PrismProvider` は、ユーザーが **Save** を選択する前に色、コントラスト、プリセット、またはフォントサイズの変更を確認したいフォーム向けに `appearance` prop を受け取ります。下書きはフォーム内に保持してください。プレビュー対象のフィールドのみを渡し、ライトまたはダークをプレビューする場合は `mode` を別途渡します。**Cancel** を選択すると下書きがクリアされ、保存済みの外観が復元されます。ページをリロードした場合も下書きは破棄されます。

リモート設定を保存するには、サーバーが下書きを受け付けるのを待ってから、`useSettingsStore.getState().updateSettings(values)` で確定した値を適用します。保存に失敗した場合は、再試行できるよう下書きを保持したままにしてください。[プロバイダ実装](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/prism/src/core/provider.tsx)

### テーマのちらつき（Flash of Wrong Theme）防止（SSR） {#flash-of-wrong-theme-prevention-ssr}

サーバーレイアウトとクライアントツリーで同じ `PrismProvider` 設定（`modeStorageKey` と `defaultMode`）を使用し、表示コンテンツの前に `PrismThemeScript` をレンダリングしてください。これは MUI の `InitColorSchemeScript` とプロバイダの実際のセレクタを使用します。別途サイトブートストラップ、ストレージリスナー、または CSS パレットを追加しないでください。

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

両方のパレットが静的 HTML 内に存在します。小さな初期スクリプトが React の読み込み前に保存された設定を選択します。明示的に `system` をデフォルトにした場合は、JavaScript やストレージアクセスを持たない閲覧者向けに CSS メディアクエリのフォールバックも出力されます。明示的なライト／ダーク設定や強制モードが優先されます。スクリプトは CSP の `nonce` を受け取り、プロバイダの外部でレンダリングする場合は一致する `attribute` を渡してください。

Lumen のような収集型レンダラーでは、Prism は標準のクラスセレクタまたはデータ属性セレクタ向けの低優先度キャンバスルールも提供します。リテラルのパレット背景を使用すれば、外部 CSS が到着する前にブラウザが保存済みモードを描画できます。CSS 変数として表現された背景には、その定義が引き続き必要です。スクリプトとスタイルの両方のポリシーで同じ nonce を許可してください。サイト独自のスタイルが優先されます。

ファーストペイントを検証するには、ライトモードを使用しているシステムで Dark を選択し、外部 CSS の読み込みを遅延させてリロードしてください。最初のクライアントモジュールが実行される前にドキュメントの背景を確認します。設定を逆にした場合と System を選択した場合でも同様に繰り返してください。

アプリケーションパレットを指定するには、`themeOverrides={({ mode }) => ({ palette: ... })}` を渡します。ファクトリはこのコールバックを**両方**の具象モードに対して評価し、`system` で評価することはありません。共通のタイポグラフィやコンポーネント定義は、このコールバックの `mode` から独立させてください。コンポーネントスタイルで `theme.vars` と `theme.applyStyles()` を使用することで、サーバーとクライアントの初期マークアップの安定性が保たれます。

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

利用可能なプリセット（`PRESET_NAMES`）: `default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal`。すべてのプリセットがライトとダークのペアとなるパレットを提供します。プリセットのビジュアルアイデンティティが選択されたモードを上書きすることはありません。プリセットを選び、その上に `primaryColor`、`borderRadius`、`density` を重ねて設定できます。

## 密度（Density） {#density}

3 段階の密度設定により、スペーシング、タイポグラフィ、およびコントロールサイズを調整します。

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

テーブル、リスト、フォーム、ダイアログが自動的に連動します。情報密度の高い管理画面に便利です。

## ミックスイン {#mixins}

再利用可能なスタイルヘルパーです（ほとんどが `sx` にスプレッドして使用する `CSSObject` を返す関数です）。

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

組み込みミックスイン（`mixins` オブジェクトのキー）:

| ミックスイン | 効果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | グラデーションテキスト塗りつぶし |
| `bgGradient({ direction, colors, ... })` | 線形グラデーション背景 |
| `bgBlur({ blur, color })` | 背景ぼかし（バックドロップブラー） |
| `borderGradient({ color, borderWidth, borderRadius })` | グラデーションボーダー |
| `maxLine({ lines, lineHeight })` | 省略記号付きの複数行テキスト切り詰め |
| `scrollbarStyles(theme, { autoHide: true })` | テーマ対応のネイティブスクロールバー（精密ポインタでのホバー／フォーカス時に表示） |
| `hideScrollX` / `hideScrollY` | スクロールバー非表示コンテナ（オブジェクト） |

（独立したスクロールバー／省略記号ヘルパーも名前付きでエクスポートされています: `customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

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

プロジェクト全体の規約（例：「すべてのボタンを contained にし、大文字変換を無効化する」）を徹底するのに便利です。

## CSS 変数のエクスポート {#css-variables-export}

Prism プロバイダ周辺のコンポーネントや CSS では、`var(--prism-palette-primary-main)` のように MUI が出力する変数を使用してください。別のテーマジェネレータを使わなくても、アクティブなカラースキームと設定されたプレフィックスに自動的に追従します。

`generateCssVariables(theme, config)` は、単一の解決済みパレットを MUI 以外のコンシューマー向けに別の変数辞書へと投影します。

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

戻り値はスタイルシート文字列ではなくオブジェクトです。ブラウザ環境では、この API は投影された変数をドキュメントにも適用します。ペアとなる SSR スキームを提供したり `PrismThemeScript` を置き換えたりするものではないため、プロバイダと並べて第 2 のモード所有者として実行しないでください。

## アンチパターン {#anti-patterns}

- **コンポーネント内での 16 進数カラーコードのハードコーディング。** ダークモードやテーマ切り替えが機能するよう、`theme.palette.X` や `sx={{ color: 'primary.main' }}` を使用してください。
- **あらゆる箇所での `px` 指定。** スペーシング単位を使用し、タイポグラフィには相対単位の `rem` を使用してください。
- **ツリー内の複数の `<ThemeProvider>`。** 継承の混乱やスナックバーホストの重複の原因になります。
- **単発の色指定のためのコンポーネントごとの `styled()`。** 単発のスタイルには `sx` を、繰り返し使うパターンには `styled()` を使用してください。
- **競合するモード所有者。** 設定ストア、親による制御、または Web サイトネイティブの永続化のいずれか 1 つを選択し、サイト独自のストレージ／メディアクエリリスナーを追加しないでください。
- **`styleOverrides` における `:not(:first-of-type)` / `:nth-of-type` 兄弟セレクタ。** MUI v9 では従来の of-type パターンが廃止され、明示的な位置クラス（`ToggleButtonGroup` の `firstButton` / `middleButton` / `lastButton` や、他のグループ化コンポーネントにおける同様のクラス）が採用されました。of-type 形式は、コンシューマーがラッパー要素や Fragment を追加した瞬間に静かに誤動作します。位置クラスが存在しない場合の汎用的な代替としては、子要素位置セレクタ（`:first-child` / `:last-child` / `:nth-child`）を使用してください。
- **コンポーネントコード内の `forwardRef` ラッパー。** React 19 は `ref` を props 経由で自動的に渡します。props インターフェースに `ref?: Ref<HTMLElement>` を宣言して直接使用してください。`forwardRef` やその後の `displayName` 設定は不要です。

## 共有 Omnitron アイデンティティ — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console とこのドキュメントサイトは、どちらも `@omnitron-dev/prism/identity` を通じてパレットトークン、MUI テーマオーバーライド、およびベクターブランドマークを共有しています。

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
| `omnitronTokens` / `omnitronCssVariables(mode)` | 生の色、フォント、角丸トークンおよび CSS 変数マップ（`OmnitronColorMode`: `'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` をサポートするアクセシブルな SVG マーク（画面外または `prefers-reduced-motion` 下ではアニメーションを一時停止）およびペアとなるブランドロックアップ |
| `OmnitronSplash` | `OmnitronMark` を中心に構築された全面ローディングスプラッシュ |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | ファビコンや SSR シェル向けの生 SVG パスジオメトリおよび静的 SVG マークアップ |

## アプリケーションアイコンファミリー {#application-icon-families}

`@omnitron-dev/prism/icons` の `PrismIconProvider` は、ポータルを含め、レイアウト、エディター、グラフ、および MUI スロットにセマンティックなアイコンセットを提供します。`icons` プロパティは部分的な `PrismIconSet` を受け取り、指定されていないスロットには親またはバンドル済みのアイコンがそのまま使用されます。すべてのスロットをコンパイル時に網羅するには `Record<PrismIconName, PrismIconComponent>` を、列挙するには `prismIconNames` を使用してください。提供するコンポーネントは `SvgIconProps` を受け取り、SVG の ref を転送し、MUI のアクセシビリティセマンティクスを保持します。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

アートワークの提供およびライセンス管理はアプリケーション側で行います。このプロバイダーはアイコンの取得や、レンダリングされた DOM の置換を行いません。コンポーネントレベルの MUI スロットや明示的なアイコンプロパティが優先され、ネストされたプロバイダーは外側のセットを継承します。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのトークンでテーマ設定されるコンポーネント
- [レイアウト](./layouts.md) — `<DashboardLayout>` は密度設定を読み取ります
- [フックカタログ](./hooks-catalog.md) — `useSettingsStore`、テーマ対応フック
- [MUI v9 テーマドキュメント](https://mui.com/material-ui/customization/theming/) — 基盤となる仕組み
