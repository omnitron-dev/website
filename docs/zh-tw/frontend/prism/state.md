---
id: "zh-tw/frontend/prism/state"
slug: "/zh-tw/docs/frontend/prism/state"
title: "狀態與持久化"
description: "本地端 UI 狀態儲存庫、持久化偏好設定、遷移機制與伺服器狀態的邊界。"
locale: "zh-tw"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# 狀態與持久化 {#state-and-persistence}

請從 `@omnitron-dev/prism/state` 匯入狀態儲存庫工廠函式。它們將 Zustand 封裝並整合了 Immer 更新、選用持久化與 DevTools 整合。請將這些狀態儲存庫用於本地端介面狀態；遠端查詢結果則應保留在 [Netron 的查詢快取](../netron/caching.md)中，該快取負責管理其重新整理與失效規則。

## 選擇狀態儲存庫 {#choose-a-store}

| 工廠函式 | 適用情境 | 持久化 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | 面板、選取狀態與暫時性控制項 | 停用 |
| `createPrismStore(initializer, options)` | 明確選擇中介軟體（middleware）的狀態儲存庫 | 透過 `options.persist` 選擇性啟用 |
| `createPersistedStore(initializer, name, persistOptions?)` | 跨頁面重新載入仍需保留的偏好設定 | 啟用；公開 `persist` API |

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

在元件中讀取最小範圍的狀態切片：

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

在 React 之外，請使用回傳狀態儲存庫的 `getState()` 與 `subscribe()`。當取用端釋放時，請呼叫取消訂閱函式。使用 `createSelectors(store)` 包裝任何狀態儲存庫，即可自動產生具型別的 `.use.<field>()` 選擇器 Hook。`createPrismStore` 會自動為持久化鍵值加上 `prism-${name}` 前綴；在啟動初始化設定預設值時，請使用 `PersistedStore.initializeDefaults(defaults)` 與 `getDefaultSettings()`。

## 內建狀態儲存庫 {#built-in-stores}

| Hook | 職責 |
| --- | --- |
| `useSettingsStore` | 主題偏好、介面密度、導覽與應用程式設定 |
| `useThemeStore` | 獨立的主題狀態儲存庫；請勿為 `PrismProvider` 樹建立第二個事實來源 |
| `useUIStore` | 共用的介面狀態 |
| `useAuthStore` | 本地端驗證呈現狀態 |

每個儲存庫也會匯出非 Hook 別名：`settingsStore`、`themeStore`、`uiStore` 與 `authStore`。對於由 Provider 支援的應用程式，請遵循[主題指南](./theme.md)並更新 `useSettingsStore`。瀏覽器狀態儲存庫中的驗證狀態並不會強制執行伺服器存取控制；RPC 工作階段請使用 [Netron 驗證提供者](../netron/auth.md)。

## 審慎持久化偏好設定 {#persist-preferences-deliberately}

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

持久化工廠函式會捕捉儲存空間無法使用的錯誤。其預設遷移會保留名稱與基本結構仍符合目前預設值的欄位。若領域模型（domain model）有所變更，則需要明確的遷移邏輯：基本型別相符並不代表語意相容。

`persist` 介面包含 `hasHydrated`、`rehydrate`、`clearStorage`、`onHydrate`、`onFinishHydration`、`getOptions` 與 `setOptions`。在算繪依賴偏好設定的畫面之前，請先檢查水合（hydration）狀態；在元件卸載（unmount）時，請釋放水合監聽器。

針對結構化遷移，相同的子路徑也匯出了 `runMigrations`、`createVersionedStorage`、`createVersionedPersistOptions`、`createMigration`、`createRenameMigration`、`createAddFieldMigration`、`createRemoveFieldMigration` 與 `createTransformMigration`。`validateMigrations` 與 `getMigrationInfo` 有助於檢視遷移鏈。`exportSettings`、`importSettings`、`checkSettingsVersion`、`clearSettings` 與 `createSettingsValidator` 則支援偏好設定的匯入與復原。請參閱 [API 索引](../../reference/api-index.mdx)以取得各項最新的函式簽章。

## 伺服器算繪與測試 {#server-rendering-and-tests}

在伺服器端請建立特定於請求的狀態儲存庫；否則模組層級的可變狀態儲存庫可能會在各個請求之間共用使用者狀態。瀏覽器持久化僅在水合完成後才可使用。請在伺服器與用戶端雙方都先算繪穩定的初始狀態，再套用持久化的偏好設定。

請針對初始狀態、動作、重新載入、版本升級以及儲存空間無法使用的情境進行測試。測試時請使用隔離的儲存鍵值，並在各個測試之間重設狀態儲存庫。切勿將密碼、私鑰或具權威性的權限決策放入持久化的 UI 狀態儲存庫中。
