---
id: "zh-tw/frontend/prism/accessibility"
slug: "/zh-tw/docs/frontend/prism/accessibility"
title: "無障礙設計"
description: "使用 Prism 進行視覺模擬、鍵盤互動與無障礙介面組合。"
locale: "zh-tw"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# 無障礙設計 {#accessibility}

Prism 的 accessibility 子路徑匯出了**視覺模擬**工具：
`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 與
`VISION_MODE_OPTIONS`。通用的 ARIA、跳轉連結、焦點與鍵盤輔助函式則位於
`@omnitron-dev/prism/core`（`SkipLink`、`srOnly`、`focusVisibleStyles`、
`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、
`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 與
`useOverlayFocusReturn`）。元件的無障礙性亦取決於應用程式所提供的標籤、語意與焦點行為。

## 模擬色彩感知 {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

支援的模式包含 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 與
`achromatopsia`。該 hook 亦會暴露 `toggle`、`reset` 與 `isFiltered`。
Provider 會安裝 SVG 濾鏡並在全域套用所選模式。請在開發或預覽介面中使用，並搭配一個可見的重設控制項。

| Provider 選項 | 說明 |
| --- | --- |
| `defaultMode` | 當沒有已儲存的偏好設定優先套用時的初始模式 |
| `storageKey` | 持久化鍵值；預設為 `prism-vision-mode` |
| `disablePersistence` | 啟動時不讀取也不寫入已儲存的偏好設定 |
| `attributeName` | 用於套用濾鏡的屬性；預設為 `data-vision` |

視覺模擬有助於找出依賴色彩進行區分的元素。它無法測量對比度、證明符合規範，也無法取代鍵盤與輔助技術的測試。

## 組合無障礙畫面 {#compose-accessible-screens}

| 介面項目 | 應用程式職責 |
| --- | --- |
| 僅圖示的操作 | 提供明確的無障礙名稱，例如 `aria-label`；使用 [`iconFocusRingProps`](./theme.md#mixins) 來呈現緊湊的圓形圖示焦點外框 |
| 輸入控制項 | 關聯標籤與說明文字；將驗證錯誤訊息連結至欄位 |
| 對話框與抽屜 | 驗證初始焦點、Escape 鍵行為與焦點還原；暫時性 `Drawer` 會自動從可見的 `title` 連接 `aria-labelledby`、支援本地化的 `closeLabel`、強制使用 `44 × 44` px 的關閉按鈕，並透過 `useOverlayFocusReturn` 接收有序的 `fallbackFocusRef` 陣列（檢查 `visualViewport`、裁切捲動容器與黏滯元素重疊） |
| 表格與比較 | 保留標題；暴露排序狀態、使用 `selectionLabels` 本地化 `AdminDataTable` 核取方塊、當列詳情抽屜在重新整理或空狀態下需要持續性的焦點後備目標時傳入 `viewportRef`、提供穩定的列鍵值（`rowKey` 或 `row.id`），使 `AdminDataTable` 在背景 `refreshing` 更新、列展開或排序（扁平同層級 `detail:` 列）、標頭控制項停用、批次操作消失以及分頁切換（包含頁面變為空白的情況）期間保留鍵盤焦點與未儲存的儲存格編輯內容、依賴已裁切 `:focus-visible` 控制項的自動水平顯示以及 200% 文字大小下批次操作換行時的 `scrollMarginBlock`，並使用 [`ComparisonScale`](./components.md#table) 進行共用範圍的數值比較 |
| 互動目標與停用控制項 | 麵包屑連結強制要求 `24 × 24` px 點擊目標；可捲動的 `Tabs` 使用內縮焦點外框（`outlineOffset: -4`），且若焦點移往他處則取消延遲的關閉焦點還原；當 `busy` 或 `disabled` 停用了目前聚焦的操作按鈕時，`ConfirmDialog` 會將焦點移至 `[role="dialog"]`，使 `Escape` 仍維持在對話框內運作；`FilterToolbar` 會在布林標籤上暴露 `aria-pressed`，並在數值範圍上使用 `<fieldset>`/`<legend>` 邊界；`DurationPicker` 在高縮放比例下會將過長的翻譯單位標籤換行，並透過 `onValidityChange` 與 `role="alert"` 回報無效的草稿輸入；`CountrySelect` 會單次播報每個國家並將裝飾性國旗排除於無障礙樹之外，而獨立的 `FlagIcon` 在圖片載入失敗後備顯示時仍保留 `role="img"` + `aria-label`；無法使用的 `Editor` 工具列操作會真正停用並在 Tab 順序中略過；在裝飾性的 [`MapMarker`](./maps.md#mapmarker) 標籤上設定 `interactive={false}` 以套用 `inert` |
| 非同步結果 | 提供載入中、空狀態與失敗狀態；播報具意義的狀態變更 |
| 狀態色彩 | 除了色彩之外，一併提供文字或圖示形狀 |
| 動態效果 | 遵循減少動態效果的偏好設定（在 `prefers-reduced-motion: reduce` 下，`FormAlert` 的 `autoScroll` 會切換為 `'instant'`，暫時性 `Drawer` 會使用 `transitionDuration={0}`） |

從底層控制項的語意開始著手。避免用可點擊的 `div` 取代按鈕。自訂轉譯器與插槽（slot）可能會移除預設元件所提供的語意，因此務必測試最終組合的結果。

## 選單與彈出視窗 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 的設定下，選單、Select 下拉式選單與彈出視窗會在 `open` 變為 `false` 時釋放指標輸入。它們的退場動畫可能仍在 DOM 中執行完畢，但對相鄰控制項的下一次點擊會立即生效。開啟中的覆蓋層仍會保留 MUI 的點擊外部關閉行為、鍵盤導覽與焦點還原。關閉對話框內的選單後，父層對話框仍會保持為強制回應模式（modal）。

保持觸發元素處於掛載狀態，並為其提供無障礙名稱。使用原生的 Escape 鍵與焦點還原行為；若為了配合動畫而停用這些行為，可能會讓鍵盤使用者陷入無處可去的困境。Prism 的 `Select`、`TextField`（搭配 `select`）、`Field.Select`、`DurationPicker` 單位選擇器以及表格分頁選單，在快速按下 Escape 並重新開啟時，也會在無需重新掛載欄位的情況下將選單的移動焦點（roving focus）重設回已選取的選項。在 `AdminDataTable` 中，若讀取操作中斷了已開啟且透過 portal 轉譯的每頁列數選單，該選單會立即關閉。當特定互動需要立即在視覺上移除選單時，從 `@omnitron-dev/prism/ui` 匯出的 MUI `Menu` 支援透過一般公開 API 傳入 `transitionDuration={{ exit: 0 }}`。

測試選取後的第一次點擊、立即重新開啟、按下 Escape 後接著按 Tab，以及對話框內的選單。若測試在點擊受阻時不斷重試直到動畫結束，可能會掩蓋第一次點擊遺失的問題。

## 驗證流程 {#verification-loop}

僅使用 Tab、Shift+Tab、Enter、Space 與 Escape 操作並瀏覽一個具代表性的畫面。檢查兩種佈景主題下的可見焦點，接著測試縮放比例與窄視窗（viewport）。執行儲存庫中針對測試應用程式的 `pnpm -F @omnitron-dev/prism test:a11y` 測試套件，並為您自己的畫面新增檢查項目。請參閱 [React 測試](../../testing/react.md) 以取得元件層級的範例。
