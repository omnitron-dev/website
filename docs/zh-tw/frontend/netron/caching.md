---
sidebar_position: 6
id: "zh-tw/frontend/netron/caching"
slug: "/zh-tw/docs/frontend/netron/caching"
title: "快取"
description: "LRU 快取、stale-while-revalidate 與標籤失效機制。"
locale: "zh-tw"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# 快取 {#caching}

netron-browser 透過其**流暢 HTTP 介面**（`HttpCacheManager`）來快取 HTTP 回應；netron-react 則在其上疊加了一層具備 React 感知能力的查詢快取與訂閱機制。

## 兩層快取 {#two-cache-layers}

| 層級 | 使用時機 |
| ----- | ----------- |
| **netron-browser 流暢快取**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 用戶端 |
| **netron-react QueryCache** | React 應用程式 — 由 `useQuery` 使用 |

兩者共用相同的 TTL / stale-while-revalidate / 標籤失效語意。請擇一使用——切勿雙重快取。

> 流暢快取需在透過 `peer.queryFluentInterface(...)` 取得的服務上逐次呼叫（`.cache(...)`）選擇性啟用。基本的 `createClient()` / `HttpClient` 路徑**不會**進行快取——其 `http.caching` / `http.cacheTTL` 選項目前為無效狀態。

## netron-react QueryCache {#netron-react-querycache}

所有 `useQuery` / `useService(...).x.useQuery` 都會自動使用：

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| 選項 | 預設值 | 意義 |
| ------ | ------- | ------- |
| `staleTime` | `0` | 資料在 N 毫秒內維持新鮮；新鮮期間內訂閱不會重新擷取 |
| `cacheTime` | `5 * 60_000` | 在最後一個訂閱者卸載後 N 毫秒從快取中移除 |
| `refetchOnMount` | `true` | 當元件掛載並訂閱此鍵值時重新擷取 |
| `refetchOnWindowFocus` | `false` | 當分頁重新取得焦點時重新擷取 |
| `refetchOnReconnect` | `true` | 當 WS / 網路重新連線時重新擷取 |
| `refetchInterval` | `false` | 週期性重新擷取間隔（毫秒） |
| `enabled` | `true` | 設為 `false` 時略過查詢 |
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

參數採用深度相等比較——`{a:1, b:2}` 與 `{b:2, a:1}` 視為相符。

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

TanStack 風格的篩選方法位於 **client** 上；底層的讀寫方法則位於 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所屬物件 | 效果 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | 在不建立訂閱的情況下讀取快取資料 |
| `getQueryCache().set(key, data)` | cache | 直接寫入快取，並取代該鍵值進行中的讀取請求 |
| `getQueryCache().setError(key, error)` | cache | 在查詢項目上記錄明確的錯誤狀態 |
| `invalidateQueries(filters)` | client | 將符合條件的一般查詢與無限查詢標記為過時，同時保留快取數值可見；作用中的訂閱者會重新擷取（無限查詢會依序重新整理保留的分頁並一併提交） |
| `removeQueries(filters)` | client | 從快取中移除 |
| `cancelQueries(filters)` | client | 中止符合篩選條件的進行中查詢 |
| `prefetchQuery(key, fetcher)` | client | 在不進行渲染的情況下預熱快取 |
| `clear()` | client | 清除所有快取項目 |

直接寫入（`set`）與失效（invalidation）會取代進行中的讀取並發出取消訊號，以確保較早請求的延遲回應不會覆蓋較新的狀態。一般查詢與無限查詢會儲存於各自獨立的快取項目中，而用戶端的篩選方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）則會透過相同的 `QueryFilters` 同時比對兩者。

### 帳號與權限邊界 {#account-and-permission-boundaries}

變更現有傳輸連線上的驗證憑證並不會自動切分 `QueryCache`。為了避免在切換使用者或撤銷存取權限後出現其他帳號或角色的快取讀取資料：

- 當快取檢視可能在身分變更後繼續存在時，請將目前使用中的帳號或權限範圍包含在查詢鍵值中。
- 在跨越工作區或授權邊界時停用 `keepPreviousData`。
- 在登出或切換帳號時，呼叫 `client.clear()`、建構新的 `NetronReactClient`，或使用新的 React `key` 重新掛載 `NetronProvider` / `MultiBackendProvider`。

若要以函式式方式修補快取數值，請先讀取再設定：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 篩選模式 {#filter-patterns}

用戶端的篩選方法接收一個 `QueryFilters` 物件——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 預設採用前綴比對；若要精確比對，請加上 `exact: true`。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函式型的 `predicate` 形式可讓您依據存活時間、狀態或任何自訂條件使快取失效。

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

結果中會公開 `isStale`——元件可在 stale-while-revalidate 執行期間顯示低調的「更新中」指示器。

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
1. **取消**以避免與進行中的擷取發生競爭條件。
2. **建立快照**以便回滾。
3. **樂觀寫入**以提供即時的 UI 回饋。
4. **發生錯誤時回滾**——還原快照。
5. **完成後使快取失效**——與伺服器真實狀態重新同步。

## 標籤式失效機制 {#tag-based-invalidation}

對於非 React HTTP 用戶端，請將 `HttpCacheManager` 附加至 peer，並透過流暢介面 `.cache({ tags })` 為呼叫加上標籤：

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

標籤可為任意字串——常見模式如下：

- `user:<id>` — 使單一使用者的查詢失效
- `tenant:<id>` — 使單一租戶的查詢失效
- `entity:<type>` — 使單一集合失效
- `feature:<flag>` — 當旗標切換時使相關查詢失效

單一快取項目可帶有多個標籤；只要其中任一個標籤失效，該項目即會被移除。`cache.invalidate()` 亦接受鍵值的 `RegExp` 或 `'prefix*'` 字串以進行模式比對失效。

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

當使用者將滑鼠游標懸停於連結上時，預先擷取目標頁面的資料，使目標畫面能即時呈現。

## 快取統計資訊 {#cache-stats}

流暢介面的 `HttpCacheManager` 會公開命中／未命中統計資訊：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可在開發者工具或指標儀表板中呈現。

## React Query 相容性 {#react-query-parity}

netron-react 的 QueryCache API 在高階設計上刻意與 TanStack Query 相容——如果您曾使用過 React Query，心智模型可以無縫沿用。主要差異如下：

- 快取鍵值為 `[service, method, args]`，而非自由格式。
- 底層由 netron-browser 驅動，而非原生 fetch。
- 透過 `useService` / `useQuery` hooks 進行訂閱；回傳結構相同。

## 最佳實務 {#best-practices}

- **大多數讀取查詢設定 `staleTime` ≥ 30 秒**——可省去不必要的重新擷取。
- **儀表板與管理介面設定 `refetchOnWindowFocus: true`**——在切換回分頁後維持資料新鮮度。
- **對需要即時回饋的變更操作使用樂觀更新**——但務必在完成後使快取失效，以收斂至伺服器真實狀態。
- **變更後以合理範圍內最寬廣的鍵值使快取失效**——建立使用者後使 `['users']` 失效，可一併涵蓋 `list` + `count` + `getUser` 的呼叫端。
- **非 React 用戶端請使用標籤**——比鍵值模式更容易推理解釋。
- **切勿快取具變更性質的呼叫。** `delete` / `update` 絕不應從快取讀取資料。

## 反模式 {#anti-patterns}

- **所有地方都設定 `staleTime: 0`。** 這會使快取失去意義；每次掛載都會重新擷取。
- **`cacheTime: Infinity`。** 快取會無限制增長；頁面重新載入後的首次呼叫本來就會是冷啟動。
- **從多個元件手動寫入快取。** 請改用失效機制；手動寫入容易造成資料不一致。
- **快取分頁列表卻未使用具分頁感知的鍵值。** `[users, list, {page: 1}]` 與 `[users, list, {page: 2}]` 必須是各自獨立的鍵值。
- **每次按鍵輸入後就使快取失效。** 請進行防抖處理或改移至 `onBlur`。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多後端](./multi-backend.md) — 跨後端共用快取
