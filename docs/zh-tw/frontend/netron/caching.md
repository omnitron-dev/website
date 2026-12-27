---
sidebar_position: 6
id: "zh-tw/frontend/netron/caching"
slug: "/zh-tw/docs/frontend/netron/caching"
title: "快取"
description: "LRU 快取、stale-while-revalidate 與標籤失效機制。"
locale: "zh-tw"
canonicalId: "frontend/netron/caching"
canonicalSha256: "d8b21813dec01133"
---

# 快取 {#caching}

netron-browser 透過其**流暢 HTTP 介面**（`HttpCacheManager`）來快取 HTTP 回應；netron-react 則在其上疊加一層具備 React 感知訂閱機制的查詢快取。

## 兩層快取架構 {#two-cache-layers}

| 層級 | 適用時機 |
| ---- | -------- |
| **netron-browser 流暢快取**（`HttpCacheManager`） | 原生 JS / Web Workers / 非 React HTTP 用戶端 |
| **netron-react QueryCache** | React 應用程式 —— 由 `useQuery` 使用 |

兩者共用相同的 TTL / stale-while-revalidate / 標籤失效語意。請擇一使用——切勿重複快取。

> 流暢快取需於每次呼叫時在透過 `peer.queryFluentInterface(...)` 取得的服務上明確啟用（`.cache(...)`）。基本的 `createClient()` / `HttpClient` 路徑**不會**進行快取——其 `http.caching` / `http.cacheTTL` 選項目前為無效狀態。

## netron-react QueryCache {#netron-react-querycache}

每個 `useQuery` / `useService(...).x.useQuery` 都會自動使用它：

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
| `staleTime` | `0` | 資料在 N 毫秒內保持新鮮；新鮮期間內訂閱不會重新擷取 |
| `cacheTime` | `5 * 60_000` | 最後一個訂閱者卸載後經過 N 毫秒從快取中移除 |
| `refetchOnMount` | `true` | 當元件掛載並訂閱此鍵值時重新擷取 |
| `refetchOnWindowFocus` | `false` | 當分頁重新取得焦點時重新擷取 |
| `refetchOnReconnect` | `true` | 當 WS / 網路重新連線時重新擷取 |
| `refetchInterval` | `false` | 定期重新擷取的間隔毫秒數 |
| `enabled` | `true` | 當為 `false` 時略過查詢 |
| `placeholderData` | — | 首次擷取前的初始值 |
| `select` | — | 針對每個訂閱轉換 `data` |

### 快取鍵值 {#cache-key}

由 `[service, method, args]` 產生：

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

引數會進行深層相等比較（deep-equal）——`{a:1, b:2}` 與 `{b:2, a:1}` 視為相符。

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

TanStack 風格的篩選方法位於**用戶端**上；底層的讀寫方法則位於 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所屬物件 | 效果 |
| ---- | -------- | ---- |
| `getQueryCache().get(key)` | cache | 讀取快取資料而不建立訂閱 |
| `getQueryCache().set(key, data)` | cache | 直接寫入快取，並取代該鍵值進行中的讀取請求 |
| `getQueryCache().setError(key, error)` | cache | 在查詢項目上記錄明確的錯誤狀態 |
| `invalidateQueries(filters)` | client | 將符合條件的一般查詢與無限查詢標記為過時（stale），同時保留可見的快取值；作用中的訂閱者會重新擷取（無限查詢會依序重新整理保留的分頁並一併提交） |
| `removeQueries(filters)` | client | 從快取中移除 |
| `cancelQueries(filters)` | client | 中止符合篩選條件的進行中查詢 |
| `prefetchQuery(key, fetcher)` | client | 在不進行渲染的情況下預熱快取 |
| `clear()` | client | 清除所有內容 |

直接寫入（`set`）與失效操作會取代進行中的讀取並發出取消訊號，因此較早請求的延遲回應無法覆寫較新的狀態。一般查詢與無限查詢會儲存各自獨立的快取項目，而用戶端的篩選方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）則會使用相同的 `QueryFilters` 同時比對兩者。

### 帳號與權限邊界 {#account-and-permission-boundaries}

在傳輸層完成任何權杖重新整理後，最終的 `401` 或 `403` 回應會清除該精確查詢鍵值對應的一般與無限查詢項目（包含保留的分頁與游標），並捨棄透過 `keepPreviousData` 顯示的任何副本。暫時性的連線中斷可以保留最後一次成功的回應繼續顯示，但一旦存取遭拒，後續的中斷將會使結果保持為空。

當伺服器在下一次讀取前推送存取權限已撤銷的事件時，請立即標記受影響的鍵值：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 會取消該鍵值的待處理讀取請求，使延遲的回應無法重新填入資料；在拒絕狀態快取期間，觀察者（observer）也會忽略 `initialData` 與 `placeholderData`，直到後續有成功的讀取或明確的寫入為止。

在現有傳輸連線上變更驗證憑證，仍不會自動分割 `QueryCache`。為防止在切換使用者或撤銷存取權限後出現前一個帳號或角色的快取讀取結果：

- 當快取檢視可能在身分變更後繼續存在時，請在查詢鍵值中包含作用中的帳號或權限範圍。
- 在跨越工作區或授權邊界時停用 `keepPreviousData`。
- 在登出或切換帳號時呼叫 `client.clear()`、建立新的 `NetronReactClient`，或使用新的 React `key` 重新掛載 `NetronProvider` / `MultiBackendProvider`。

若要以函式方式修補快取值，請先讀取再設定：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 篩選模式 {#filter-patterns}

用戶端的篩選方法接受一個 `QueryFilters` 物件——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 預設為前綴比對；若要精確比對，請加上 `exact: true`。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函式形式的 `predicate` 讓您可以依據存活時間、狀態或任何自訂條件進行失效處理。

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

結果中會公開 `isStale` —— 當 stale-while-revalidate 執行時，元件可以顯示低調的「更新中」指示器。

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
1. **取消（Cancel）**進行中的擷取請求，以避免競爭條件。
2. **建立快照（Snapshot）**以供回滾。
3. **樂觀寫入（Optimistic write）**以提供即時的 UI 回饋。
4. **錯誤時回滾（Rollback on error）** —— 還原快照。
5. **完成後失效（Invalidate on settled）** —— 與伺服器的真實狀態重新同步。

## 基於標籤的失效機制 {#tag-based-invalidation}

對於非 React 的 HTTP 用戶端，請將 `HttpCacheManager` 附加到 peer，並透過流暢的 `.cache({ tags })` 為呼叫加上標籤：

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

標籤可為任意字串 —— 常見模式如下：

- `user:<id>` —— 使單一使用者的查詢失效
- `tenant:<id>` —— 使單一租戶的查詢失效
- `entity:<type>` —— 使單一集合失效
- `feature:<flag>` —— 當旗標切換時使其失效

單一快取項目可以帶有多個標籤；只要其中任一個標籤失效，該項目就會被移除。`cache.invalidate()` 也接受鍵值的 `RegExp` 或 `'prefix*'` 字串，以進行基於模式的失效處理。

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

當使用者將游標懸停在連結上時，預先擷取目標頁面所需的資料，使目標畫面能夠立即渲染。

## 快取統計資料 {#cache-stats}

流暢介面的 `HttpCacheManager` 會公開命中／未命中統計資料：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可將其呈現於開發者工具或指標儀表板中。

## 與 React Query 的對等性 {#react-query-parity}

netron-react 的 QueryCache API 在高階設計上刻意與 TanStack Query 相容——如果您曾使用過 React Query，其心智模型可直接沿用。差異在於：

- 快取鍵值為 `[service, method, args]`，而非自由格式。
- 底層由 netron-browser 支援，而非原始的 fetch。
- 透過 `useService` / `useQuery` hooks 進行訂閱；介面形式相同。

## 最佳實踐 {#best-practices}

- 大多數讀取查詢設定 **`staleTime` ≥ 30 秒** —— 可省去不必要的重新擷取。
- 儀表板與管理介面設定 **`refetchOnWindowFocus: true`** —— 確保切回分頁後資料保持最新。
- 針對需要快速回饋的變更操作使用**樂觀更新** —— 但務必在完成後使其失效，以與伺服器真實狀態收斂一致。
- 在變更操作後**以合理範圍最廣的鍵值進行失效** —— 例如在建立使用者後使 `['users']` 失效，可同時涵蓋 `list`、`count` 與 `getUser` 的呼叫端。
- **非 React 用戶端請使用標籤** —— 相較於鍵值模式更易於推論與管理。
- **切勿快取變更類型的呼叫。** `delete` / `update` 絕不應該從快取讀取。

## 反模式 {#anti-patterns}

- **到處使用 `staleTime: 0`。** 這會失去快取的意義，導致每次掛載都重新擷取。
- **設定 `cacheTime: Infinity`。** 快取會無限制增長，且頁面重新載入後的首次呼叫本來就會是冷啟動。
- **從多個元件手動寫入快取。** 請改用失效機制；手動寫入容易導致狀態不一致。
- **快取分頁清單時未使用包含頁碼的鍵值。** `[users, list, {page: 1}]` 與 `[users, list, {page: 2}]` 必須是獨立的鍵值。
- **每次按鍵都觸發失效。** 請使用防抖（debounce）或移至 `onBlur` 時機點執行。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) —— 流暢介面的 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) —— `useQuery` / `useMutation`
- [多後端](./multi-backend.md) —— 跨後端共用快取
