---
sidebar_position: 7
id: "zh-tw/frontend/prism/theme"
slug: "/zh-tw/docs/frontend/prism/theme"
title: "主題"
description: "調色盤、字體排版、陰影、深色模式與預設樣式。"
locale: "zh-tw"
canonicalId: "frontend/prism/theme"
canonicalSha256: "108ee2d5bb579cc7"
---

# 主題 {#theme}

Prism 的主題是 MUI v9 主題加上各項擴充功能（自訂陰影、密度權杖、品牌預設樣式、執行時期主色覆寫）。其工廠函式為 `createPrismTheme` — 它會從一組精簡的高階選項建立完整的 MUI 主題。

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

> 大多數應用程式從不需要直接呼叫 `createPrismTheme` — `<PrismProvider>`
> 會替您從設定存放區建構主題。當您需要在 React 之外（例如 SSR、Storybook、測試）
> 取得主題時，才需要使用該工廠函式。為避免將所有 `@mui/material/locale`
> 語系目錄都打包進去，請透過 `<PrismProvider muiLocale={enUS}>` 傳入特定的 MUI
> `Localization` 物件（`@omnitron-dev/prism/core` 與 `/core/ltr` 皆支援，預設為 `enUS`），
> 或從 `@omnitron-dev/prism/theme` 呼叫 `createPrismThemeWithLocale(locale, options)`
> （以字串為基礎的 `createPrismTheme({ locale })` 會保留完整的語系登錄表）。

## 調色盤 {#palette}

`createPrismTheme` 不接受原始的 MUI `palette` 物件。取而代之的是，您選擇一個
`preset` 以及（選擇性地）指定 `primaryColor`，Prism 就會為您建立完整的調色盤
— 包含淺色／深色色彩配置與通道變體。產生的 `theme.palette` 是標準的 MUI 調色盤：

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

若要設定品牌色彩，請傳入 `primaryColor: '#7c4dff'` — Prism 會推導出淺色／深色色階
與對比文字顏色。若需要更深度的自訂，請透過 `overrides` 選項傳入原始 MUI 選項
（`createPrismTheme({ overrides: { palette: { … } } })`）。

### 語意色彩權杖 {#semantic-colour-tokens}

請避免在應用程式程式碼中寫死十六進位色碼 — 請使用主題權杖：

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

這能讓深色模式自動正常運作，並且讓您無須修改元件程式碼即可更換外觀主題。

### 可讀的狀態表面 {#readable-status-surfaces}

標準與柔和（soft）提示框、柔和條狀標籤（chip）以及柔和標籤共用一套對比度原則。
Prism 會將語意色彩色調與疊加在 `background.paper` 上的半透明填色進行比較，
在可用的情況下選擇對比度至少為 4.5:1 的色調。它會保留色彩權杖並同時產生兩種色彩配置規則，
因此自訂 CSS 變數前綴與即時淺色／深色切換皆能持續正常運作。這同樣涵蓋在
`PrismProvider` 或 `createPrismTheme` 下直接使用的 MUI `Alert` 與 `Chip`。

自訂調色盤可以使用一般的 MUI 色調角色，或 Prism 的反轉深色色階。當所提供的色調皆不可讀，
或者某個顏色只能由瀏覽器解析時，Prism 會使用 `text.primary`。反轉標籤則會使用主題的
白色表面與灰色文字作為備援。由瀏覽器解析的顏色、自訂父層背景以及應用程式的 `sx` 覆寫，
仍須在最終 UI 中進行對比度檢查；此計算假設半透明填色下方為不透明的 `background.paper`。

提示框的 `color` 會覆寫其外觀；`severity` 仍決定其語意與圖示。例如，
`<Alert severity="warning" color="error">` 會使用錯誤調色盤並搭配警告圖示。
請同時搭配文字與色彩來說明狀態。

## 字體排版 {#typography}

Prism 定義了三種字體家族（位於 `@omnitron-dev/prism/theme` 中的
`typography.fontFamily`）。`createPrismTheme` 會維持 MUI 預設的
`typography.fontSize`（`14`）不變；執行時期的根元素 `rem` 縮放（`12–20` px，
預設 `16`）由 `useSettingsStore` 管理，並由 `PrismProvider` 套用至 `<html>`：

- **`primary`**（內文與 UI）：`'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`**（標題 `h1`–`h6`）：`'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`**（程式碼與表格式資料）：`'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

`spacing: 8` 表示 `theme.spacing(N) === 8 × N` 像素。`sx` 簡寫屬性會將數字解譯為間距單位：

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

慣例：請使用間距單位（`p: 2`），而非像素值（`p: '16px'`）— 這能維持視覺節奏一致且易於調整。

## 形狀與陰影 {#shape--shadows}

透過 `borderRadius` 選項（以像素為單位的數字）設定基礎圓角 —
`createPrismTheme({ borderRadius: 8 })`。它會呈現在產生的 MUI 主題之
`theme.shape.borderRadius` 上。陰影使用由 `createShadows(primaryColor?, opacityMultiplier?)`
所產生的標準 25 階 MUI `shadows` 元組（外加用於深色表面的 `darkShadow`；`PrismTheme` **不會**
附加 `customShadows` 物件）：

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

使用 `<Paper elevation={N}>` 或 `sx={{ boxShadow: 2 }}` 從 `theme.shadows` 中挑選對應的陰影階層。
`@omnitron-dev/prism/theme` 亦匯出了色彩與混入輔助函式，包含 `generateColorScale`、`invertColorScale`、
`getContrastRatio`、`getContrastText`、`lighten`、`darken`、`mix`、`hexToRgbChannel`、
`cssVarRgba`、`PRESET_INHERENT_MODE`、`PRESET_DISPLAY_NAMES`、`getPresetDisplayName` 以及
`syntaxHighlightStyles`。

## 深色模式 {#dark-mode}

Prism 會同時編譯兩種 MUI 色彩配置。元件應使用 CSS 變數來指定色彩，並使用
`theme.applyStyles('dark', styles)` 來撰寫特定配置下的規則；不應透過
`theme.palette.mode` 來選擇要算繪的樣式。

`PrismProvider` 支援三種明確的擁有權模型：

| 擁有者 | Provider 設定 | 更新偏好設定 |
| --- | --- | --- |
| 應用程式設定 | 無 mode 屬性 | `usePrismContext().setMode()` 或設定存放區 |
| 父層元件 | `mode` 與 `onModeChange` | 父層更新受控屬性 |
| 網站偏好設定 | `modeStorageKey` 與選填的 `defaultMode` | `usePrismContext().setMode()`；由原生 MUI 持久化並同步 |

請勿將 `mode` 與 `modeStorageKey` 混用。受控模式下的選擇絕不會寫入全域 Prism 設定存放區。
偏好設定值為 `light`、`dark` 或 `system`；`theme.palette.mode` 則是解析後的調色盤。
`toggleMode()` 會選擇相反的解析調色盤，而 `setMode('system')` 則會恢復追蹤作業系統設定。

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

### 在儲存前預覽變更 {#preview-before-saving}

`PrismProvider` 接受 `appearance` 屬性，適用於讓使用者在按下 **Save** 之前先預覽色彩、
對比度、預設樣式或字體大小變更的表單。請將草稿保留在表單中，僅傳入正在預覽的欄位，
並在預覽淺色或深色模式時另外傳入 `mode`。**Cancel** 會清除草稿並恢復為已儲存的外觀。
重新載入頁面同樣會捨棄草稿。

若要儲存遠端偏好設定，請等待伺服器接受草稿後，再以
`useSettingsStore.getState().updateSettings(values)` 套用已確認的值。
若儲存失敗，請保留草稿以便重試。[Provider 實作](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/prism/src/core/provider-root.tsx)

### 不含 RTL 套件組合的固定 LTR 提供者（`@omnitron-dev/prism/core/ltr`） {#fixed-ltr-provider}

不需要執行時期 RTL 翻轉的從左至右（LTR）應用程式，可以改從 `@omnitron-dev/prism/core/ltr`
而非 `@omnitron-dev/prism/core` 匯入 `PrismProvider`、`PrismThemeScript`、`PrismThemeScriptContext`、
`createPrismSsrThemeScope`、`PrismContext` 與 `usePrismContext`。LTR 進入點共用相同的
Emotion 快取、調色盤、基礎樣式與在地化設定，但不會匯入 `stylis-plugin-rtl`：

- `features.rtl` 會強制設為 `false`，且 `theme.direction` 會維持為 `'ltr'`。
- `defaultSettings.direction` 會被忽略，且 `setDirection()` 會成為無操作函式（no-op），
  讓先前持久化於儲存空間中的任何 RTL 偏好設定保持原狀而不被覆寫。
- 請在伺服器與用戶端進入點一致地匯入 `@omnitron-dev/prism/core/ltr`；在同一個套件組合中的任何位置
  匯入完整的 `@omnitron-dev/prism/core` 進入點，都會將 `stylis-plugin-rtl` 重新帶入。

### 防止錯誤主題閃爍（SSR） {#flash-of-wrong-theme-prevention-ssr}

請在伺服器版面配置與用戶端元件樹中使用相同的 `PrismProvider` 設定（`modeStorageKey` 與 `defaultMode`），
並在可見內容之前算繪 `PrismThemeScript`。它會使用 MUI 的 `InitColorSchemeScript` 與提供者的實際選擇器；
請勿額外加入獨立的網站啟動腳本、儲存監聽器或 CSS 調色盤。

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

靜態 HTML 中會同時包含兩種調色盤。這個輕量的初始腳本會在 React 載入前先選取已儲存的偏好設定。
明確的 `system` 預設值亦會產生 CSS 媒體查詢備援，以支援沒有 JavaScript 或儲存存取權限的閱讀器。
明確的淺色／深色偏好設定與強制模式具有更高優先權。此腳本接受 CSP `nonce`；當在提供者之外算繪時，
請傳入相符的 `attribute`。

在如 Lumen 等支援樣式收集的算繪器中，Prism 亦會針對標準的 class 或 data 屬性選擇器提供低優先權的畫布規則。
搭配實字調色盤背景色時，瀏覽器便能在外部 CSS 抵達前先繪製已儲存的模式。若背景是以 CSS 變數表示，
則仍需等待其定義載入。請在腳本與樣式安全性原則中同時允許相同的 nonce。網站自身的樣式會優先套用。

若要驗證首次繪製效果，請在使用淺色模式的系統上選擇 Dark（深色），延遲外部 CSS 載入並重新整理頁面。
在第一個用戶端模組執行前檢查文件背景色。接著將偏好設定反轉，以及在選擇 System 時重複驗證。

若要設定應用程式調色盤，請傳入 `themeOverrides={({ mode }) => ({ palette: ... })}`。
工廠函式會針對**兩種**具體模式評估該回呼，絕不會傳入 `system`。請讓共用的字體排版與元件定義獨立於該回呼的模式之外。
元件樣式應使用 `theme.vars` 與 `theme.applyStyles()`，以確保伺服器和用戶端初始標記維持一致。

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 預設樣式 {#presets}

針對常見視覺風格預先調校好的調色盤。透過 `preset` 選項以名稱選取：

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

可用的預設樣式（`PRESET_NAMES`）：`default-light`、`default-dark`、
`luxury`、`arctic`、`nature`、`ember`、`dracula`、`midnight`、`retro`、
`minimal`。每個預設樣式都提供成對的淺色與深色調色盤。其視覺識別不會取代所選取的模式。
選擇一個預設樣式後，即可在其上疊加 `primaryColor`、`borderRadius` 與 `density`。

## 密度 {#density}

三種密度會同步調整間距、字體排版與控制項尺寸：

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

表格、清單、表單與對話框會自動回應調整。非常適合資訊密集的管理介面。

## 樣式混入（Mixins） {#mixins}

可重複使用的樣式輔助工具（大多數是回傳 `CSSObject` 的函式，可直接展開傳入 `sx`）：

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

內建混入樣式（`mixins` 物件上的索引鍵）：

| Mixin | 效果 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | 漸層文字填色 |
| `bgGradient({ direction, colors, ... })` | 線性漸層背景 |
| `bgBlur({ blur, color })` | 背景模糊 |
| `borderGradient({ color, borderWidth, borderRadius })` | 漸層邊框 |
| `maxLine({ lines, lineHeight })` | 多行截斷並顯示省略號 |
| `scrollbarStyles(theme, { autoHide: true })` | 原生主題化捲軸；在精細指標裝置上於懸停或聚焦時顯示 |
| `hideScrollX` / `hideScrollY` | 隱藏捲軸容器（物件形式） |

（獨立的捲軸／省略號輔助函式亦以具名匯出提供：
`customScrollbarMixin`、`hideScrollbarMixin`、`textEllipsisMixin`、
`multiLineEllipsisMixin`、`glassMixin`、`focusRingMixin`。）

對於包含圖示的緊湊型控制項，若希望圓形的鍵盤聚焦外框包圍內部圖示而非整個較寬的點擊目標，
請從 `@omnitron-dev/prism/theme`（或套件根目錄）將
`iconFocusRingProps(options?: IconFocusRingOptions)` 展開傳入可聚焦的按鈕或連結，
並使用 `data-prism-focus-icon`（或自訂的 `iconSelector`）標記方形圖示包裝元素：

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

`iconFocusRingProps` 會回傳 `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`。
它會透過 `&:has(...)` 將 `:focus-visible` / `.Mui-focusVisible` 圓形外框移至符合條件的子代圖示上，
在 `forced-colors: active` 模式下自動調適為 `Highlight`，在指標點擊已處於鍵盤聚焦狀態的控制項時抑制焦點框，
並在缺乏 `:has()` 支援或找不到圖示選擇器時優雅降級。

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

適合用於強制執行跨專案的一致性規範（例如：「所有按鈕皆為實心樣式且不自動轉為大寫」）。

## 匯出 CSS 變數 {#css-variables-export}

對於 Prism provider 周邊的元件與 CSS，請使用 MUI 所輸出的變數，例如 `var(--prism-palette-primary-main)`。這些變數會自動跟隨目前的色彩配置與所設定的前綴，無需額外的主題產生器。

`generateCssVariables(theme, config)` 會將單一已解析的調色盤投影到獨立的變數字典中，供非 MUI 的使用者使用：

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

回傳結果是一個物件，而非樣式表字串。在瀏覽器環境中，此 API 也會將該投影安裝至文件（document）中。它不會提供成對的 SSR 色彩配置，也無法取代 `PrismThemeScript`；請勿在 provider 旁將其作為第二個模式擁有者（mode owner）執行。

## 反模式 {#anti-patterns}

- **在元件中寫死十六進位色碼。** 請使用 `theme.palette.X` / `sx={{ color: 'primary.main' }}`，才能讓深色模式與主題切換正常運作。
- **到處使用 `px`。** 請改用間距單位；排版字體請使用相對單位 `rem`。
- **在元件樹中放置多個 `<ThemeProvider>`。** 這會導致繼承關係混亂，並產生重複的 `CssBaseline` 規則。
- **為單次使用的色彩逐一撰寫元件的 `styled()`。** 單次樣式請優先使用 `sx`；重複出現的模式再使用 `styled()`。
- **互相競爭的模式擁有者。** 請統一選用設定存放區（settings store）、受控父元件或原生的網站持久化機制；不要額外新增各網站各自的儲存空間或媒體查詢監聽器。
- **在 `styleOverrides` 中使用 `:not(:first-of-type)` / `:nth-of-type` 同層選取器。** MUI v9 已捨棄舊有的 of-type 模式，改採明確的位置類別（例如 `ToggleButtonGroup` 上的 `firstButton` / `middleButton` / `lastButton`，以及其他分組元件上的類似標記）。一旦使用者加上外層包裝元素或 Fragment，of-type 選取器就會靜默失效；若沒有提供位置類別，子元素位置選取器（`:first-child` / `:last-child` / `:nth-child`）則是通用的替代方案。
- **在元件程式碼中使用 `forwardRef` 包裝器。** React 19 會自動透過 props 傳遞 `ref`——只需在 props 介面宣告 `ref?: Ref<HTMLElement>` 並直接使用即可。不需要 `forwardRef`，也不需要額外設定 `displayName`。

## 共用的 Omnitron 識別系統 — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console 與本文件網站皆透過 `@omnitron-dev/prism/identity` 共用其調色盤權杖（tokens）、MUI 主題覆寫以及向量品牌標誌：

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
| `omnitronTokens` / `omnitronCssVariables(mode)` | 原始色彩、字型與圓角權杖，以及 CSS 變數對應表（`OmnitronColorMode`: `'light' \| 'dark'`） |
| `OmnitronMark` / `OmnitronBrand` | 支援無障礙設計的 SVG 標誌，支援 `state: 'idle' \| 'loading' \| 'success' \| 'error'`（在畫面外或啟用 `prefers-reduced-motion` 時暫停動畫），以及成對的品牌標準字組合 |
| `OmnitronSplash` | 以 `OmnitronMark` 為核心建構的全版面載入啟動畫面 |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | 用於 favicon 或 SSR 外殼的原始 SVG 路徑幾何資料與靜態 SVG 標記 |

## 精選 UI 基礎元件 — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` 是 Prism 的輕量級 MUI v9 進入點（共 118 個匯出項目），專為希望使用套用主題之基礎元件、卻不想引入龐大元件套件組合的使用者設計：它匯出 `PrismThemeProvider`、`useTheme`、`useMediaQuery`、`PrismIconProvider`、`selectPrismIcons`、`multilineChipSx`（可選用的換行輔助樣式，適用於沒有空白分隔的長標籤，同時維持圖示／頭像／刪除控制項不壓縮與具備密度感知的 `minHeight`；請保持父層為 `minWidth: 0`）、`Scrollbar`、核心 MUI 容器／輸入元件（`Box`、`Stack`、`Paper`、`Button`、`IconButton`、`Typography`、`Dialog`、`Menu`、`Tooltip`、`Select`、`TextField` 等），以及在地化的日期／時間輸入元件（`PrismDatePicker`、`PrismTimePicker`、`PrismDateTimePicker`、`datePickerEnUS`、`datePickerRuRU`）。

從 `@omnitron-dev/prism/ui` 匯出的 `Select` 與 `TextField`（搭配 `select` 屬性）封裝了 MUI 的基礎元件，使下拉選單在關閉後立即重新開啟時，無需重新掛載欄位即可將移動焦點（roving focus）重設回已選取的選項。這兩個封裝元件皆保留對 `native`、自訂 `slots.select`、`MenuProps.slots.list`，以及主題層級 `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list` 覆寫的支援。

針對 `Button`、`Chip` 與 `TextField` 的主題覆寫皆透過 `pxToRem` / `rem` 單位進行縮放——包含按鈕字型大小、圖示大小、`circle`/`square` 形狀、Chip 高度（根元素設定 `minHeight: 'calc(1lh + 2px)'`，採用可縮放的 MUI 標籤且不使用固定 px 的 `.MuiChip-labelSmall`/`Medium` 縮小覆寫）、輸入框行高、內距、標籤外距，以及縮小時外框標籤缺口的變形位置——確保在緊湊與標準密度下，即使將瀏覽器文字大小放大至 200%，標籤與數值仍保持清晰易讀且不被裁切。

## 應用程式圖示家族 {#application-icon-families}

來自 `@omnitron-dev/prism/icons` 的 `PrismIconProvider` 為版面配置、編輯器、圖表與 MUI 插槽（包含 portals）提供語意化圖示集（`@omnitron-dev/prism/icons` 同時也匯出 `createPrismIcon`、`DuotoneIcon`、`selectPrismIcons`、`ThemeModeIcon`、`ThemePickerIcon`［用於外觀選單啟動器的 `themePicker` 插槽，與模式選項有所區分］、`CameraIcon`［`camera` 插槽］，以及超過 45 個具名語意化圖示，例如 `AddIcon`、`SearchIcon` 與 `PanelCollapseIcon`）。其 `icons` 屬性接受部分 `PrismIconSet`，並針對每個實際渲染的插槽延遲解析覆寫項目（在驗證 React 元件、`forwardRef`、`memo` 與 `lazy` 包裝器時，不會在 SSR 期間觸發載入器）；未指定的插槽則保留父層或內建預設圖示。您可使用 `selectPrismIcons(profile, names)` 挑選經過驗證的圖示插槽子集，以進行各頁面選擇性打包（若傳入未知插槽或無效元件將擲出 `TypeError`）、使用 `Record<PrismIconName, PrismIconComponent>` 在編譯時期確保涵蓋每個插槽，並透過 `prismIconNames` 列舉所有插槽名稱。提供的元件須接受 `SvgIconProps`、轉發 SVG ref 並保留 MUI 的無障礙語意。

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

圖示圖檔由應用程式自行提供並負責授權；此 provider 不會自動擷取圖示或替換已渲染的 DOM。元件層級的 MUI 插槽與明確傳入的圖示屬性具有較高優先權；巢狀的 provider 會繼承外層的圖示集。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 透過這些權杖套用主題的元件
- [版面配置](./layouts.md) — `<DashboardLayout>` 會讀取密度設定
- [Hooks 目錄](./hooks-catalog.md) — `useSettingsStore` 與主題感知 hooks
- [MUI v9 主題文件](https://mui.com/material-ui/customization/theming/) — 底層技術基礎
