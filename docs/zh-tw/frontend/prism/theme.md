---
sidebar_position: 7
id: "zh-tw/frontend/prism/theme"
slug: "/zh-tw/docs/frontend/prism/theme"
title: "主題"
description: "調色盤、字體排印、陰影、深色模式與預設集。"
locale: "zh-tw"
canonicalId: "frontend/prism/theme"
canonicalSha256: "fe387c90a8acd33d"
---

# 主題 {#theme}

Prism 的主題建基於 MUI v9 的主題並加以擴充（自訂陰影、密度權杖、品牌預設集、執行時期主色覆寫）。工廠函式為 `createPrismTheme` — 它只需透過一組精簡的高階選項，即可建構完整的 MUI 主題。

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

> 大多數應用程式永遠不需要直接呼叫 `createPrismTheme` — `<PrismProvider>` 會自動從設定存放區為您建構主題。只有在 React 以外的環境需要主題時（如 SSR、Storybook、測試）才需使用此工廠函式。

## 調色盤 {#palette}

`createPrismTheme` 不接受原始的 MUI `palette` 物件。取而代之的是，您只需選擇一個 `preset` 以及（選擇性的）`primaryColor`，Prism 就會為您建構完整的調色盤 — 包含淺色／深色配色方案與色版通道變體。產生的 `theme.palette` 即為標準的 MUI 調色盤：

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

若要設定品牌色彩，請傳入 `primaryColor: '#7c4dff'` — Prism 會自動推導出淺色／深色色階以及對比文字色彩。若需更深入的自訂，可透過 `overrides` 選項傳入原始 MUI 選項（`createPrismTheme({ overrides: { palette: { … } } })`）。

### 語意化色彩權杖 {#semantic-colour-tokens}

避免在應用程式程式碼中寫死十六進位色碼 — 請使用主題權杖：

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

這能讓深色模式自動正常運作，並讓您在不修改元件程式碼的情況下更換外觀風格。

### 高可讀性的狀態表面 {#readable-status-surfaces}

標準與柔和樣式的提示（alert）、柔和標籤晶片（soft chip）以及柔和標籤（soft label）共用同一套對比度策略。Prism 會將語意化色調與合成在 `background.paper` 上的半透明填滿色彩進行比較，並在可用時選取對比度至少達 4.5:1 的色調。它會保留色彩權杖並同時輸出兩種配色方案的規則，因此自訂 CSS 變數前綴與即時淺色／深色切換皆能持續正常運作。這也涵蓋直接於 `PrismProvider` 或 `createPrismTheme` 下使用的 MUI `Alert` 與 `Chip`。

自訂調色盤可使用一般的 MUI 色調角色，或 Prism 的反轉深色色階。當所提供的色調皆不足以清晰辨識，或某個色彩僅能由瀏覽器解析時，Prism 會改用 `text.primary`。反轉標籤則會使用主題的白色表面與灰色文字備案。由瀏覽器解析的色彩、自訂父層背景以及應用程式層級的 `sx` 覆寫，仍需在最終 UI 中進行對比度檢查；上述計算假設半透明填滿層下方為不透明的 `background.paper`。

提示元件的 `color` 會覆寫其外觀樣式，而 `severity` 仍負責決定其語意與圖示。例如，`<Alert severity="warning" color="error">` 會搭配警告圖示使用錯誤調色盤。請同時使用文字與色彩來說明狀態。

## 字體排印 {#typography}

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

透過 `<Typography>` 或 `sx` 套用：

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## 間距 {#spacing}

`spacing: 8` 表示 `theme.spacing(N) === 8 × N` 像素。`sx` 簡寫屬性會以間距單位解讀數值：

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

慣例：請使用間距單位（`p: 2`）而非像素值（`p: '16px'`）— 這能維持視覺節奏一致且便於調整。

## 形狀與陰影 {#shape--shadows}

透過 `borderRadius` 選項（以 px 為單位的數字）設定基礎圓角半徑 — `createPrismTheme({ borderRadius: 8 })`。它會在產生的 MUI 主題上呈現為 `theme.shape.borderRadius`。陰影則會為您自動產生：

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

一般 `shadows` 請使用 `<Paper elevation={N}>`；自訂陰影變體則透過 `sx` 使用 `boxShadow: 'customShadows.z4'`。

## 深色模式 {#dark-mode}

Prism 會編譯兩種 MUI 配色方案。元件應使用 CSS 變數來指定色彩，並以 `theme.applyStyles('dark', styles)` 撰寫特定配色方案的規則；不應透過 `theme.palette.mode` 來決定要渲染的樣式。

`PrismProvider` 支援三種明確的所有權模型：

| 所有權者 | Provider 設定 | 更新偏好設定 |
| --- | --- | --- |
| 應用程式設定 | 不傳入 mode 屬性 | `usePrismContext().setMode()` 或設定存放區 |
| 父元件 | `mode` 與 `onModeChange` | 由父元件更新受控屬性 |
| 網站偏好設定 | `modeStorageKey` 與選擇性的 `defaultMode` | `usePrismContext().setMode()`；原生 MUI 會將其持久化並同步 |

切勿同時混用 `mode` 與 `modeStorageKey`。受控選擇永遠不會寫入全域的 Prism 設定存放區。偏好值可為 `light`、`dark` 或 `system`；`theme.palette.mode` 則是解析後的調色盤模式。`toggleMode()` 會切換至相反的解析後調色盤，而 `setMode('system')` 則會恢復追蹤作業系統設定。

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

### 儲存前預覽變更 {#preview-before-saving}

`PrismProvider` 接受 `appearance` 屬性，適用於讓使用者在按下 **Save** 之前先預覽色彩、對比度、預設集或字型大小變更的表單。請將草稿保留在表單中。僅傳入正在預覽的欄位，並在預覽淺色或深色模式時另外傳入 `mode`。**Cancel** 會清除草稿並恢復已儲存的外觀設定。重新載入頁面同樣會捨棄草稿。

若要儲存遠端偏好設定，請先等待伺服器接受草稿，再透過 `useSettingsStore.getState().updateSettings(values)` 套用確認後的值。若儲存失敗，請保留草稿以便重試。[Provider 實作](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### 防止錯誤主題閃爍（SSR） {#flash-of-wrong-theme-prevention-ssr}

在伺服器端版面配置與用戶端元件樹中使用相同的 `PrismProvider` 設定（`modeStorageKey` 與 `defaultMode`），並在任何可見內容之前渲染 `PrismThemeScript`。它會使用 MUI 的 `InitColorSchemeScript` 與 Provider 實際的選擇器；請勿額外加入網站啟動腳本、儲存監聽器或 CSS 調色盤。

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

兩種調色盤皆會包含在靜態 HTML 中。精簡的初始化腳本會在 React 載入前先選取已儲存的偏好設定。明確指定的 `system` 預設值亦會輸出 CSS 媒體查詢備案，供未啟用 JavaScript 或無法存取儲存空間的讀者使用。明確的淺色／深色偏好與強制模式具有較高優先權。該腳本接受 CSP `nonce`；若於 Provider 之外渲染，請傳入對應的 `attribute`。

在如 Lumen 這類收集式渲染器中，Prism 也會針對標準 class 或 data 屬性選擇器提供低優先權的畫布（canvas）規則。只要使用字面調色盤背景色，瀏覽器便能在外部 CSS 抵達前先繪製已儲存的模式。以 CSS 變數表示的背景仍需要其變數定義。請在腳本與樣式 CSP 原則中皆允許相同的 nonce。網站自身的樣式仍保有最高優先權。

若要驗證首次繪製效果，請在採用淺色模式的系統上選擇深色模式、延遲外部 CSS 載入並重新整理頁面。在第一個用戶端模組執行前檢查文件背景色彩。接著反轉偏好設定並選擇 System 再重複驗證。

若要設定應用程式調色盤，請傳入 `themeOverrides={({ mode }) => ({ palette: ... })}`。工廠函式會針對**兩種**具體模式分別評估該回呼函式，絕不會傳入 `system`。請讓共用的字體排印與元件定義獨立於該回呼的 `mode` 之外。元件樣式應使用 `theme.vars` 與 `theme.applyStyles()`，以確保伺服端與用戶端初始標記維持一致穩定。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 預設集 {#presets}

針對常見視覺風格預先調校的調色盤。可透過 `preset` 選項依名稱選取：

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

可用的預設集（`PRESET_NAMES`）：`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal`。每個預設集皆提供成對的淺色與深色調色盤。其視覺風格並不會取代所選的模式。請先挑選預設集，再於其上疊加 `primaryColor`、`borderRadius` 與 `density`。

## 密度 {#density}

三種密度設定會一併調整間距、字體排印與控制項大小：

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

表格、清單、表單與對話方塊皆會自動配合調整。非常適合資訊密集的管理介面。

## Mixins {#mixins}

可重複使用的樣式輔助函式（多數為回傳 `CSSObject` 的函式，可直接展開傳入 `sx`）：

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

內建 mixins（`mixins` 物件上的鍵值）：

| Mixin | 效果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | 漸層文字填色 |
| `bgGradient({ direction, colors, ... })` | 線性漸層背景 |
| `bgBlur({ blur, color })` | 背景模糊效果 |
| `borderGradient({ color, borderWidth, borderRadius })` | 漸層邊框 |
| `maxLine({ lines, lineHeight })` | 多行文字截斷並加上省略號 |
| `scrollbarStyles(theme, { autoHide: true })` | 原生主題化捲軸；在精確指標裝置上於懸停／聚焦時顯示 |
| `hideScrollX` / `hideScrollY` | 隱藏捲軸的容器（物件形式） |

（獨立的捲軸／省略號輔助函式亦具名匯出：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

## 元件主題覆寫 {#components-theme-overrides}

透過 `overrides` 選項傳入原始 MUI 元件覆寫設定：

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

適合用來強制落實整個專案的設計規範（例如：「所有按鈕皆為實心樣式、不使用全大寫」）。

## 匯出 CSS 變數 {#css-variables-export}

對於位於 Prism provider 周邊的元件與 CSS，請直接使用 MUI 輸出的變數，例如 `var(--prism-palette-primary-main)`。它們會自動跟隨目前啟用的配色方案與所設定的前綴，無需額外的主題產生器。

`generateCssVariables(theme, config)` 會將單一已解析的調色盤投影至獨立的變數字典，供非 MUI 的取用端使用：

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

回傳結果是一個物件，而非樣式表字串。在瀏覽器中，此 API 也會將投影結果套用至文件（document）。它不會提供成對的 SSR 配色方案，也不能取代 `PrismThemeScript`；請勿在 Provider 旁將它作為第二個模式所有權者執行。

## 反模式 {#anti-patterns}

- **在元件中寫死十六進位色碼。** 請使用 `theme.palette.X` / `sx={{ color: 'primary.main' }}`，才能確保深色模式與主題切換正常運作。
- **到處都使用 `px`。** 請改用間距單位；字體排印則使用相對單位 `rem`。
- **在元件樹中放置多個 `<ThemeProvider>`。** 這會導致繼承混亂與重複的 snackbar 容器。
- **為了單次使用的色彩而在每個元件中撰寫 `styled()`。** 單次樣式請優先使用 `sx`；反覆出現的模式才使用 `styled()`。
- **彼此競爭的模式所有權者。** 請從設定存放區、受控父元件或原生網站持久化機制中擇一使用；切勿額外加入各網站專屬的儲存／媒體查詢監聽器。
- **在 `styleOverrides` 中使用 `:not(:first-of-type)`／`:nth-of-type` 同層選擇器。** MUI v9 已捨棄舊有的 of-type 模式，改為提供明確的位置類別（例如 `ToggleButtonGroup` 上的 `firstButton`／`middleButton`／`lastButton`，以及其他群組元件上的類似標籤）。一旦取用端加入包裝元素或 fragment，of-type 寫法就會靜默失效；當沒有對應的位置類別時，子元素位置選擇器（`:first-child`／`:last-child`／`:nth-child`）才是通用的替代方案。
- **在元件程式碼中使用 `forwardRef` 包裝器。** React 19 會自動透過 props 傳遞 `ref` — 只需在 props 介面上宣告 `ref?: Ref<HTMLElement>` 並直接使用即可，不需 `forwardRef`，也不必補寫 `displayName`。

## 共用 Omnitron 品牌識別 — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console 與本文件網站皆透過 `@omnitron-dev/prism/identity` 共用調色盤權杖、MUI 主題覆寫設定與向量品牌標誌：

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

| 匯出項目 | 用途 |
| --- | --- |
| `omnitronTheme({ mode })` | `PrismProvider.themeOverrides` 回呼函式，回傳成對的淺色／深色 MUI 覆寫設定與 `--omni-*` CSS 變數 |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 原始色彩、字型與圓角權杖以及 CSS 變數對應表（`OmnitronColorMode`：`'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | 具備無障礙支援的 SVG 標誌，支援 `state: 'idle' \| 'loading' \| 'success' \| 'error'`（在畫面外或 `prefers-reduced-motion` 啟用時會暫停動畫）以及成對的品牌標誌組合 |
| `OmnitronSplash` | 基於 `OmnitronMark` 建構的全版面載入啟動畫面 |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | 用於 favicon 或 SSR 殼層的原始 SVG 路徑幾何資料與靜態 SVG 標記 |

## 應用程式圖示系列 {#application-icon-families}

來自 `@omnitron-dev/prism/icons` 的 `PrismIconProvider` 會為版面配置、編輯器、圖表以及 MUI 插槽（包含 portal）提供語意圖示集。其 `icons` prop 接受部分的 `PrismIconSet`；未提供的插槽會保留上層或套件內建的圖示。使用 `Record<PrismIconName, PrismIconComponent>` 可在編譯時期涵蓋每個插槽，並透過 `prismIconNames` 來列舉所有插槽。提供的元件會接受 `SvgIconProps`、轉發 SVG ref，並保留 MUI 的無障礙語意。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

應用程式需自行提供圖示素材並取得相應授權。該提供者（provider）不會擷取圖示或取代已算繪的 DOM。元件層級的 MUI 插槽與明確傳入的圖示 prop 具有較高優先順序；巢狀的提供者則會繼承外層的圖示集。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 透過這些權杖設定佈景主題的元件
- [版面配置](./layouts.md) — `<DashboardLayout>` 會讀取密度設定
- [Hook 目錄](./hooks-catalog.md) — `useSettingsStore`、支援佈景主題的 Hook
- [MUI v9 佈景主題文件](https://mui.com/material-ui/customization/theming/) — 底層基礎架構
