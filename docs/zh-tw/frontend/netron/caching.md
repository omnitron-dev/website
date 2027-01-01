---
sidebar_position: 6
id: "zh-tw/frontend/netron/caching"
slug: "/zh-tw/docs/frontend/netron/caching"
title: "快取"
description: "LRU 快取、stale-while-revalidate（過期後先回傳舊資料並於背景重新驗證）、標籤失效機制。"
locale: "zh-tw"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# 快取 {#caching}

netron-browser 透過其**流暢型 HTTP 介面（fluent HTTP interface）**（`HttpCacheManager`）來快取 HTTP 回應；netron-react 則在其上疊加了一層具備 React 感知訂閱能力的查詢快取。

## 兩層快取架構 {#two-cache-layers}

| 層級 | 適用情境 |
| ---- | -------- |
| **netron-browser 流暢快取**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React 的 HTTP 用戶端 |
| **netron-react QueryCache** | React 應用程式 — 由 `useQuery` 使用 |

兩者皆共用相同的 TTL / stale-while-revalidate / 標籤失效語意。請擇一使用 — 切勿重複快取。

> 流暢快取是在透過 `peer.queryFluentInterface(...)` 取得的服務上，針對每次呼叫以選擇加入（opt-in）的方式（`.cache(...)`）啟用。基本的 `createClient()` / `HttpClient` 路徑**不會**進行快取 — 其 `http.caching` / `http.cacheTTL` 選項目前為無效狀態。

## netron-react QueryCache {#netron-react-querycache}

每個 `useQuery` / `useService(...).x.useQuery` 都會自動使用：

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
| ---- | ------ | ---- |
| `staleTime` | `0` | 資料維持新鮮的毫秒數（ms）；在新鮮期間內，訂閱時不會重新擷取 |
| `cacheTime` | `5 * 60_000` | 最後一個訂閱者卸載後，經過 N 毫秒從快取中移除 |
| `refetchOnMount` | `true` | 當元件掛載並訂閱此鍵時重新擷取 |
| `refetchOnWindowFocus` | `true` | 當分頁重新取得焦點時重新擷取 |
| `refetchOnReconnect` | `true` | 當 WS / 網路重新連線時重新擷取 |
| `refetchInterval` | `false` | 週期性重新擷取的間隔毫秒數（同一個 `(cache, delay, queryKey)` 在多個觀察者之間共用單一計時器；會跳過執行中/排隊中/退避中的週期，以及無效或 `> 2_147_483_647` 毫秒的值） |
| `refetchIntervalInBackground` | `false` | 當分頁處於隱藏狀態（`document.hidden`）時是否繼續進行定時輪詢 |
| `enabled` | `true` | 為 `false` 時跳過該查詢 |
| `placeholderData` | — | 首次擷取完成前的初始顯示值 |
| `select` | — | 針對每個訂閱對 `data` 進行轉換 |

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

引數採用深度相等比較（deep-equal）— `{a:1, b:2}` 與 `{b:2, a:1}` 視為相符。底層的鍵比對與批次更新輔助函式（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）亦可直接從 `@omnitron-dev/netron-react/cache` 匯入。

### 以程式化方式存取快取 {#programmatic-cache-access}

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
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

TanStack 風格的篩選方法位於**用戶端（client）**上；底層的讀寫方法則位於 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所屬物件 | 效果 |
| ---- | -------- | ---- |
| `getQueryCache().get(key)` | cache | 不訂閱直接讀取快取資料 |
| `getQueryCache().set(key, data)` | cache | 直接寫入快取，並取代該鍵目前執行中的讀取 |
| `getQueryCache().setError(key, error)` | cache | 在查詢項目上記錄明確的錯誤狀態 |
| `getQueryCache().getReadStats()` | cache | 彙總讀取准入計數器（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）— 不包含任何鍵、使用者或酬載資料 |
| `invalidateQueries(filters)` | client | 將符合條件的一般查詢與無限查詢標記為過期，同時保留快取值可見；活躍的訂閱者會重新擷取（無限查詢會依序重新整理保留的頁面並一併提交） |
| `removeQueries(filters)` | client | 從快取中移除 |
| `cancelQueries(filters)` | client | 中止符合篩選條件的執行中查詢 |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | 在不渲染的情況下預熱快取；即使佇列已滿仍會加入已處於等待中的讀取，否則在飽和時直接跳過而不配置快取狀態 |
| `resetQueryScope()` | client | 遞增查詢範疇修訂版（`getQueryScopeRevision()`）、清除查詢與變更（mutation）快取，並通知提供者 |
| `clear()` | client | 清除所有內容 |

直接寫入（`set`）與失效操作會取代執行中的讀取並發出取消訊號，使較早請求的延遲回應無法覆寫較新的狀態。每個查詢快照（snapshot）都會追蹤 `QueryRead`（`lastReadRevision: number` 與 `isReadConfirmed: boolean`）：`lastReadRevision` 會在各觀察者之間於每次獲准的快取讀取時單調遞增一次，而本地寫入（`set`/`update`）、`invalidate`、`setError`、重試退避（`onBackoff`）以及 SSR 水合（hydration）會將 `isReadConfirmed` 清除為 `false`，但不會回滾 `lastReadRevision`。若元件在帶有保留資料與已記錄錯誤的情況下重新掛載，會顯示 `'error'` 狀態，而非隱藏失敗的背景讀取。一般查詢與無限查詢會儲存各自獨立的快取項目，而用戶端的篩選方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）則會以相同的 `QueryFilters` 同時比對兩者。

### 帳號與權限邊界 {#account-and-permission-boundaries}

在傳輸層完成任何權杖（token）重新整理後，最終的 `401` 或 `403` 會清除該精確查詢鍵的一般項目與無限項目（包含保留的頁面與游標），並捨棄透過 `keepPreviousData` 顯示的任何複本。短暫的網路中斷可保留最後一次成功的回應持續顯示，然而一旦存取權限遭拒，後續的中斷將會使結果保持為空。

當伺服器在下一次讀取前推送存取權限已撤銷（access-revoked）的事件時，請立即標記受影響的鍵：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 會取消該鍵目前等待中的讀取，使延遲到達的回應無法重新填入資料；在拒絕狀態快取期間，直到後續有成功的讀取或明確寫入為止，觀察者都會忽略 `initialData` 與 `placeholderData`。

自 Omnitron 0.4.42 起，`NetronReactClient` 會透過 `watchAuthScope` 自動監看其設定的 `AuthenticationClient`（使用 `WeakRef` 避免將用戶端保留在記憶體中），並在已驗證範疇（使用者 ID、工作階段 ID、角色、權限、範疇、權杖類型/簽發者/對象、不透明權杖或非空上下文中繼資料）發生變更時重設查詢與變更快取。保留相同已驗證範疇的例行權杖重新整理則會維持快取完整不變。

當應用程式在驗證權杖本身之外切換授權邊界（例如切換使用中的工作區、租戶或組織）時，請在不中斷傳輸連線的前提下明確重設快取範疇：

- 在單一後端的 `NetronReactClient` 上呼叫 `client.resetQueryScope()`（`<NetronProvider>` 會以 `getQueryScopeRevision()` 作為其上下文子樹的 key，讓觀察者能乾淨地重新掛載，同時將傳輸層所有權維持在該 key 邊界之外）。
- 將不透明的 `cacheScope` prop（租戶/組織/權限的修訂版本值，切勿使用權杖）傳遞給 `<MultiBackendProvider cacheScope={scopeRevision}>`。
- 將使用中的工作區或租戶納入查詢鍵中，並在跨越授權邊界時停用 `keepPreviousData`。
- 對於必須在 `pagehide`、分頁隱藏或視窗失去焦點時同步撤回資料的檢視，請使用 [`useSensitiveQuery`](./react.md#usesensitivequery)。敏感查詢變體位於與一般 `useQuery` 項目隔離的私有快取命名空間中（且會排除於 `dehydrate()` 之外），在最後一個觀察者卸載時立即過期，並且仍會受公開的 `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll` 以及 401/403 存取拒絕的影響而撤銷。

### 有界共享讀取與取消機制 {#bounded-shared-reads-and-cancellation}

每個 `QueryCache` 會在查詢鍵合併（coalescing）之後、RPC 派發之前，強制執行每個快取專屬的 `QueryScheduler`。透過 `NetronReactClient` 的 `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）或 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` 設定上限：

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

無效的上限值會拋出 `RangeError`。超出 FIFO 佇列的獨立讀取會以 `QueryCapacityError`（`retryable === false`）拒絕，而重試則會沿用相同的准入名額。`QueryCache` 亦會將活躍的已啟用讀取者（active enabled readers）與被動監聽器分開追蹤：當最後一個已啟用的觀察者卸載或停用時，非保留的背景讀取會在一個微任務（microtask）後中止（藉此保留 React StrictMode 與同層元件的重新訂閱）。明確呼叫的 `refetch()`、`prefetchQuery()` 以及 `suspense: true` 的擷取在卸載後仍會保持保留狀態。

若要以函式式方式修補快取值，請採用先讀後寫（read-then-set）：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 篩選器模式 {#filter-patterns}

用戶端的篩選方法接受一個 `QueryFilters` 物件 — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 預設為前綴比對（prefix match）；若需精確比對，請加上 `exact: true`。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函式型的 `predicate` 形式可讓你依據資料存活時間、狀態或任何自訂條件進行失效處理。

## 過期資料背景更新（Stale-while-revalidate） {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

元件掛載時的執行流程：

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

結果物件中會公開 `isStale` — 元件可在執行 stale-while-revalidate 期間顯示細微的「重新整理中」指示器。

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

操作模式：
1. **取消（Cancel）** — 避免與執行中的擷取產生競爭條件。
2. **快照（Snapshot）** — 用於失敗時回滾。
3. **樂觀寫入（Optimistic write）** — 提供即時的 UI 回饋。
4. **錯誤時回滾（Rollback on error）** — 還原先前快照。
5. **完成後失效（Invalidate on settled）** — 重新與伺服器端的真實狀態同步。

## 基於標籤的失效機制 {#tag-based-invalidation}

對於非 React 的 HTTP 用戶端，請將 `HttpCacheManager` 附加至 peer，並透過流暢介面的 `.cache({ tags })` 為呼叫加上標籤：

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

標籤可以是任意字串 — 常見的命名模式如下：

- `user:<id>` — 使單一使用者的查詢失效
- `tenant:<id>` — 使單一租戶的查詢失效
- `entity:<type>` — 使單一集合失效
- `feature:<flag>` — 當功能旗標切換時使相關查詢失效

單一快取項目可攜帶多個標籤；使其中任一標籤失效時，就會移除該項目並中斷任何相符的執行中等待讀取。`cache.invalidate()` 亦接受鍵的 `RegExp` 或 `'prefix*'` 字串，以進行基於模式的失效操作。

`HttpCacheManager` 亦公開了一個會在 `clear()` 時輪換的 `scope` 物件（用於撤銷執行中的填入作業並重設去重複範疇）、用於合併共用相符快取原則與已排序標籤之並行快取未命中（concurrent misses）的 `getShared(key, fetcher, options, onEntry?, signal?)`，以及結合 `maxEntries` + `maxSizeBytes` 的寫入順序驅逐機制（過大的項目會繞過儲存並清除該鍵上的任何舊值，而不會驅逐無關的項目）。在 `QueryBuilder` 中，`.dedupe(intentId)` 會將執行中的去重複作業限定在 `(transport, cacheManager.scope, service, method, intent, optimistic)` 範疇內（樂觀寫入僅在明確指定 `.dedupe(intentId)` 時才會去重複），`.optimistic()` 與 `.background()` 無法同時使用，而 `.invalidateOn(tags)` 會在成功時於原屬的 `cacheManager.scope` 內將標籤失效一次。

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

當使用者將滑鼠游標懸停在連結上時，預先擷取目標資料，讓目的地頁面能夠瞬間渲染。`fetcher` 會接收一個 `AbortSignal`；即使讀取佇列已滿，`prefetchQuery` 仍會加入相同鍵已處於等待中的讀取，而在容量飽和且無等待讀取時，則會直接跳過而不配置快取狀態（同時遞增 `getReadStats().rejected`）。

## 快取統計資訊 {#cache-stats}

流暢介面的 `HttpCacheManager` 會公開命中／未命中統計資訊：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可將其呈現在開發者工具（devtools）或指標儀表板中。

## 與 React Query 的對應設計 {#react-query-parity}

netron-react 的 QueryCache API 在高階設計上刻意保持與 TanStack Query 相容 — 若你曾使用過 React Query，其心智模型可直接延續。主要差異如下：

- 快取鍵固定為 `[service, method, args]`，而非自由格式。
- 底層由 netron-browser 驅動，而非原生的 fetch。
- 透過 `useService` / `useQuery` hook 進行訂閱；使用形狀相同。

## 最佳實踐 {#best-practices}

- 多數讀取查詢建議設定 **`staleTime` ≥ 30 秒** — 可省去不必要的重新擷取。
- 儀表板與管理介面建議設定 **`refetchOnWindowFocus: true`** — 可在切回分頁後保持資料新鮮。
- 需要快速回饋的變更操作建議採用**樂觀更新** — 但務必在完成後執行失效處理，以與伺服器端的真實狀態收斂一致。
- 變更操作完成後建議**以最廣泛且合理的鍵進行失效** — 例如建立使用者後使 `['users']` 失效，可一併涵蓋 `list`、`count` 與 `getUser` 的呼叫端。
- 非 React 用戶端建議**使用標籤（tags）** — 相較於鍵模式（key patterns）更容易推斷與維護。
- **切勿快取變更類型的呼叫。**`delete` / `update` 永遠不應從快取中讀取。

## 反模式 {#anti-patterns}

- **到處使用 `staleTime: 0`。** 這會使快取失去作用；每次掛載都會重新擷取。
- **設定 `cacheTime: Infinity`。** 快取會無限制增長；且頁面重新載入後的首次呼叫無論如何都是冷啟動。
- **從多個元件手動寫入快取。** 請使用失效機制；手動寫入會導致資料不一致。
- **快取分頁清單時未使用包含頁碼的索引鍵。** `[users, list, {page: 1}]` 與 `[users, list, {page: 2}]` 必須是各自獨立的索引鍵。
- **每次按鍵輸入後就執行失效。** 請改用防抖（debounce）或移至 `onBlur` 處理。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢介面的 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多後端架構](./multi-backend.md) — 跨後端共用快取
