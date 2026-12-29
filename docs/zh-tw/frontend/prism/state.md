---
id: "zh-tw/frontend/prism/state"
slug: "/zh-tw/docs/frontend/prism/state"
title: "狀態與持久化"
description: "本機 UI store、持久化偏好設定、遷移機制，以及與伺服器狀態之間的邊界。"
locale: "zh-tw"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# 狀態與持久化 {#state-and-persistence}

請從 `@omnitron-dev/prism/state` 匯入 store 工廠函式。它們將 Zustand 封裝並結合 Immer 更新、選用的持久化機制與 DevTools 整合。請將這些 store 用於本機介面狀態。遠端查詢結果則應保留在 [Netron 的查詢快取](../netron/caching.md) 中，由其負責重新整理與失效規則。

## 選擇 store {#choose-a-store}

| 工廠函式 | 適用場景 | 持久化 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | 面板、選取狀態與暫時性控制項 | 停用 |
| `createPrismStore(initializer, options)` | 需明確指定中介軟體選項的 store | 透過 `options.persist` 選擇啟用 |
| `createPersistedStore(initializer, name, persistOptions?)` | 需在重新載入後保留的偏好設定 | 啟用；並公開 `persist` API |

```typescript
import { createUIStore } from '@omnitron-dev/prism/state';

interface Selection {
  selectedId: string | null;
  select: (id: string | null) => void;
}

export const useSelection = createUIStore<Selection>((set) => ({
  selectedId: null,
  select: (id) => set((state) => { state.selectedId = id; }),
}), 'selection');
```

在元件中僅讀取最小範圍的狀態切片：

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

在 React 外部，請使用回傳 store 的 `getState()` 與 `subscribe()`。當使用端被釋放時，請呼叫取消訂閱函式。使用 `createSelectors(store)` 包裝任何 store，即可自動產生具型別的 `.use.<field>()` 選擇器 hook。`createPrismStore` 預設會將持久化鍵名加上 `prism-${name}` 前綴，除非您透過 `persist.name` 覆寫鍵名；另請注意，只要 `typeof window !== 'undefined'`，`options.devtools` 預設即為 `true`（包含正式環境建置，除非您明確設定 `devtools: false`）。針對 `createPersistedStore` 回傳的持久化 store，請在啟動設定預設值時，搭配 `getDefaultSettings()` 呼叫 `store.initializeDefaults(defaults)`（例如 `useSettingsStore.initializeDefaults(defaults)`）。

## 內建 store {#built-in-stores}

| Hook | 職責 |
| --- | --- |
| `useSettingsStore` | 佈景主題偏好設定、密度、`fontSize`（限制於 `12`–`20`）、`sidebarCollapsed`（`setSidebarCollapsed` / `getSidebarCollapsed`）、`tableRowsPerPage`（`setTableRowsPerPage` / `getTableRowsPerPage`）、`updateSettings`、`reset` 與 `canReset` |
| `useThemeStore` | 獨立的佈景主題 store（`@deprecated`）；請勿為 `PrismProvider` 樹狀結構建立第二個事實來源 |
| `useUIStore` | 共用介面狀態 |
| `useAuthStore` | 本機驗證呈現狀態（初始狀態為 `status: 'loading'`，並透過 `partialize` 僅持久化 `{ status, sessionId }`） |

每個內建 store 亦會匯出經 `createSelectors(...)` 包裝的 hook store —— `settingsStore`、`themeStore`、`uiStore` 與 `authStore` —— 在 React 內提供自動產生的 `.use.<field>()` 選擇器 hook，同時在 React 外部提供 `.getState()` 與 `.subscribe()`。對於以提供者為基礎的應用程式，請遵循[佈景主題指南](./theme.md)並更新 `useSettingsStore`。瀏覽器 store 中的驗證狀態並不會強制驗證伺服器存取權限；RPC 工作階段請使用 [Netron 驗證提供者](../netron/auth.md)。

## 謹慎持久化偏好設定 {#persist-preferences-deliberately}

```typescript
import { createPersistedStore } from '@omnitron-dev/prism/state';

interface Preferences {
  compact: boolean;
  setCompact: (compact: boolean) => void;
}

export const usePreferences = createPersistedStore<Preferences>(
  (set) => ({
    compact: false,
    setCompact: (compact) => set((state) => { state.compact = compact; }),
  }),
  'preferences',
  { version: 1 },
);
```

持久化工廠函式會攔截儲存空間無法使用的錯誤。其預設遷移行為會保留名稱與基本結構仍符合目前預設值的欄位。若領域模型有所變更，則必須提供明確的遷移邏輯：基本型別相符並不代表語意相容。

`persist` 介面包含 `hasHydrated`、`rehydrate`、`clearStorage`、`onHydrate`、`onFinishHydration`、`getOptions` 與 `setOptions`。在算繪依賴偏好設定的畫面之前，請先檢查水合（hydration）狀態；並在元件卸載時移除水合監聽器。

針對結構化遷移，相同的子路徑也匯出了 `runMigrations`、`createVersionedStorage`、`createVersionedPersistOptions`、`createMigration`、`createRenameMigration`、`createAddFieldMigration`、`createRemoveFieldMigration` 與 `createTransformMigration`。`validateMigrations` 與 `getMigrationInfo` 有助於檢查遷移鏈。`exportSettings`、`importSettings`、`checkSettingsVersion`、`clearSettings` 與 `createSettingsValidator` 則支援偏好設定的匯入與復原。請參閱 [API 索引](../../reference/api-index.mdx) 以取得各項函式的最新簽章。

## 伺服器端算繪與測試 {#server-rendering-and-tests}

請在伺服器端建立請求專屬的 store；否則模組層級的可變 store 可能會在不同請求之間共用使用者狀態。瀏覽器持久化僅在完成水合後才可使用。請在兩端算繪穩定的初始狀態，再套用已持久化的偏好設定。

請測試初始狀態、操作、重新載入、版本升級以及儲存空間無法使用的情況。請使用隔離的儲存鍵名，並在各測試之間重設 store。切勿將密碼、私鑰或具權威性的權限判斷結果放入持久化 UI store 中。
