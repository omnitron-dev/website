---
sidebar_position: 7
id: "zh-tw/frontend/prism/theme"
slug: "/zh-tw/docs/frontend/prism/theme"
title: "佈景主題"
description: "調色盤、字體排版、陰影、深色模式與預設樣式。"
locale: "zh-tw"
canonicalId: "frontend/prism/theme"
canonicalSha256: "7f9da457fa62b672"
---

# 佈景主題 {#theme}

Prism 的佈景主題建立於 MUI v9 佈景主題之上並進行擴充（包含自訂陰影、密度權杖、品牌預設樣式，以及執行時期主色覆寫）。工廠函式為 `createPrismTheme`——它能根據一組精簡的高階選項建構出完整的 MUI 佈景主題。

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

> 大多數應用程式不需要直接呼叫 `createPrismTheme`——`<PrismProvider>`
> 會自動從設定儲存區為您建構佈景主題。僅當您在 React 之外需要佈景主題時
> （例如 SSR、Storybook、測試）才需要使用此工廠函式。為避免將所有
> `@mui/material/locale` 語系目錄都打包進去，請透過 `<PrismProvider muiLocale={enUS}>`
> 傳入特定的 MUI `Localization` 物件（`@omnitron-dev/prism/core` 與
> `/core/ltr` 皆有支援，預設為 `enUS`），或從 `@omnitron-dev/prism/theme`
> 呼叫 `createPrismThemeWithLocale(locale, options)`（基於字串的
> `createPrismTheme({ locale })` 會保留完整的語系登錄表）。

## 調色盤 {#palette}

`createPrismTheme` 不接收原始的 MUI `palette` 物件。相反地，您只需選擇一個
`preset` 並（選擇性地）指定 `primaryColor`，Prism 就會為您建構完整的調色盤——包含淺色／深色色彩方案與色頻變體。產生的 `theme.palette` 是標準的 MUI 調色盤：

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

若要設定品牌色彩，請傳入 `primaryColor: '#7c4dff'`——Prism 會自動推導出淺色／深色色階與對比文字色。若需更深入的自訂，請透過 `overrides` 選項傳入原始的 MUI 選項（`createPrismTheme({ overrides: { palette: { … } } })`）。

### 語意色彩權杖 {#semantic-colour-tokens}

請避免在應用程式程式碼中寫死十六進位色碼——請改用佈景主題權杖：

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

這能確保深色模式自動正常運作，並讓您無須修改元件程式碼即可更換外觀風格。

### 可讀狀態表面 {#readable-status-surfaces}

標準與柔和（soft）警示框、柔和晶片（chip）與柔和標籤（label）共用同一套對比度原則。Prism 會將語意色調與其疊加在 `background.paper` 上的半透明填充進行比較，並在可用時選取對比度至少達 4.5:1 的色調。它會保留色彩權杖並同時輸出兩種色彩方案規則，因此自訂 CSS 變數前綴與即時淺色／深色切換皆能持續正常運作。這同樣涵蓋直接置於 `PrismProvider` 或 `createPrismTheme` 底下的 MUI `Alert` 與 `Chip`。

自訂調色盤可使用一般 MUI 色調角色，或使用 Prism 的反轉深色色階。當所提供的色調皆不可讀，或某個色彩僅能由瀏覽器解析時，Prism 會改用 `text.primary`。反轉標籤則會使用佈景主題的白色表面與灰色文字作為備援。由瀏覽器解析的色彩、自訂父層背景以及應用程式的 `sx` 覆寫，仍需在最終 UI 中檢查對比度；該計算假設半透明填充下方為不透明的 `background.paper`。

警示框的 `color` 會覆寫其外觀；`severity` 仍負責決定其語意與圖示。例如，`<Alert severity="warning" color="error">` 會使用錯誤調色盤搭配警告圖示。請同時使用文字與色彩來說明狀態。

## 字體排版 {#typography}

Prism 定義了三種字型家族（位於 `@omnitron-dev/prism/theme` 的 `typography.fontFamily`）。`createPrismTheme` 會維持 MUI 預設的 `typography.fontSize`（`14`）不變；執行時期的根元素 `rem` 縮放比例（`12–20` px，預設為 `16`）由 `useSettingsStore` 管理，並由 `PrismProvider` 套用至 `<html>`：

- **`primary`**（內文與 UI）：`'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`**（標題 `h1`–`h6`）：`'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`**（程式碼與表格數據）：`'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

透過 `<Typography>` 或 `sx` 套用：

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## 間距 {#spacing}

`spacing: 8` 代表 `theme.spacing(N) === 8 × N` 像素。`sx` 簡寫屬性會將數字解譯為間距單位：

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

慣例：請使用間距單位（`p: 2`）而非像素值（`p: '16px'`）——這能讓版面節奏保持一致且易於調整。

## 形狀與陰影 {#shape--shadows}

透過 `borderRadius` 選項（以像素為單位的數字）設定基礎圓角半徑——`createPrismTheme({ borderRadius: 8 })`。它會呈現在所產生 MUI 佈景主題的 `theme.shape.borderRadius` 上。陰影採用由 `createShadows(primaryColor?, opacityMultiplier?)` 產生的標準 25 階 MUI `shadows` 元組（外加供深色表面使用的 `darkShadow`；`PrismTheme` **不會**附加 `customShadows` 物件）：

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

使用 `<Paper elevation={N}>` 或 `sx={{ boxShadow: 2 }}` 從 `theme.shadows` 中選取階層。`@omnitron-dev/prism/theme` 亦匯出了色彩與混入輔助函式，包含 `generateColorScale`、`invertColorScale`、`getContrastRatio`、`getContrastText`、`lighten`、`darken`、`mix`、`hexToRgbChannel`、`cssVarRgba`、`PRESET_INHERENT_MODE`、`PRESET_DISPLAY_NAMES`、`getPresetDisplayName` 以及 `syntaxHighlightStyles`。

## 深色模式 {#dark-mode}

Prism 會編譯兩種 MUI 色彩方案。元件應使用 CSS 變數來指定色彩，並使用 `theme.applyStyles('dark', styles)` 來定義特定方案的規則；不應透過 `theme.palette.mode` 來決定要算繪的樣式。

`PrismProvider` 支援三種明確的所有權模式：

| 所有者 | Provider 設定 | 更新偏好設定 |
| --- | --- | --- |
| 應用程式設定 | 不傳入模式屬性 | `usePrismContext().setMode()` 或設定儲存區 |
| 父元件 | `mode` 與 `onModeChange` | 由父元件更新受控屬性 |
| 網站偏好設定 | `modeStorageKey` 與可選的 `defaultMode` | `usePrismContext().setMode()`；由原生 MUI 負責持久化與同步 |

請勿將 `mode` 與 `modeStorageKey` 混合使用。受控選取永遠不會寫入全域 Prism 設定儲存區。偏好設定值為 `light`、`dark` 或 `system`；`theme.palette.mode` 則是解析後的調色盤模式。`toggleMode()` 會切換至相反的解析後調色盤，而 `setMode('system')` 則會恢復追蹤作業系統設定。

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

`PrismProvider` 接受 `appearance` 屬性，適用於使用者想在按下**儲存**前先預覽色彩、對比度、預設樣式或字型大小變更的表單情境。請將草稿保留在表單中，僅傳入正在預覽的欄位，並在預覽淺色或深色模式時另外傳入 `mode`。按下**取消**會清除草稿並恢復已儲存的外觀設定。重新載入頁面同樣會捨棄草稿。

若要儲存遠端偏好設定，請等待伺服器接受草稿後，再以 `useSettingsStore.getState().updateSettings(values)` 套用已確認的值。若儲存失敗，請保留草稿以便重試。[Provider 實作](https://github.com/omnitron-dev/omni/blob/v0.4.47/packages/prism/src/core/provider-root.tsx)

### 不含 RTL 套件組合的固定 LTR Provider（`@omnitron-dev/prism/core/ltr`） {#fixed-ltr-provider}

不需要執行時期 RTL 翻轉的由左至右（LTR）應用程式，可以改從 `@omnitron-dev/prism/core/ltr`（而非 `@omnitron-dev/prism/core`）匯入 `PrismProvider`、`PrismThemeScript`、`PrismThemeScriptContext`、`createPrismSsrThemeScope`、`PrismContext` 與 `usePrismContext`。LTR 進入點共用相同的 Emotion 快取、調色盤、基準樣式與在地化設定，但不會匯入 `stylis-plugin-rtl`：

- `features.rtl` 會強制設為 `false`，且 `theme.direction` 維持為 `'ltr'`。
- `defaultSettings.direction` 會被忽略，且 `setDirection()` 成為無操作（no-op）函式，使儲存區中先前已持久化的任何 RTL 偏好設定保持原樣而不會被覆寫。
- 請在伺服器與用戶端進入點一致地匯入 `@omnitron-dev/prism/core/ltr`；若在同一個套件組合中的任何位置匯入完整的 `@omnitron-dev/prism/core` 進入點，仍會將 `stylis-plugin-rtl` 重新引入。

### 防止錯誤佈景主題閃爍（SSR） {#flash-of-wrong-theme-prevention-ssr}

請在伺服器版面配置與用戶端樹狀結構中使用相同的 `PrismProvider` 設定（`modeStorageKey` 與 `defaultMode`），並在可見內容之前算繪 `PrismThemeScript`。它會使用 MUI 的 `InitColorSchemeScript` 與該 Provider 的實際選取器；請勿額外加入獨立的網站啟動腳本、儲存區監聽器或 CSS 調色盤。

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

兩種調色盤都會存在於靜態 HTML 中。這個精簡的初始化腳本會在 React 載入之前選取已儲存的偏好設定。明確設定為 `system` 預設值時，也會為未啟用 JavaScript 或無法存取儲存區的閱讀器輸出 CSS 媒體查詢備援規則。明確的淺色／深色偏好設定與強制模式具有更高優先權。該腳本接受 CSP `nonce`；當在 Provider 之外算繪時，請傳入對應的 `attribute`。

在 Lumen 等收集式算繪器（collecting renderer）中，Prism 也會為標準的 class 或 data 屬性選取器提供低優先權的畫布規則。搭配字面值的調色盤背景色時，瀏覽器便能在外部 CSS 抵達之前繪製已儲存的模式。以 CSS 變數表示的背景仍需要其定義存在。請在指令碼（script）與樣式（style）原則中允許相同的 nonce。網站本身的樣式具有更高優先權。

若要驗證首次繪製效果，請在採用淺色模式的系統上選擇「深色」、延遲外部 CSS 載入並重新載入頁面。在第一個用戶端模組執行前檢查文件背景色。接著反轉偏好設定並將其設為「系統」重複驗證。

若要設定應用程式調色盤，請傳入 `themeOverrides={({ mode }) => ({ palette: ... })}`。工廠函式會針對**兩種**具體模式分別評估該回呼函式，絕不會傳入 `system`。請讓共用的字體排版與元件定義獨立於該回呼函式的模式之外。元件樣式應使用 `theme.vars` 與 `theme.applyStyles()`，以確保伺服器與用戶端的初始標記維持一致。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 預設樣式 {#presets}

針對常見美學風格預先調校的調色盤。透過 `preset` 選項依名稱選取：

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

可用的預設樣式（`PRESET_NAMES`）：`default-light`、`default-dark`、`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、`minimal`。每個預設樣式都提供成對的淺色與深色調色盤。其視覺風格不會取代所選取的模式。選取一個預設樣式後，即可在其上疊加 `primaryColor`、`borderRadius` 與 `density`。

## 密度 {#density}

三種密度設定會同步調整間距、字體排版與控制項尺寸：

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

表格、清單、表單與對話方塊皆會自動回應此設定，非常適合資訊密集的管理介面。

## 樣式混入（Mixins） {#mixins}

可重複使用的樣式輔助函式（多數為回傳 `CSSObject` 的函式，可直接展開至 `sx` 中）：

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

內建的混入樣式（`mixins` 物件上的鍵值）：

| Mixin | 效果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | 漸層文字填充 |
| `bgGradient({ direction, colors, ... })` | 線性漸層背景 |
| `bgBlur({ blur, color })` | 背景模糊 |
| `borderGradient({ color, borderWidth, borderRadius })` | 漸層邊框 |
| `maxLine({ lines, lineHeight })` | 搭配省略號的多行文字截斷 |
| `scrollbarStyles(theme, { autoHide: true })` | 原生主題化捲軸；在精細指標裝置上於懸停／聚焦時顯示 |
| `hideScrollX` / `hideScrollY` | 隱藏捲軸的容器（物件） |

（亦具名匯出獨立的捲軸／省略號輔助函式：`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

對於包含圖示的緊湊型控制項，若希望圓形鍵盤聚焦外框包圍內部圖示而非較寬的點擊目標區域，請將來自 `@omnitron-dev/prism/theme`（或套件根目錄）的 `iconFocusRingProps(options?: IconFocusRingOptions)` 展開至可聚焦的按鈕或連結上，並以 `data-prism-focus-icon`（或自訂的 `iconSelector`）標記正方形圖示包裝容器：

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

`iconFocusRingProps` 會回傳 `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`。它透過 `&:has(...)` 將 `:focus-visible`／`.Mui-focusVisible` 圓形外框移轉至符合條件的子孫圖示上，在 `forced-colors: active` 模式下會自動適應 `Highlight`，當指標點擊已處於鍵盤聚焦狀態的控制項時會抑制外框顯示，並在缺少 `:has()` 支援或圖示選取器時優雅退回預設行為。

## 元件佈景主題覆寫 {#components-theme-overrides}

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

非常適合用來強制套用全專案的統一慣例（例如：「所有按鈕皆為 contained 樣式，且不自動轉為全大寫」）。

## CSS 變數匯出 {#css-variables-export}

對於 Prism 提供者周圍的元件與 CSS，請使用 MUI 產生的變數，例如 `var(--prism-palette-primary-main)`。這些變數會自動跟隨作用中的色彩配置與設定的前綴，無需額外的主題產生器。

`generateCssVariables(theme, config)` 會將單一已解析的調色盤投射到獨立的變數字典中，供非 MUI 的取用端使用：

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

其回傳結果是一個物件，而非樣式表字串。在瀏覽器中，此 API 也會將該投射結果安裝至文件中。它不會提供成對的 SSR 配置，也不會取代 `PrismThemeScript`；切勿將它作為提供者之外的第二個模式擁有者來執行。

## 反模式 {#anti-patterns}

- **在元件中寫死十六進位色碼。** 請改用
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`，以確保深色
  模式與主題切換能正常運作。
- **到處使用 `px`。** 請使用間距單位；排版文字請使用相對單位
  `rem`。
- **在元件樹中使用多個 `<ThemeProvider>`。** 這會導致繼承混亂
  並產生重複的 `CssBaseline` 規則。
- **針對一次性色彩使用逐元件的 `styled()`。** 一次性樣式請優先使用
  `sx`；重複使用的模式再使用 `styled()`。
- **互相競爭的模式擁有者。** 請從設定儲存庫、受控父層
  或原生網站持久化機制中擇一使用；切勿額外加入各站點專屬的儲存空間或媒體查詢監聽器。
- **在 `styleOverrides` 中使用 `:not(:first-of-type)` / `:nth-of-type` 同層選取器。**
  MUI v9 已捨棄舊式的 of-type 模式，改採明確的位置類別
  （例如 `ToggleButtonGroup` 上的 `firstButton` / `middleButton` / `lastButton`，
  以及其他分組元件上的類似標籤）。一旦取用端加入包裝元素或
  fragment，of-type 形式就會靜默失效；當沒有可用的位置類別時，
  子元素位置選取器（`:first-child` / `:last-child` / `:nth-child`）
  是通用的替代方案。
- **在元件程式碼中使用 `forwardRef` 包裝器。** React 19
  會自動透過 props 傳遞 `ref` —— 只需在 props 介面上宣告
  `ref?: Ref<HTMLElement>` 並直接使用即可。不需要 `forwardRef`，
  也不需要後續補上 `displayName`。

## 共用 Omnitron 識別系統 — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console 與本文件網站皆透過 `@omnitron-dev/prism/identity`
共用調色盤權杖、MUI 主題覆寫與向量品牌標誌：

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
| `omnitronTheme({ mode })` | `PrismProvider.themeOverrides` 回呼函式，回傳成對的淺色／深色 MUI 覆寫與 `--omni-*` CSS 變數 |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 原始色彩、字體與圓角權杖，以及 CSS 變數對應表（`OmnitronColorMode`: `'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | 支援 `state: 'idle' \| 'loading' \| 'success' \| 'error'` 的無障礙 SVG 標誌（在螢幕外或啟用 `prefers-reduced-motion` 時會暫停動畫）與成對的品牌標誌組合 |
| `OmnitronSplash` | 以 `OmnitronMark` 為核心建置的全版面載入啟動畫面 |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | 用於 favicon 或 SSR 外殼的原始 SVG 路徑幾何與靜態 SVG 標記 |

## 精選 UI 基礎元件 — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` 是 Prism 的輕量級 MUI v9 進入點（共 118
個匯出項目），適合希望取得套用主題的基礎元件、同時避免引入龐大元件套件的
取用端：它匯出 `PrismThemeProvider`、`useTheme`、`useMediaQuery`、
`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`（選擇性啟用的
換行輔助樣式，適用於無空格的長標籤晶片文字，同時維持圖示／頭像／刪除控制項
不壓縮及配合密度的 `minHeight`；請保持父層 `minWidth: 0`）、
`Scrollbar`、核心 MUI 介面／輸入元件（`Box`、`Stack`、
`Paper`、`Button`、`IconButton`、`Typography`、`Dialog`、`Menu`、`Tooltip`、
`Select`、`TextField` 等），
以及本地化日期／時間輸入元件（`PrismDatePicker`、`PrismTimePicker`、
`PrismDateTimePicker`、`datePickerEnUS`、`datePickerRuRU`）。

從 `@omnitron-dev/prism/ui` 匯出的 `Select` 與 `TextField`（搭配 `select`）
封裝了 MUI 的基礎元件，使下拉選單在關閉後立即重新開啟時，
能將漫遊焦點重設回已選取的項目，而無需重新掛載欄位。兩個包裝器皆保留
`native`、自訂 `slots.select`、`MenuProps.slots.list`，以及主題層級的
`MuiTextField.defaultProps.slots.select` /
`MuiMenu.defaultProps.slots.list` 覆寫設定。

## 應用程式圖示家族 {#application-icon-families}

來自 `@omnitron-dev/prism/icons` 的 `PrismIconProvider` 為版面配置、
編輯器、圖表與 MUI 插槽（包含傳送門）提供語意化的圖示集（`@omnitron-dev/prism/icons`
亦匯出 `createPrismIcon`、`DuotoneIcon`、`selectPrismIcons`、
`ThemeModeIcon`、`ThemePickerIcon`［用於外觀選單啟動器的 `themePicker`
插槽，與模式選項有所區別］、`CameraIcon`［`camera` 插槽］，以及超過 45 個
具名語意圖示，例如 `AddIcon`、`SearchIcon` 與 `PanelCollapseIcon`）。
其 `icons` 屬性接受部分的 `PrismIconSet`，並在每個已渲染的插槽上延遲解析覆寫項目
（驗證 React 元件、`forwardRef`、`memo` 與 `lazy` 包裝器，且在 SSR 期間
不會呼叫載入器）；缺少的插槽會保留父層或內建圖示。請使用
`selectPrismIcons(profile, names)` 挑選經過驗證的圖示插槽子集，以進行選擇性的
逐頁打包（遇到未知插槽或無效元件時會擲出 `TypeError`），使用
`Record<PrismIconName, PrismIconComponent>` 確保編譯時期涵蓋每個插槽，
並使用 `prismIconNames` 列舉所有插槽名稱。傳入的元件須接受 `SvgIconProps`、
轉發 SVG ref，並保留 MUI 的無障礙語意。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

應用程式應自行提供並取得其圖示素材的授權。該提供者不會抓取圖示或取代
已渲染的 DOM。元件層級的 MUI 插槽與明確的圖示屬性具有較高優先權；
巢狀提供者會繼承外層的圖示集。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 透過這些權杖設定主題的元件
- [版面配置](./layouts.md) — `<DashboardLayout>` 會讀取密度設定
- [Hook 目錄](./hooks-catalog.md) — `useSettingsStore`、主題感知 Hook
- [MUI v9 主題設定文件](https://mui.com/material-ui/customization/theming/) — 底層基礎
