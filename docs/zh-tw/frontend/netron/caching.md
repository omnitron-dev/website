---
sidebar_position: 6
id: "zh-tw/frontend/netron/caching"
slug: "/zh-tw/docs/frontend/netron/caching"
title: "快取"
description: "LRU 快取、過時重新驗證（stale-while-revalidate）、標籤失效機制。"
locale: "zh-tw"
canonicalId: "frontend/netron/caching"
canonicalSha256: "40adc27c19c96b56"
---

# 快取 {#caching}

netron-browser 透過其**流暢式 HTTP 介面**（`HttpCacheManager`）快取 HTTP 回應；netron-react 則在其上層疊加具備 React 感知訂閱能力的查詢快取。

## 雙層快取架構 {#two-cache-layers}

| 層級 | 適用情境 |
| ----- | ----------- |
| **netron-browser 流暢式快取**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 客戶端 |
| **netron-react QueryCache** | React 應用程式 —— 由 `useQuery` 使用 |

兩者共用相同的 TTL / 過時重新驗證（stale-while-revalidate）/ 標籤失效語意。請擇一使用，切勿重複快取。

> 流暢式快取在透過 `peer.queryFluentInterface(...)` 取得的服務上採取每次呼叫選擇性啟用（`.cache(...)`）的設計。基本的 `createClient()` / `HttpClient` 路徑**不會**進行快取（`NetronClientOptions.http` 沒有快取選項；僅多後端 `HttpBackendOptions` 保留了無作用的舊版 `caching`/`cacheTTL`/`batching` 欄位）。

## netron-react QueryCache {#netron-react-querycache}

由每個 `useQuery` / `useService(...).x.useQuery` 自動使用：

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| 選項 | 預設值 | 說明 |
| ------ | ------- | ------- |
| `staleTime` | `0` | 資料在 N 毫秒內保持新鮮；處於新鮮狀態時，掛載或訂閱不會觸發重新擷取 |
| `cacheTime` | `5 * 60_000` | 最後一個訂閱者卸載 N 毫秒後從快取中移除 |
| `refetchOnWindowFocus` | `true` | 分頁重新取得焦點時重新擷取 |
| `refetchOnReconnect` | `true` | WebSocket / 網路重新連線時重新擷取 |
| `refetchInterval` | `false` | 以毫秒為單位的週期性重新擷取（跨觀察者在每個 `(cache, delay, queryKey)` 共用單一計時器；會跳過進行中/已排入佇列/退避等待中的週期，以及無效或 `> 2_147_483_647` 毫秒的值） |
| `refetchIntervalInBackground` | `false` | 分頁隱藏時（`document.hidden`）是否繼續週期性輪詢 |
| `enabled` | `true` | 為 `false` 時跳過查詢 |
| `placeholderData` | — | 首次擷取前的初始值 |
| `select` | — | 針對單一訂閱轉換 `data` |

### 快取鍵 {#cache-key}

由 `[service, method, args]` 產生：

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

參數採用深度相等比較（deep-equal）—— `{a:1, b:2}` 與 `{b:2, a:1}` 視為相符。底層的鍵值比對與批次處理輔助函式（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）也可直接從 `@omnitron-dev/netron-react/cache` 匯入。

### 程式化快取存取 {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

TanStack 風格的篩選方法位於**客戶端（client）**上；底層的讀寫方法則位於 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所屬物件 | 效果 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | 在不訂閱的情況下讀取快取資料 |
| `getQueryCache().set(key, data)` | cache | 直接寫入快取並取代該鍵值進行中的讀取請求 |
| `getQueryCache().setError(key, error)` | cache | 在查詢項目上明確記錄錯誤狀態 |
| `getQueryCache().getReadStats()` | cache | 彙總讀取准入計數器（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）—— 不包含鍵值、使用者或承載資料 |
| `invalidateQueries(filters)` | client | 將符合條件的一般查詢與無限查詢標記為過時，同時保留可見的快取資料；活躍訂閱者會重新擷取（無限查詢會依序重新整理保留的分頁並一併提交） |
| `removeQueries(filters)` | client | 從快取中移除 |
| `cancelQueries(filters)` | client | 中止符合篩選條件且進行中的查詢 |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | 在不渲染的情況下預熱快取；即使佇列已滿仍會加入已處於等待中的讀取，否則在飽和時不配置快取狀態直接跳過 |
| `resetQueryScope()` | client | 遞增查詢範圍修訂版號（`getQueryScopeRevision()`）、清除查詢與變更（mutation）快取並通知提供者 |
| `clear()` | client | 清除所有快取資料 |

直接寫入（`set`）與失效操作會取代進行中的讀取並發出取消訊號，使較早請求的延遲回應無法覆寫較新的狀態。每個查詢快照都會追蹤 `QueryRead`（`lastReadRevision: number` 與 `isReadConfirmed: boolean`）：`lastReadRevision` 會在跨觀察者每次接受快取讀取時單調遞增一次，而本機寫入（`set`/`update`）、`invalidate`、`setError`、重試退避（`onBackoff`）以及 SSR 水合（hydration）會將 `isReadConfirmed` 重設為 `false`，但不會回退 `lastReadRevision`。當帶有保留資料與已記錄錯誤的元件重新掛載時，會顯示 `'error'` 狀態，而非隱藏背景讀取失敗的事實。一般查詢與無限查詢會儲存於各自的快取項目中，而客戶端篩選方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）則會以相同的 `QueryFilters` 同時比對兩者。

### 帳號與權限邊界 {#account-and-permission-boundaries}

在傳輸層完成任何權杖（token）重新整理後，最終的 `401` 或 `403` 回應會清除該精確查詢鍵對應的一般與無限查詢項目（包含保留的分頁與游標），並移除透過 `keepPreviousData` 顯示的任何複本。短暫斷線可能會讓最後一次成功的回應繼續顯示，但一旦存取遭到拒絕，後續的斷線就會使結果保持空白。

當伺服器在下一次讀取前推送存取撤銷事件時，請立即標記受影響的鍵值：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 會取消該鍵值等待中的讀取，使延遲回應無法重新填入資料；在拒絕狀態快取期間，觀察者也會忽略 `initialData` 與 `placeholderData`，直到後續發生成功的讀取或明確寫入為止。

自 Omnitron 0.4.42 起，`NetronReactClient` 會透過 `watchAuthScope` 自動監聽其設定的 `AuthenticationClient`（使用 `WeakRef` 以避免客戶端被保留在記憶體中），並在驗證範圍變更（使用者 ID、工作階段 ID、角色、權限、範圍、權杖類型/簽發者/對象、不透明權杖或非空上下文中繼資料）時重設查詢與變更快取。若只是一般權杖重新整理且維持相同的已驗證範圍，快取則會保持完整。

當您的應用程式在驗證權杖本身之外切換授權邊界（例如切換目前的工作區、租戶或組織）時，請明確重設快取範圍，而不必中斷傳輸連線：

- 在單一後端的 `NetronReactClient` 上呼叫 `client.resetQueryScope()`（`<NetronProvider>` 會以 `getQueryScopeRevision()` 作為其上下文子樹的 key，讓觀察者能乾淨地重新掛載，同時將傳輸層所有權保留在帶有 key 的邊界之外）。
- 將不透明的 `cacheScope` prop（租戶/組織/權限修訂版號，切勿傳入權杖）傳遞給 `<MultiBackendProvider cacheScope={scopeRevision}>`。
- 在查詢鍵中包含目前的工作區或租戶，並在跨越授權邊界時停用 `keepPreviousData`。
- 針對必須在 `pagehide`、分頁隱藏或視窗失去焦點時同步撤回的檢視，請使用 [`useSensitiveQuery`](./react.md#usesensitivequery)。敏感查詢變體位於與一般 `useQuery` 項目隔離的私有快取命名空間中（且會從 `dehydrate()` 排除），在最後一個觀察者卸載時立即過期，並且仍會受公開的 `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll` 以及 401/403 存取拒絕影響而撤銷。

### 有限共享讀取與取消機制 {#bounded-shared-reads-and-cancellation}

每個 `QueryCache` 都會在查詢鍵合併之後、RPC 分派之前執行個別快取的 `QueryScheduler`。請透過 `NetronReactClient` 上的 `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）或 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` 設定上限：

```typescript
import {
  NetronReactClient,
  QueryCapacityError,
  type QueryLimits,
} from '@omnitron-dev/netron-react';

const limits: QueryLimits = {
  maxConcurrent: 16, // default 16 (safe integer >= 1)
  maxQueued: 256,    // default 256 (safe integer >= 0; 0 rejects immediately when busy)
};

const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  cache: limits,
});

try {
  // Inspect aggregate admission counters without exposing keys or user data:
  const stats = client.getQueryCache().getReadStats();
  console.log(stats.active, stats.queued, stats.joined, stats.rejected);
} catch (error) {
  if (error instanceof QueryCapacityError) {
    // `retryable === false` — distinct reads exceeded maxConcurrent + maxQueued
  }
}
```

無效的上限值會拋出 `RangeError`。超出 FIFO 佇列的不同讀取請求會以 `QueryCapacityError`（`retryable === false`）拒絕，而重試則會保留原有的准入名額。`QueryCache` 亦會將活躍的已啟用讀取者與被動監聽器分開追蹤：當最後一個已啟用的觀察者卸載或停用時，非保留的背景讀取會在一個微任務（microtask）後中止（以支援 React StrictMode 與同層元件重新訂閱）。明確呼叫的 `refetch()`、`prefetchQuery()` 以及 `suspense: true` 的擷取在卸載後仍會保留。

若要直接讀取或以函式方式修補快取資料，請使用 `client.getQueryData(queryKey)` 與 `client.setQueryData(queryKey, updater)`（此操作會向活躍觀察者發出 `'queryUpdated'` 事件）：

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### 篩選模式 {#filter-patterns}

客戶端的篩選方法接受 `QueryFilters` 物件 —— `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 預設採用前綴比對；加上 `exact: true` 即可進行精確比對。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函式形式的 `predicate` 讓您可以依據資料存在時間、狀態或任何自訂條件進行失效處理。

## 過時重新驗證（Stale-while-revalidate） {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

元件掛載時的流程：

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

回傳結果中會公開 `isStale` —— 元件可以在過時重新驗證執行期間顯示低調的「重新整理中」指示器。

## 樂觀更新 {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

標準模式：
1. **取消（Cancel）**以避免與進行中的擷取產生競爭條件。
2. **建立快照（Snapshot）**以供回滾使用。
3. **樂觀寫入（Optimistic write）**以提供即時 UI 回饋。
4. **錯誤時回滾（Rollback on error）**—— 還原快照。
5. **完成後失效（Invalidate on settled）**—— 與伺服器真實狀態重新同步。

## 基於標籤的失效機制 {#tag-based-invalidation}

對於非 React 的 HTTP 客戶端，請將 `HttpCacheManager` 附加至 peer，並透過流暢介面的 `.cache({ tags })` 為呼叫加上標籤：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

標籤可以是任意字串 —— 常見模式如下：

- `user:<id>` —— 使特定使用者的查詢失效
- `tenant:<id>` —— 使特定租戶的查詢失效
- `entity:<type>` —— 使特定資料集合失效
- `feature:<flag>` —— 在功能旗標切換時失效

單一快取項目可以攜帶多個標籤；使其中任何一個標籤失效都會移除該項目，並解除連結任何相符且進行中的等待讀取。`cache.invalidate()` 也接受鍵值的 `RegExp` 或 `'prefix*'` 字串以進行模式比對失效。

`HttpCacheManager` 亦公開了會在 `clear()` 時輪替的 `scope` 物件（撤銷進行中的寫入填補並重設去重範圍）、用於合併具有相符快取原則與排序後標籤之並行未命中讀取的 `getShared(key, fetcher, options, onEntry?, signal?)`，以及結合 `maxEntries` 與 `maxSizeBytes` 的寫入順序驅逐機制（過大的項目會繞過儲存並清除該鍵值上的任何舊值，而不會驅逐無關項目）。在 `QueryBuilder` 中，`.dedupe(intentId)` 會將進行中的去重範圍限制於 `(transport, cacheManager.scope, service, method, intent, optimistic)`（樂觀寫入僅在明確呼叫 `.dedupe(intentId)` 時才會去重），`.optimistic()` 與 `.background()` 不可同時使用，而 `.invalidateOn(tags)` 會在成功時於原屬的 `cacheManager.scope` 內對標籤執行一次失效處理。

## 預先擷取 {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

當使用者將滑鼠游標停留在連結上時，預先擷取目標頁面的資料，讓目標畫面能立即渲染。`fetcher` 會接收一個 `AbortSignal`；即使讀取佇列已滿，`prefetchQuery` 仍會加入同一鍵值已處於等待中的讀取，否則在容量飽和時會不配置快取狀態直接跳過（並遞增 `getReadStats().rejected`）。

## 快取統計資訊 {#cache-stats}

流暢式 `HttpCacheManager` 會公開命中/未命中統計資訊：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可將這些數據顯示於開發者工具或指標儀表板中。

## 與 React Query 的對等性 {#react-query-parity}

netron-react 的 QueryCache API 在高階設計上刻意與 TanStack Query 相容 —— 如果您曾使用過 React Query，其心智模型可以直接沿用。主要差異如下：

- 快取鍵固定為 `[service, method, args]`，而非自由格式。
- 底層由 netron-browser 驅動，而非原生的 fetch。
- 透過 `useService` / `useQuery` Hook 訂閱，使用形式相同。

## 最佳實踐 {#best-practices}

- **多數讀取查詢設定 `staleTime` ≥ 30 s** —— 可省去不必要的重複擷取。
- **儀表板與管理介面設定 `refetchOnWindowFocus: true`** —— 確保切回分頁後資料保持最新。
- **使用樂觀更新**以獲得即時回饋的變更操作 —— 但務必在完成後執行失效，以與伺服器真實狀態收斂一致。
- **變更後以合理的最寬鍵值進行失效** —— 例如建立使用者後使 `['users']` 失效，即可同時涵蓋 `list`、`count` 與 `getUser` 的呼叫端。
- **非 React 客戶端請使用標籤（tags）** —— 相較於鍵值模式比對更易於推斷與維護。
- **切勿快取具變更性質的呼叫。** `delete` / `update` 絕不應該從快取讀取資料。

## 反模式 {#anti-patterns}

- **處處設定 `staleTime: 0`。** 這會使快取失去作用；每次掛載都會重新擷取。
- **設定 `cacheTime: Infinity`。** 快取會無限制增長；且頁面重新載入後的首次呼叫本來就會是冷啟動。
- **從多個元件手動寫入快取。** 請改用失效機制；手動寫入會導致資料出現偏差。
- **在沒有頁面感知鍵值的情況下快取分頁清單。** `[users, list, {page: 1}]` 與 `[users, list, {page: 2}]` 必須是各自獨立的鍵值。
- **每次按鍵輸入後就立即使快取失效。** 請加上防抖動（debounce）處理，或改在 `onBlur` 時執行。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多後端架構](./multi-backend.md) — 跨後端共享快取
