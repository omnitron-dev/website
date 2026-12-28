---
sidebar_position: 6
id: "zh-tw/frontend/netron/caching"
slug: "/zh-tw/docs/frontend/netron/caching"
title: "快取"
description: "LRU 快取、stale-while-revalidate 與標籤失效機制。"
locale: "zh-tw"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# 快取 {#caching}

netron-browser 透過其**流暢式 HTTP 介面**（`HttpCacheManager`）快取 HTTP 回應；netron-react 則在其上層疊加具備 React 感知訂閱機制的查詢快取。

## 兩層快取架構 {#two-cache-layers}

| 層級 | 適用時機 |
| ----- | ----------- |
| **netron-browser 流暢式快取**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React 的 HTTP 用戶端 |
| **netron-react QueryCache** | React 應用程式 —— 由 `useQuery` 使用 |

兩者共用相同的 TTL / stale-while-revalidate / 標籤失效語意。擇一使用即可，請勿重複快取。

> 流暢式快取是透過 `peer.queryFluentInterface(...)` 取得的服務，在每次呼叫時選擇性啟用（`.cache(...)`）。基本的 `createClient()` / `HttpClient` 路徑**不會**進行快取 —— 其 `http.caching` / `http.cacheTTL` 選項目前沒有作用。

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
| ------ | ------- | ------- |
| `staleTime` | `0` | 資料在 N 毫秒內維持新鮮狀態；在新鮮期間訂閱不會重新擷取 |
| `cacheTime` | `5 * 60_000` | 最後一個訂閱者卸載後經過 N 毫秒自快取中移除 |
| `refetchOnMount` | `true` | 元件掛載並訂閱此鍵時重新擷取 |
| `refetchOnWindowFocus` | `true` | 分頁重新取得焦點時重新擷取 |
| `refetchOnReconnect` | `true` | WebSocket / 網路重新連線時重新擷取 |
| `refetchInterval` | `false` | 以毫秒為單位的定期重新擷取（會跳過執行中的鍵以及無效或 `> 2_147_483_647` 毫秒的值） |
| `refetchIntervalInBackground` | `false` | 分頁處於隱藏狀態（`document.hidden`）時仍繼續定期輪詢 |
| `enabled` | `true` | 當為 `false` 時跳過查詢 |
| `placeholderData` | — | 首次擷取前的初始值 |
| `select` | — | 針對個別訂閱轉換 `data` |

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

參數會以深度相等比較 —— `{a:1, b:2}` 與 `{b:2, a:1}` 視為相符。底層鍵值比對與批次處理輔助函式（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）也可直接從 `@omnitron-dev/netron-react/cache` 匯入。

### 程式化存取快取 {#programmatic-cache-access}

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

TanStack 風格的篩選方法位於 **client** 上；底層讀寫方法則位於 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所屬物件 | 作用 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | 不進行訂閱直接讀取快取資料 |
| `getQueryCache().set(key, data)` | cache | 直接寫入快取並取代該鍵執行中的讀取作業 |
| `getQueryCache().setError(key, error)` | cache | 在查詢項目上記錄明確的錯誤狀態 |
| `getQueryCache().getReadStats()` | cache | 彙總讀取准入計數器（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）—— 不包含鍵、使用者或酬載 |
| `invalidateQueries(filters)` | client | 將符合條件的一般查詢與無限查詢標記為過時，同時保持快取值可見；活躍的訂閱者會重新擷取（無限查詢會依序重新整理保留的分頁並一併提交） |
| `removeQueries(filters)` | client | 從快取中移除 |
| `cancelQueries(filters)` | client | 中止符合篩選條件的執行中查詢 |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | 不需轉譯畫面即可預熱快取；即使佇列已滿也會加入已在等待中的讀取作業，否則在容量飽和時直接跳過而不配置快取狀態 |
| `resetQueryScope()` | client | 遞增查詢範疇修訂版號（`getQueryScopeRevision()`）、清除查詢與變更快取並通知 Provider |
| `clear()` | client | 清除所有快取項目 |

直接寫入（`set`）與失效操作會取代執行中的讀取並發出取消訊號，使較早請求的延遲回應無法覆寫較新的狀態。一般查詢與無限查詢會儲存各自獨立的快取項目，而用戶端篩選方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）會以相同的 `QueryFilters` 同時比對兩者。

### 帳號與權限邊界 {#account-and-permission-boundaries}

在傳輸層完成任何權杖更新後，最終的 `401` 或 `403` 回應會清除該確切查詢鍵的一般與無限查詢項目（包含保留的分頁與游標），並捨棄透過 `keepPreviousData` 顯示的任何複本。暫時性的連線中斷可讓最後一次成功的回應維持可見，但一旦存取曾遭拒絕，後續的連線中斷將使結果保持為空。

當伺服器在下次讀取前推送存取撤銷事件時，請立即標記受影響的鍵：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 會取消該鍵的待處理讀取作業，使延遲回應無法重新填入資料；在拒絕狀態快取期間，觀察者會忽略 `initialData` 與 `placeholderData`，直到後續成功讀取或明確寫入為止。

從 Omnitron 0.4.42 開始，`NetronReactClient` 會透過 `watchAuthScope`（使用 `WeakRef` 以避免用戶端被持續保留在記憶體中）自動監看所設定的 `AuthenticationClient`，並在驗證範疇變更時（使用者 ID、工作階段 ID、角色、權限、範疇、權杖類型／簽發者／對象、不透明權杖或非空的上下文中繼資料）重設查詢與變更快取。保留相同已驗證範疇的一般權杖更新則會完整保留快取。

當您的應用程式切換驗證權杖本身以外的授權邊界時（例如使用中的工作區、租戶或組織），請在不中斷傳輸連線的情況下明確重設快取範疇：

- 在單一後端的 `NetronReactClient` 上呼叫 `client.resetQueryScope()`（`<NetronProvider>` 會以 `getQueryScopeRevision()` 作為其上下文子樹的 key，讓觀察者乾淨地重新掛載，同時將傳輸所有權保留在 key 邊界之外）。
- 將不透明的 `cacheScope` prop（租戶／組織／權限修訂版號，切勿傳入權杖）傳遞給 `<MultiBackendProvider cacheScope={scopeRevision}>`。
- 將使用中的工作區或租戶納入查詢鍵中，並在跨越授權邊界時停用 `keepPreviousData`。

### 有界共享讀取與取消機制 {#bounded-shared-reads-and-cancellation}

每個 `QueryCache` 會在查詢鍵合併之後、RPC 分派之前，套用各快取專屬的 `QueryScheduler`。可透過 `NetronReactClient` 上的 `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）或 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` 設定上限：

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

無效的上限值會拋出 `RangeError`。超出 FIFO 佇列上限的不同讀取作業會以 `QueryCapacityError`（`retryable === false`）拒絕，而重試則會保留同一個准入插槽。`QueryCache` 也會將活躍的已啟用讀取者與被動監聽者分開追蹤：當最後一個已啟用的觀察者卸載或停用時，非保留的背景讀取會在一個微任務後中止（以支援 React StrictMode 與同層元件重新訂閱）。明確呼叫的 `refetch()`、`prefetchQuery()` 以及 `suspense: true` 的擷取作業在卸載後仍會保留。

若要以函式方式局部更新快取值，請先讀取再寫入：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 篩選模式 {#filter-patterns}

用戶端的篩選方法接受 `QueryFilters` 物件 —— `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 預設為前綴比對；若要精確比對，請加上 `exact: true`。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函式形式的 `predicate` 可讓您依據存活時間、狀態或任何自訂條件執行失效操作。

## Stale-while-revalidate {#stale-while-revalidate}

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

回傳結果中會公開 `isStale` —— 元件可在 stale-while-revalidate 執行期間顯示低調的「重新整理中」提示。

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

模式：
1. **取消（Cancel）**：避免與執行中的擷取作業產生競爭條件。
2. **快照（Snapshot）**：保存狀態以便回滾。
3. **樂觀寫入（Optimistic write）**：提供即時的 UI 回饋。
4. **錯誤時回滾（Rollback on error）**：還原快照。
5. **完成後失效（Invalidate on settled）**：與伺服器真實資料重新同步。

## 標籤式失效 {#tag-based-invalidation}

對於非 React 的 HTTP 用戶端，可將 `HttpCacheManager` 附加至對等端點，並透過流暢式呼叫 `.cache({ tags })` 標記請求：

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

標籤可為任意字串 —— 常見模式包括：

- `user:<id>` —— 使單一使用者的查詢失效
- `tenant:<id>` —— 使單一租戶的查詢失效
- `entity:<type>` —— 使單一集合失效
- `feature:<flag>` —— 當功能旗標切換時使相關查詢失效

單一快取項目可帶有多個標籤；只要使其中任一標籤失效，就會移除該項目。`cache.invalidate()` 也接受鍵值的 `RegExp` 或 `'prefix*'` 字串，以進行模式比對失效。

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

當使用者將滑鼠游標懸停在連結上時預先擷取目標資料，讓目標頁面能立即轉譯顯示。`fetcher` 會接收到一個 `AbortSignal`；即使讀取佇列已滿，`prefetchQuery` 仍會加入同一鍵已在等待中的讀取作業，否則在容量飽和時直接跳過而不配置快取狀態（並遞增 `getReadStats().rejected`）。

## 快取統計資訊 {#cache-stats}

流暢式的 `HttpCacheManager` 會公開快取命中／未命中統計資訊：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可呈現於開發者工具或指標儀表板中。

## 與 React Query 的對應關係 {#react-query-parity}

netron-react 的 QueryCache API 在高階設計上刻意與 TanStack Query 相容 —— 若您曾使用過 React Query，其心智模型可直接沿用。差異在於：

- 快取鍵格式為 `[service, method, args]`，而非自由格式。
- 底層由 netron-browser 驅動，而非原生的 fetch。
- 透過 `useService` / `useQuery` Hook 進行訂閱；介面結構一致。

## 最佳實務 {#best-practices}

- **多數讀取查詢設定 `staleTime` ≥ 30 秒** —— 可避免不必要的重新擷取。
- **儀表板與管理介面啟用 `refetchOnWindowFocus: true`** —— 切回分頁後可保持資料為最新狀態。
- **需要快速回饋的變更操作使用樂觀更新** —— 但務必在完成後執行失效操作，以與伺服器真實狀態收斂一致。
- **變更後以合理的最寬泛鍵值執行失效** —— 建立使用者後使 `['users']` 失效，即可同時涵蓋 `list`、`count` 與 `getUser` 的呼叫端。
- **非 React 用戶端使用標籤** —— 比鍵值模式更容易推論與管理。
- **切勿快取變更類型的呼叫。** `delete` / `update` 絕不應從快取讀取。

## 反模式 {#anti-patterns}

- **到處設定 `staleTime: 0`。** 會失去快取意義；每次掛載都會重新擷取。
- **設定 `cacheTime: Infinity`。** 快取會無限膨脹；且頁面重新載入後的首次呼叫本來就會是冷啟動。
- **從多個元件手動寫入快取。** 請改用失效機制；手動寫入容易導致狀態不一致。
- **快取分頁清單時未將頁碼納入鍵值。** `[users, list, {page: 1}]` 與 `[users, list, {page: 2}]` 必須是各自獨立的鍵。
- **每次按鍵輸入後就立即失效。** 請加上防抖（debounce）或移至 `onBlur` 觸發。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多後端](./multi-backend.md) — 跨後端共享快取
