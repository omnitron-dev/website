---
sidebar_position: 7
id: "ja/frontend/prism/theme"
slug: "/ja/docs/frontend/prism/theme"
title: "テーマ"
description: "パレット、タイポグラフィ、シャドウ、ダークモード、プリセット。"
locale: "ja"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# テーマ {#theme}

Prism のテーマは、MUI v9 のテーマに独自の拡張（カスタムシャドウ、密度トークン、ブランドプリセット、実行時のプライマリカラー上書きなど）を加えたものです。ファクトリ関数である `createPrismTheme` を使用すると、少数の高レベルなオプションから完全な MUI テーマを生成できます。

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

> ほとんどのアプリケーションでは `createPrismTheme` を直接呼び出す必要はありません。`<PrismProvider>` が設定ストアからテーマを自動的に構築します。SSR、Storybook、テストなど、React の外側でテーマが必要な場合にこのファクトリを使用してください。

## パレット {#palette}

`createPrismTheme` は生の MUI `palette` オブジェクトを直接受け取りません。代わりに `preset` と（必要に応じて）`primaryColor` を指定すると、Prism がライト／ダークのカラースキームやチャンネルバリアントを含む完全なパレットを構築します。生成される `theme.palette` は標準的な MUI パレットです。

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

ブランドカラーを設定するには `primaryColor: '#7c4dff'` のように指定します。Prism がライト／ダークのシェードおよびコントラストテキストを自動的に導出します。さらに詳細なカスタマイズを行う場合は、`overrides` オプションを通じて生の MUI オプションを渡します（`createPrismTheme({ overrides: { palette: { … } } })`）。

### セマンティックカラートークン {#semantic-colour-tokens}

アプリケーションコードでは 16 進数カラーコードの使用を避け、テーマトークンを使用してください。

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

これによりダークモードが自動的に機能するようになり、コンポーネントコードを変更せずに外観の着せ替え（リスキン）が可能になります。

### 視認性の高いステータスサーフェス {#readable-status-surfaces}

標準およびソフト（soft）のアラート、ソフトチップ、ソフトラベルは、単一のコントラストポリシーを共有しています。Prism はセマンティックカラートーンと、`background.paper` の上に合成された半透明の塗りつぶし色とを比較し、可能な場合は少なくとも 4.5:1 のコントラスト比を持つトーンを選択します。これによりカラートークンが保持され、両方のスキームルールが出力されるため、カスタム CSS 変数プレフィックスやライト／ダークのライブ切り替えも引き続き機能します。これは `PrismProvider` または `createPrismTheme` の配下で直接使用される MUI の `Alert` および `Chip` にも適用されます。

カスタムパレットでは、通常の MUI トーンロールまたは Prism の反転ダークスケールのいずれかを使用できます。提供されたトーンのいずれも十分な視認性を満たさない場合、またはブラウザーでのみ解決可能な色である場合、Prism は `text.primary` を使用します。反転ラベルは、テーマの白サーフェスとグレーテキストのフォールバックを使用します。ブラウザーで解決される色、カスタムの親背景、およびアプリケーション側の `sx` による上書きについては、最終的な UI でのコントラスト確認が必要です。計算では、半透明の塗りつぶしの下に不透明な `background.paper` があることを前提としています。

アラートの `color` は外観を上書きしますが、`severity` は引き続き意味とアイコンを選択します。たとえば、`<Alert severity="warning" color="error">` は warning アイコンとともに error パレットを使用します。色だけでなくテキストでも状態を説明するようにしてください。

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

`<Typography>` または `sx` で適用します。

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## スペーシング {#spacing}

`spacing: 8` は `theme.spacing(N) === 8 × N` ピクセルを意味します。`sx` の省略記法では数値がスペーシング単位として解釈されます。

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

規約として、ピクセル値（`p: '16px'`）ではなくスペーシング単位（`p: 2`）を使用してください。これによりリズムの一貫性と調整のしやすさが保たれます。

## シェイプとシャドウ {#shape--shadows}

基本の角丸半径は `borderRadius` オプション（ピクセル単位の数値）で設定します（`createPrismTheme({ borderRadius: 8 })`）。これは生成された MUI テーマ上で `theme.shape.borderRadius` として参照できます。シャドウは自動的に生成されます。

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

`shadows` には `<Paper elevation={N}>` を、カスタムバリアントには `sx` 経由で `boxShadow: 'customShadows.z4'` を使用します。

## ダークモード {#dark-mode}

Prism は両方の MUI カラースキームをコンパイルします。コンポーネントは色に CSS 変数を使用し、スキーム固有のルールには `theme.applyStyles('dark', styles)` を使用します。`theme.palette.mode` を使ってレンダリング時のスタイルを選択するべきではありません。

`PrismProvider` は 3 つの明示的な所有モデルをサポートしています。

| 所有者 | プロバイダー設定 | 設定の更新方法 |
| --- | --- | --- |
| アプリケーション設定 | モード関連の props なし | `usePrismContext().setMode()` または設定ストア |
| 親コンポーネント | `mode` および `onModeChange` | 親が制御（controlled）prop を更新 |
| ウェブサイト設定 | `modeStorageKey` および任意の `defaultMode` | `usePrismContext().setMode()`（ネイティブ MUI が永続化および同期を実行） |

`mode` と `modeStorageKey` を同時に指定しないでください。制御された選択状態がグローバルの Prism 設定ストアに書き込まれることはありません。設定値は `light`、`dark`、または `system` であり、`theme.palette.mode` は解決後のパレットです。`toggleMode()` は現在の解決済みパレットの反対側を選択し、`setMode('system')` は OS 追従を復元します。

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

Prism 0.4.13 では `PrismProvider` に `appearance` prop が追加されました。**保存**を選択する前に、カラー、コントラスト、プリセット、またはフォントサイズの変更を確認したいフォームで使用します。ドラフトはフォーム内に保持してください。プレビュー対象のフィールドのみを渡し、ライトまたはダークをプレビューする場合は `mode` を個別に渡します。**キャンセル**するとドラフトがクリアされ、保存済みの外観が復元されます。ページをリロードした場合もドラフトは破棄されます。

リモートの設定を保存するには、サーバーがドラフトを受理するのを待ち、確認された値を `useSettingsStore.getState().updateSettings(values)` で適用します。保存に失敗した場合は、再試行できるようにドラフトを保持したままにします。制御された `mode` と `appearance` はどちらも公開済みの Prism 0.4.13 パッケージで利用可能です。[プロバイダー実装](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### テーマのちらつき防止（SSR） {#flash-of-wrong-theme-prevention-ssr}

公開済みの Prism 0.4.12 パッケージには、`PrismThemeScript` と `modeStorageKey` の両方が含まれています。

サーバーレイアウトとクライアントツリーで同じプロバイダー設定を使用してください。表示コンテンツの前に `PrismThemeScript` をレンダリングします。これは MUI の `InitColorSchemeScript` とプロバイダーの実際のセレクターを使用するため、サイト独自のブートストラップ処理、ストレージリスナー、または CSS パレットを別途追加しないでください。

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

両方のパレットは静的 HTML 内に存在します。小さな初期スクリプトが React の読み込み前に保存された設定を選択します。明示的な `system` デフォルトを指定すると、JavaScript やストレージアクセスを持たないリーダー向けに CSS メディアフォールバックも出力されます。明示的なライト／ダーク設定および強制モードが優先されます。このスクリプトは CSP `nonce` を受け取り、プロバイダーの外部でレンダリングする場合は一致する `attribute` を渡します。

Lumen などの収集型レンダラー（collecting renderer）では、Prism は標準のクラスまたは data 属性セレクターに対して低優先度のキャンバスルールも提供します。リテラルのパレット背景を使用している場合、ブラウザーは外部 CSS が到着する前に保存されたモードを描画できます。CSS 変数として表現された背景には、その変数の定義が必要です。スクリプトポリシーとスタイルポリシーの両方で同じ nonce を許可してください。サイト独自のスタイルが優先されます。

初回ペイントを検証するには、Light を使用しているシステム上で Dark を選択し、外部 CSS を遅延させてリロードします。最初のクライアントモジュールが実行される前のドキュメント背景を確認してください。設定を反転させた場合や System を選択した場合でも同様に確認します。

アプリケーションパレットを指定するには、`themeOverrides={({ mode }) => ({ palette: ... })}` を渡します。ファクトリはこのコールバックを**両方**の具体的なモードに対して評価し、`system` に対しては評価しません。共通のタイポグラフィおよびコンポーネント定義は、このコールバックのモードに依存しないように保ってください。コンポーネントスタイルでは `theme.vars` と `theme.applyStyles()` を使用することで、サーバーとクライアントの初期マークアップの一貫性を維持します。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## プリセット {#presets}

一般的なデザインテイストに合わせて事前調整されたパレットです。`preset` オプションに名前を指定して選択します。

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

利用可能なプリセット（`PRESET_NAMES`）は、`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal` です。すべてのプリセットはライトとダークのペアとなるパレットを提供します。プリセットのビジュアルアイデンティティによって選択中のモードが置き換わることはありません。プリセットを選び、その上に `primaryColor`、`borderRadius`、`density` を重ねて設定します。

## 密度 {#density}

3 段階の密度（density）設定により、スペーシング、タイポグラフィ、およびコントロールサイズを調整します。

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

テーブル、リスト、フォーム、ダイアログが自動的に追従します。情報量の多い管理画面（admin surface）に便利です。

## ミックスイン {#mixins}

再利用可能なスタイルヘルパーです（ほとんどが `sx` にスプレッドして使用する `CSSObject` を返す関数です）。

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

組み込みのミックスイン（`mixins` オブジェクトのキー）：

| ミックスイン | 効果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | グラデーションテキスト塗りつぶし |
| `bgGradient({ direction, colors, ... })` | 線形グラデーション背景 |
| `bgBlur({ blur, color })` | 背景ぼかし（backdrop blur） |
| `borderGradient({ color, borderWidth, borderRadius })` | グラデーションボーダー |
| `maxLine({ lines, lineHeight })` | 省略記号付きの複数行テキスト切り詰め |
| `scrollbarStyles(theme, { autoHide: true })` | ネイティブテーマ対応スクロールバー（精密ポインターでのホバー／フォーカス時に表示） |
| `hideScrollX` / `hideScrollY` | スクロールバー非表示コンテナ（オブジェクト） |

（独立したスクロールバー／省略記号ヘルパーも名前付きでエクスポートされています：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

## コンポーネントのテーマ上書き {#components-theme-overrides}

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

プロジェクト全体の規約（例：「すべてのボタンは contained とし、大文字変換（uppercase）を行わない」）を強制するのに便利です。

## CSS 変数のエクスポート {#css-variables-export}

Prism プロバイダー周辺のコンポーネントや CSS では、`var(--prism-palette-primary-main)` のような MUI が出力する変数を使用してください。これらは別のテーマジェネレーターを使うことなく、アクティブなカラースキームと設定されたプレフィックスに追従します。

`generateCssVariables(theme, config)` は、単一の解決済みパレットを MUI 以外のコンシューマー向けに独立した変数辞書として射影します。

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

戻り値はスタイルシート文字列ではなくオブジェクトです。ブラウザー環境では、この API はその射影をドキュメントにもインストールします。ただし、ペアとなる SSR スキームを提供したり `PrismThemeScript` を置き換えたりするものではないため、プロバイダーと並べて第 2 のモード所有者として実行しないでください。

## アンチパターン {#anti-patterns}

- **コンポーネント内でのハードコードされた 16 進数カラー。** ダークモードやテーマ切り替えが機能するよう、`theme.palette.X` や `sx={{ color: 'primary.main' }}` を使用してください。
- **あらゆる場所での `px` 使用。** スペーシング単位を使用し、タイポグラフィには相対単位の `rem` を使用してください。
- **ツリー内での複数の `<ThemeProvider>` の配置。** 継承の混乱やスナックバーホストの重複の原因になります。
- **単発の色のためにコンポーネントごとに `styled()` を使用すること。** 単発のスタイルには `sx` を、繰り返し使うパターンには `styled()` を使用してください。
- **競合するモード所有者。** 設定ストア、制御された親コンポーネント、またはネイティブのウェブサイト永続化のいずれかを選択し、サイト独自のストレージ／メディアリスナーを追加しないでください。
- **`styleOverrides` 内での `:not(:first-of-type)` / `:nth-of-type` 兄弟セレクター。** MUI v9 では従来の of-type パターンを廃止し、明示的な位置クラス（`ToggleButtonGroup` の `firstButton` / `middleButton` / `lastButton` や、他のグループ化コンポーネントの同様のタグ）を採用しています。of-type 形式は、コンシューマーがラッパー要素やフラグメントを追加すると静かに誤動作します。位置クラスが存在しない場合の汎用的な代替手段としては、子位置セレクター（`:first-child` / `:last-child` / `:nth-child`）を使用してください。
- **コンポーネントコード内での `forwardRef` ラッパー。** React 19 では `ref` が props を通じて自動的に渡されるため、props インターフェースに `ref?: Ref<HTMLElement>` を宣言して直接使用してください。`forwardRef` や後続の `displayName` 設定は不要です。

## アプリケーションアイコンファミリー {#application-icon-families}

`@omnitron-dev/prism/icons` の `PrismIconProvider` は、ポータルを含むレイアウト、エディター、グラフ、および MUI スロットにセマンティックアイコンセットを提供します。`icons` prop は部分的な `PrismIconSet` を受け取り、指定されていないスロットは親またはバンドル済みのアイコンを保持します。すべてのスロットのコンパイル時カバレッジには `Record<PrismIconName, PrismIconComponent>` を、それらの列挙には `prismIconNames` を使用してください。提供されたコンポーネントは `SvgIconProps` を受け取り、SVG ref を転送し、MUI のアクセシビリティセマンティクスを保持します。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

アイコンのアートワークの提供およびライセンス管理はアプリケーション側で行います。プロバイダーがアイコンを取得したり、レンダリング済みの DOM を置き換えたりすることはありません。コンポーネントレベルの MUI スロットおよび明示的なアイコン props が優先され、ネストされたプロバイダーは外側のセットを継承します。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのトークンでテーマ設定されるコンポーネント
- [レイアウト](./layouts.md) — density を読み取る `<DashboardLayout>`
- [フックカタログ](./hooks-catalog.md) — `useSettingsStore`、テーマ対応フック
- [MUI v9 テーマ設定ドキュメント](https://mui.com/material-ui/customization/theming/) — 基盤となる技術ドキュメント
