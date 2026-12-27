---
id: "zh-tw/frontend/prism/state"
slug: "/zh-tw/docs/frontend/prism/state"
title: "狀態與持久化"
description: "本地 UI 狀態存放區、持久化偏好設定、資料遷移以及與伺服器狀態的邊界。"
locale: "zh-tw"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# 狀態與持久化 {#state-and-persistence}

請從 `@omnitron-dev/prism/state` 匯入狀態存放區（store）工廠函式。這些函式封裝了 Zustand，並整合了 Immer 不可變更新、選用的持久化機制以及 DevTools 支援。請將這些存放區用於本地介面狀態；遠端查詢結果則應保留在 [Netron 的查詢快取](../netron/caching.md) 中，由其負責重新整理與失效規則。

## 選擇狀態存放區 {#choose-a-store}

| 工廠函式 | 適用場景 | 持久化 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | 面板、選取狀態與暫時性控制項 | 停用 |
| `createPrismStore(initializer, options)` | 需明確選擇中介軟體（middleware）的存放區 | 透過 `options.persist` 選擇性啟用 |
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

在元件中僅讀取所需的最小狀態片段：

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

在 React 之外，請使用所回傳存放區的 `getState()` 與 `subscribe()`。當訂閱端釋放時，請記得呼叫取消訂閱函式。

## 內建狀態存放區 {#built-in-stores}

| Hook | 職責 |
| --- | --- |
| `useSettingsStore` | 主題偏好、介面密度、導覽列與應用程式設定 |
| `useThemeStore` | 獨立的主題存放區；請勿為同一個 `PrismProvider` 樹建立第二個事實來源（source of truth） |
| `useUIStore` | 共用的介面狀態 |
| `useAuthStore` | 本地的驗證呈現狀態 |

上述每個存放區亦同時匯出非 Hook 別名：`settingsStore`、`themeStore`、`uiStore` 與 `authStore`。對於使用 Provider 的應用程式，請遵循[主題指南](./theme.md)並更新 `useSettingsStore`。瀏覽器端存放區中的驗證狀態並不具備強制伺服器存取權限的能力；針對 RPC 工作階段，請使用 [Netron 驗證提供者](../netron/auth.md)。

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

持久化工廠函式會自動捕獲儲存空間無法使用的錯誤。其預設遷移機制會保留名稱與基本結構仍符合目前預設值的欄位。若領域模型發生變更，則必須撰寫明確的遷移邏輯：僅僅是基本型別相符，並不代表語意上也相容。

`persist` 介面包含 `hasHydrated`、`rehydrate`、`clearStorage`、`onHydrate`、`onFinishHydration`、`getOptions` 與 `setOptions`。在算繪依賴偏好設定的畫面之前，請先檢查水合（hydration）狀態；並在元件卸載時移除水合監聽器。

針對結構化遷移，同一子路徑也匯出了 `runMigrations`、`createVersionedStorage`、`createVersionedPersistOptions`、`createMigration`、`createRenameMigration`、`createAddFieldMigration`、`createRemoveFieldMigration` 與 `createTransformMigration`。`validateMigrations` 與 `getMigrationInfo` 可協助檢視遷移鏈；`exportSettings`、`importSettings`、`checkSettingsVersion`、`clearSettings` 與 `createSettingsValidator` 則支援偏好設定的匯入與復原。各函式的最新簽章請參閱 [API 索引](../../reference/api-index.mdx)。

## 伺服器端算繪與測試 {#server-rendering-and-tests}

請在伺服器端為每次請求建立專屬的狀態存放區；否則模組層級的可變存放區可能會在不同請求之間共用使用者狀態。瀏覽器的持久化儲存僅於水合完成後才可用。請在伺服器端與用戶端兩側皆算繪穩定的初始狀態，隨後再套用已持久化的偏好設定。

請針對初始狀態、動作（actions）、重新載入、版本升級以及儲存空間無法使用的情境進行測試。測試期間請使用隔離的儲存鍵值，並在各項測試之間重設狀態存放區。切勿將密碼、私鑰或具權威性的權限判斷結果存入持久化的 UI 存放區中。
