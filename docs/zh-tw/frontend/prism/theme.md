---
sidebar_position: 7
id: "zh-tw/frontend/prism/theme"
slug: "/zh-tw/docs/frontend/prism/theme"
title: "主題"
description: "調色盤、字體排版、陰影、深色模式與預設風格。"
locale: "zh-tw"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# 主題 {#theme}

Prism 的主題建立在 MUI v9 主題之上並加上擴充功能（自訂陰影、密度權杖、品牌預設風格、執行時期主色覆寫）。工廠函式為 `createPrismTheme` —— 它會透過一組精簡的高階選項建構出完整的 MUI 主題。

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

> 大多數應用程式都不需要直接呼叫 `createPrismTheme` —— `<PrismProvider>` 會自動從設定存放區（settings store）為你建構主題。只有在 React 之外需要主題時（例如 SSR、Storybook、測試）才需要使用此工廠函式。

## 調色盤 {#palette}

`createPrismTheme` 不接收原始的 MUI `palette` 物件。取而代之的是選擇一個 `preset` 與（選用的）`primaryColor`，Prism 就會為你建構完整的調色盤——包含淺色／深色配色方案以及色版通道變體（channel variants）。產生的 `theme.palette` 為標準的 MUI 調色盤：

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

若要設定品牌色彩，請傳入 `primaryColor: '#7c4dff'` —— Prism 會自動推導出淺色／深色階調與對比文字色。若需更深入的自訂，可透過 `overrides` 選項傳遞原始 MUI 設定（`createPrismTheme({ overrides: { palette: { … } } })`）。

### 語意色彩權杖 {#semantic-colour-tokens}

在應用程式程式碼中應避免寫死十六進位色碼（hex codes），請改用主題權杖：

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

這樣能確保深色模式自動正常運作，並讓你在不修改元件程式碼的情況下重新套用外觀樣式。

### 易讀的狀態表面 {#readable-status-surfaces}

標準與柔和（soft）提示框（alerts）、柔和標籤條（chips）與柔和標籤（labels）共用同一套對比度原則。Prism 會將語意色調與疊合在 `background.paper` 上的半透明填色進行比較，在可行時選取對比度至少達 4.5:1 的色調。此機制會保留色彩權杖並同時輸出兩種配色方案規則，因此自訂 CSS 變數前綴與即時淺色／深色切換皆可持續運作。這也涵蓋直接放在 `PrismProvider` 或 `createPrismTheme` 底下的 MUI `Alert` 與 `Chip`。

自訂調色盤可以使用一般 MUI 色調角色或 Prism 的反轉深色色階。當所有提供的色調皆不具備足夠可讀性，或某個色彩只能由瀏覽器解析時，Prism 會改用 `text.primary`。反轉標籤則會使用主題的白色表面與灰色文字備援。由瀏覽器解析的色彩、自訂父層背景以及應用程式層級的 `sx` 覆寫，仍需在最終 UI 中確認對比度；該計算假設半透明填色下方為不透明的 `background.paper`。

提示框的 `color` 會覆寫其外觀；`severity` 仍負責決定其語意與圖示。例如，`<Alert severity="warning" color="error">` 會使用錯誤調色盤搭配警告圖示。請同時使用文字與色彩來說明狀態。

## 字體排版 {#typography}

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

`spacing: 8` 表示 `theme.spacing(N) === 8 × N` 像素。`sx` 簡寫屬性會將數值解讀為間距單位：

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

慣例：請使用間距單位（`p: 2`）而非像素值（`p: '16px'`）—— 這能讓版面節奏保持一致且易於調整。

## 形狀與陰影 {#shape--shadows}

透過 `borderRadius` 選項（以像素為單位的數值）設定基礎圓角半徑 —— `createPrismTheme({ borderRadius: 8 })`。它會以 `theme.shape.borderRadius` 的形式呈現在產生的 MUI 主題上。陰影則會為你自動產生：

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

一般 `shadows` 請搭配 `<Paper elevation={N}>` 使用；自訂陰影變體則透過 `sx` 中的 `boxShadow: 'customShadows.z4'` 套用。

## 深色模式 {#dark-mode}

Prism 會編譯兩種 MUI 配色方案。元件應使用 CSS 變數來指定色彩，並透過 `theme.applyStyles('dark', styles)` 撰寫特定方案的規則；不應使用 `theme.palette.mode` 來決定轉譯樣式。

`PrismProvider` 支援三種明確的擁有權模型：

| 擁有者 | Provider 設定 | 更新偏好設定 |
| --- | --- | --- |
| 應用程式設定 | 不傳入 mode 屬性 | `usePrismContext().setMode()` 或設定存放區 |
| 父層元件 | `mode` 與 `onModeChange` | 由父層更新受控屬性 |
| 網站偏好設定 | `modeStorageKey` 與選用的 `defaultMode` | `usePrismContext().setMode()`；由原生 MUI 負責持久化與同步 |

請勿同時使用 `mode` 與 `modeStorageKey`。受控模式下的選擇絕不會寫入全域 Prism 設定存放區。偏好設定的值為 `light`、`dark` 或 `system`；`theme.palette.mode` 則是解析後的調色盤。`toggleMode()` 會切換為相反的已解析調色盤，而 `setMode('system')` 則會恢復追蹤作業系統設定。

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

Prism 0.4.13 在 `PrismProvider` 中新增了 `appearance` 屬性。當使用者希望在點擊 **儲存** 前先預覽色彩、對比度、預設風格或字體大小的變更時，即可在表單中使用此屬性。請將草稿保留在表單中，僅傳入正在預覽的欄位；若要預覽淺色或深色模式，請另行傳入 `mode`。點擊 **取消** 會清除草稿並恢復已儲存的外觀。重新載入頁面同樣會捨棄草稿。

若要儲存遠端偏好設定，請等待伺服器接受草稿後，再透過 `useSettingsStore.getState().updateSettings(values)` 套用已確認的值。如果儲存失敗，請保留草稿以便重試。受控的 `mode` 與 `appearance` 皆已包含在已發布的 Prism 0.4.13 套件中。[Provider 實作](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### 防止主題閃爍（SSR） {#flash-of-wrong-theme-prevention-ssr}

已發布的 Prism 0.4.12 套件同時包含 `PrismThemeScript` 與 `modeStorageKey`。

請在伺服器端版面配置與用戶端元件樹中使用相同的 Provider 設定，並在可見內容之前轉譯 `PrismThemeScript`。它會使用 MUI 的 `InitColorSchemeScript` 與 Provider 的實際選擇器；請勿額外新增獨立的網站啟動腳本、儲存監聽器或 CSS 調色盤。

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

靜態 HTML 中同時包含兩種調色盤。這段精簡的初始腳本會在 React 載入前先選取已儲存的偏好設定。明確指定 `system` 預設值時，也會為未啟用 JavaScript 或無法存取儲存空間的閱讀環境輸出 CSS 媒體查詢備援。明確的淺色／深色偏好與強制模式具有較高優先權。該腳本支援傳入 CSP `nonce`；若在 Provider 之外轉譯，請傳入對應的 `attribute`。

在如 Lumen 等支援樣式收集的轉譯器中，Prism 也會為標準的類別或資料屬性選擇器提供低優先權的畫布規則。只要搭配字面值調色盤背景，瀏覽器就能在外部 CSS 抵達前先繪製已儲存的模式。若背景以 CSS 變數表示，仍須確保其定義存在。請在腳本與樣式政策中允許相同的 nonce。網站自身的樣式將具有最高優先權。

若要驗證首次繪製效果，請在設為淺色模式的系統上選擇深色，延遲載入外部 CSS 並重新整理。在第一個用戶端模組執行前檢查文件背景，接著將偏好對調以及選取 System 重複驗證。

若要設定應用程式調色盤，請傳入 `themeOverrides={({ mode }) => ({ palette: ... })}`。工廠函式會針對**兩種**具體模式分別執行該回呼，絕不會傳入 `system`。請讓通用的字體排版與元件定義獨立於該回呼的 mode 之外。元件樣式應使用 `theme.vars` 與 `theme.applyStyles()`，以確保初始伺服器與用戶端標記保持一致。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 預設風格 {#presets}

針對常見美學風格預先調校的調色盤。透過 `preset` 選項以名稱選取：

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

可用的預設風格（`PRESET_NAMES`）：`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal`。每組預設風格皆提供成對的淺色與深色調色盤，其視覺識別不會取代使用者選取的模式。請先選擇一組預設風格，再於其上疊加 `primaryColor`、`borderRadius` 與 `density`。

## 密度 {#density}

三種密度設定可同時調整間距、字體排版與控制項尺寸：

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

表格、清單、表單與對話框會自動套用調整，特別適合資訊密集的管理介面。

## 樣式混入（Mixins） {#mixins}

可重複使用的樣式輔助函式（多數會回傳可展開至 `sx` 中的 `CSSObject`）：

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

內建 mixins（`mixins` 物件上的鍵名）：

| Mixin | 效果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | 漸層文字填色 |
| `bgGradient({ direction, colors, ... })` | 線性漸層背景 |
| `bgBlur({ blur, color })` | 背景毛玻璃模糊 |
| `borderGradient({ color, borderWidth, borderRadius })` | 漸層邊框 |
| `maxLine({ lines, lineHeight })` | 多行文字截斷並顯示省略號 |
| `scrollbarStyles(theme, { autoHide: true })` | 原生主題化捲軸；在精準指標裝置上於懸停／聚焦時顯示 |
| `hideScrollX` / `hideScrollY` | 隱藏捲軸的容器（物件） |

（獨立的捲軸與文字省略輔助函式也以具名方式匯出：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

## 元件主題覆寫 {#components-theme-overrides}

透過 `overrides` 選項傳入原始的 MUI 元件覆寫設定：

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

適合用來強制落實全專案的一致慣例（例如：「所有按鈕皆為實心樣式且不轉為全大寫」）。

## 匯出 CSS 變數 {#css-variables-export}

對於 Prism Provider 周邊的元件與 CSS，請直接使用 MUI 輸出的變數，例如 `var(--prism-palette-primary-main)`。這些變數會自動跟隨目前的配色方案與已設定的前綴，不需另行使用主題產生器。

`generateCssVariables(theme, config)` 會將單一已解析的調色盤投影至獨立的變數字典，供非 MUI 使用者取用：

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

回傳結果為一個物件，而非樣式表字串。在瀏覽器環境中，此 API 也會將投影結果安裝至文件（document）中。它不會提供成對的 SSR 配色方案，也不能取代 `PrismThemeScript`；請勿在 Provider 旁將其作為第二個模式擁有者執行。

## 反模式 {#anti-patterns}

- **在元件中寫死十六進位色碼。** 請使用 `theme.palette.X` / `sx={{ color: 'primary.main' }}`，以確保深色模式與主題切換正常運作。
- **隨處使用 `px`。** 請改用間距單位；字體排版則使用相對單位 `rem`。
- **在元件樹中放置多個 `<ThemeProvider>`。** 會導致繼承混亂並產生重複的 snackbar 宿主容器。
- **為一次性色彩在每個元件上使用 `styled()`。** 單次使用的樣式請優先使用 `sx`；重複出現的模式再使用 `styled()`。
- **相互競爭的模式擁有者。** 請從設定存放區、受控父層元件或原生網站持久化之中擇一使用；不要為個別網站額外加入儲存或媒體查詢監聽器。
- **在 `styleOverrides` 中使用 `:not(:first-of-type)` / `:nth-of-type` 同層選擇器。** MUI v9 已捨棄舊有的 of-type 模式，改採明確的位置類別（例如 `ToggleButtonGroup` 上的 `firstButton` / `middleButton` / `lastButton`，以及其他群組元件上的類似標籤）。一旦使用者加入包裝元素或 fragment，of-type 形式就會靜默失效；在沒有位置類別可用時，請改用子元素位置選擇器（`:first-child` / `:last-child` / `:nth-child`）作為通用替代方案。
- **在元件程式碼中使用 `forwardRef` 包裝。** React 19 會自動透過 props 傳遞 `ref` —— 只需在 props 介面宣告 `ref?: Ref<HTMLElement>` 並直接使用即可，不再需要 `forwardRef` 或補上 `displayName`。

## 應用程式圖示家族 {#application-icon-families}

來自 `@omnitron-dev/prism/icons` 的 `PrismIconProvider` 會為版面配置、編輯器、圖表以及包含 portals 在內的 MUI 插槽提供語意化圖示集。其 `icons` 屬性接受部分的 `PrismIconSet`；未指定的插槽會保留父層或內建圖示。使用 `Record<PrismIconName, PrismIconComponent>` 可在編譯時期檢查所有插槽是否完整覆蓋，並可透過 `prismIconNames` 列舉所有插槽名稱。傳入的元件需接受 `SvgIconProps`、轉發 SVG ref 並保留 MUI 無障礙語意。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

圖示素材由應用程式自行提供與取得授權；Provider 不會遠端擷取圖示或替換已轉譯的 DOM。元件層級的 MUI 插槽與明確傳入的圖示屬性具有較高優先權；巢狀 Provider 會繼承外層圖示集。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) —— 透過這些權杖進行主題化的元件
- [版面配置](./layouts.md) —— `<DashboardLayout>` 會讀取密度設定
- [Hooks 目錄](./hooks-catalog.md) —— `useSettingsStore` 與主題感知 Hooks
- [MUI v9 主題設定文件](https://mui.com/material-ui/customization/theming/) —— 底層基礎架構
