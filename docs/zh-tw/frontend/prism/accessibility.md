---
id: "zh-tw/frontend/prism/accessibility"
slug: "/zh-tw/docs/frontend/prism/accessibility"
title: "無障礙設計"
description: "使用 Prism 進行視覺模擬、鍵盤互動與無障礙介面組合。"
locale: "zh-tw"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
---

# 無障礙設計 {#accessibility}

Prism 的無障礙子路徑匯出了**視覺模擬**工具：`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 與 `VISION_MODE_OPTIONS`。通用的 ARIA、跳轉連結（skip-link）、焦點與鍵盤輔助函式則位於 `@omnitron-dev/prism/core`（`SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 與 `useOverlayFocusReturn`）。元件的無障礙性亦取決於應用程式所提供的標籤、語意與焦點行為。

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

可用的模式包含 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 與 `achromatopsia`。該 hook 亦提供 `toggle`、`reset` 與 `isFiltered`。Provider 會安裝 SVG 濾鏡並全域套用所選模式。請在開發或預覽介面中使用，並搭配明確可見的重設控制項。

| Provider 選項 | 說明 |
| --- | --- |
| `defaultMode` | 無較高優先順序的持久化偏好設定時的初始模式 |
| `storageKey` | 持久化鍵值；預設為 `prism-vision-mode` |
| `disablePersistence` | 啟動時不讀取也不寫入已儲存的偏好設定 |
| `attributeName` | 用於套用濾鏡的屬性；預設為 `data-vision` |

視覺模擬有助於找出依賴色彩進行區分的設計問題。它無法測量對比度、證明合規性，也不能取代鍵盤操作與輔助科技測試。

## 組合無障礙畫面 {#compose-accessible-screens}

| 介面項目 | 應用程式職責 |
| --- | --- |
| 僅圖示操作 | 提供明確的無障礙名稱（例如 `aria-label`）；使用 [`iconFocusRingProps`](./theme.md#mixins) 來套用緊湊的圓形圖示焦點外框 |
| 輸入欄位 | 關聯標籤與說明文字；將驗證錯誤訊息連結至對應欄位 |
| 對話框與抽屜 | 驗證初始焦點、`Escape` 鍵行為與焦點還原；暫時性 `Drawer` 會自動依據可見的 `title` 連結 `aria-labelledby`、支援在地化的 `closeLabel`、強制提供 `44 × 44` px 的關閉按鈕，並透過 `useOverlayFocusReturn` 接受依序排列的 `fallbackFocusRef` 陣列（同時檢查 `visualViewport`、裁切捲動容器與黏性元素重疊） |
| 表格與比較項目 | 保留標題；公開排序狀態、使用 `selectionLabels` 在地化 `AdminDataTable` 核取方塊、當資料列詳情抽屜在重新整理或空狀態下需要持久的備援焦點時傳入 `viewportRef`、提供穩定的列鍵值（`rowKey` 或 `row.id`）讓 `AdminDataTable` 在背景 `refreshing` 更新（包含已展開的具鍵值詳情列內部）與分頁切換（包含變為空頁的情況）期間保留鍵盤焦點、仰賴被裁切 `:focus-visible` 控制項的自動水平顯示機制以及 200% 文字縮放下的批次操作自動換行，並使用 [`ComparisonScale`](./components.md#table) 進行共享範圍的數值比較 |
| 互動目標與停用控制項 | 麵包屑連結強制維持 `24 × 24` px 點擊目標；可捲動 `Tabs` 使用內縮焦點外框（`outlineOffset: -4`），且若焦點移往他處會取消延遲關閉的焦點還原；當 `busy` 或 `disabled` 停用目前聚焦的操作按鈕時，`ConfirmDialog` 會將焦點移至 `[role="dialog"]` 以確保 `Escape` 維持在對話框內作用；`FilterToolbar` 會在布林篩選晶片上公開 `aria-pressed`，並在數值範圍上使用 `<fieldset>`/`<legend>` 界定邊界；`DurationPicker` 會透過 `onValidityChange` 與 `role="alert"` 回報無效的草稿內容；不可用的 `Editor` 工具列操作會真正設為停用並在 Tab 順序中略過；為裝飾性的 [`MapMarker`](./maps.md#mapmarker) 標籤設定 `interactive={false}` 以套用 `inert` |
| 非同步結果 | 提供載入中、無資料與失敗狀態；播報具意義的狀態變更 |
| 狀態色彩 | 除了色彩之外，一併提供文字或圖示形狀作為區分 |
| 動態效果 | 遵循減少動態效果偏好設定（在 `prefers-reduced-motion: reduce` 下，`FormAlert` 的 `autoScroll` 會切換為 `'instant'`，且暫時性 `Drawer` 會使用 `transitionDuration={0}`） |

請從底層控制項的原生語意開始著手。避免使用可點擊的 `div` 取代按鈕。自訂轉譯器（renderer）與插槽（slot）可能會移除預設元件所提供的語意，因此請務必測試最終組合完成的介面。

## 選單與彈出視窗 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 環境下，當 `open` 變為 `false` 時，選單、Select 下拉選單與彈出視窗會立即釋放指標輸入。它們的退場動畫仍可在 DOM 中繼續完成，但對鄰近控制項的緊接著點擊會立即生效。開啟中的覆蓋層仍會保留 MUI 的點擊外部關閉行為、鍵盤導覽與焦點還原。關閉對話框內的選單後，上層對話框仍會保持為強制回應模式（modal）。

請保持觸發元件處於掛載狀態並為其提供無障礙名稱。使用原生的 Escape 鍵與焦點還原行為；為了遷就動畫而停用這些行為可能會讓鍵盤使用者受困。Prism 的 `Select`、`TextField`（搭配 `select`）、`Field.Select`、`DurationPicker` 單位選擇器以及表格分頁選單，也會在快速按下 Escape 並重新開啟時，於不重新掛載欄位的情況下將選單漫遊焦點重設至已選項目。在 `AdminDataTable` 中，若讀取操作中斷了任何已開啟的 Portal 化每頁列數選單，該選單會立即關閉。當特定互動需要立即從視覺上移除元件時，從 `@omnitron-dev/prism/ui` 匯出的 MUI `Menu` 可透過其一般公開 API 接受 `transitionDuration={{ exit: 0 }}`。

請測試選取後的第一次點擊、立即重新開啟、按下 Escape 後接著按 Tab，以及對話框內的選單行為。若測試在點擊被阻擋時不斷重試直到動畫結束，可能會掩蓋第一次點擊失效的問題。

## 驗證流程 {#verification-loop}

請僅使用 Tab、Shift+Tab、Enter、Space 與 Escape 操作具代表性的畫面來進行導覽。在兩種佈景主題中確認焦點是否清晰可見，接著測試頁面縮放與窄視窗情境。針對測試應用程式執行儲存庫中的 `pnpm -F @omnitron-dev/prism test:a11y` 測試套件，並為您自己的畫面新增檢查項目。如需元件層級的範例，請參閱 [React 測試](../../testing/react.md)。
