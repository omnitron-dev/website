---
sidebar_position: 6
id: "zh-tw/frontend/netron/caching"
slug: "/zh-tw/docs/frontend/netron/caching"
title: "快取"
description: "LRU 快取、stale-while-revalidate、標籤失效。"
locale: "zh-tw"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# 快取 {#caching}

netron-browser 透過其**流暢 HTTP 介面**（`HttpCacheManager`）快取 HTTP 回應；netron-react 則在其上層疊加具備 React 感知訂閱機制的查詢快取。

## 兩層快取 {#two-cache-layers}

| 層級 | 使用時機 |
| ----- | ----------- |
| **netron-browser 流暢快取**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 客戶端 |
| **netron-react QueryCache** | React 應用程式 — 由 `useQuery` 使用 |

兩者共用相同的 TTL / stale-while-revalidate / 標籤失效語意。擇一使用即可 — 請勿雙重快取。

> 流暢快取是在透過 `peer.queryFluentInterface(...)` 取得的服務上逐次呼叫選擇性啟用（`.cache(...)`）的。
> 基本的 `createClient()` / `HttpClient` 路徑**不會**快取 — 其 `http.caching` / `http.cacheTTL` 選項目前沒有作用。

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
| `staleTime` | `0` | 資料在 N 毫秒內維持新鮮；在新鮮期間訂閱不會重新擷取 |
| `cacheTime` | `5 * 60_000` | 在最後一個訂閱者卸載後 N 毫秒從快取中移除 |
| `refetchOnMount` | `true` | 當元件掛載並訂閱此鍵值時重新擷取 |
| `refetchOnWindowFocus` | `false` | 當分頁重新取得焦點時重新擷取 |
| `refetchOnReconnect` | `true` | 當 WS / 網路重新連線時重新擷取 |
| `refetchInterval` | `false` | 以毫秒為單位的定期重新擷取 |
| `enabled` | `true` | 為 `false` 時略過查詢 |
| `placeholderData` | — | 首次擷取前的初始值 |
| `select` | — | 針對個別訂閱轉換 `data` |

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

參數會進行深度相等比較 — `{a:1, b:2}` 與 `{b:2, a:1}` 視為相符。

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
| `getQueryCache().get(key)` | cache | 在不訂閱的情況下讀取快取資料 |
| `getQueryCache().set(key, data)` | cache | 直接寫入快取 |
| `invalidateQueries(filters)` | client | 標記為過時 → 訂閱者重新擷取 |
| `removeQueries(filters)` | client | 從快取中移除 |
| `cancelQueries(filters)` | client | 中止符合篩選條件的進行中查詢 |
| `prefetchQuery(key, fetcher)` | client | 在不渲染的情況下預熱快取 |
| `clear()` | client | 清除所有快取 |

若要以函式方式修補快取值，請先讀取再設定：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 篩選模式 {#filter-patterns}

client 的篩選方法接受一個 `QueryFilters` 物件 — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。
`queryKey` 預設為前綴比對；若要精確比對，請加上 `exact: true`。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函式形式的 `predicate` 讓你能夠依據存在時間、狀態或任何自訂條件進行失效處理。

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

結果中會公開 `isStale` — 元件可以在執行 stale-while-revalidate 時顯示低調的「重新整理中」指示器。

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
1. **取消**以避免與進行中的擷取產生競爭條件。
2. **快照**以便回滾。
3. **樂觀寫入**以提供即時的 UI 回饋。
4. **發生錯誤時回滾** — 還原快照。
5. **完成後失效** — 與伺服器的真實狀態重新同步。

## 基於標籤的失效 {#tag-based-invalidation}

對於非 React 的 HTTP 客戶端，可將 `HttpCacheManager` 附加至 peer，並透過流暢介面的 `.cache({ tags })` 為呼叫加上標籤：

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

標籤可以是任意字串 — 常見模式如下：

- `user:<id>` — 使單一使用者的查詢失效
- `tenant:<id>` — 使單一租戶的查詢失效
- `entity:<type>` — 使單一集合失效
- `feature:<flag>` — 當旗標切換時使之失效

單一快取項目可以帶有多個標籤；只要其中任何一個標籤失效，該項目就會被移除。`cache.invalidate()` 也接受鍵值的 `RegExp` 或 `'prefix*'` 字串，以進行基於模式的失效處理。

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

當使用者將滑鼠游標停留在連結上時，預先擷取目標資料，讓目標頁面能即時渲染。

## 快取統計 {#cache-stats}

流暢介面的 `HttpCacheManager` 會公開命中／未命中統計資訊：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可在開發者工具或指標儀表板中呈現。

## 與 React Query 的對等性 {#react-query-parity}

netron-react 的 QueryCache API 在高階設計上刻意與 TanStack Query 相容 — 如果你曾使用過 React Query，心智模型可以直接沿用。差異在於：

- 快取鍵值為 `[service, method, args]`，而非自由格式。
- 底層由 netron-browser 支援，而非原生的 fetch。
- 透過 `useService` / `useQuery` hook 進行訂閱；形狀相同。

## 最佳實踐 {#best-practices}

- 大多數讀取查詢設定 **`staleTime` ≥ 30 s** — 可省去不必要的重新擷取。
- 儀表板與管理介面設定 **`refetchOnWindowFocus: true`** — 在切換回分頁後保持資料新鮮。
- 需要快速回饋的變更操作使用**樂觀更新** — 但務必在完成後使其失效，以與伺服器的真實狀態收斂一致。
- 變更操作後**以合理的最大範圍鍵值進行失效** — 在建立使用者後使 `['users']` 失效，可同時涵蓋 `list` + `count` + `getUser` 的呼叫端。
- **非 React 客戶端使用標籤** — 比鍵值模式更容易推理解釋。
- **不要快取變更類型的呼叫。** `delete` / `update` 絕不應從快取中讀取。

## 反模式 {#anti-patterns}

- **到處都設定 `staleTime: 0`。** 這會失去快取的意義；每次掛載都會重新擷取。
- **`cacheTime: Infinity`。** 快取會無限增長；況且重新載入頁面後的第一次呼叫本來就會是冷啟動。
- **從多個元件手動寫入快取。** 請改用失效機制；手動寫入容易導致資料偏移不一致。
- **快取分頁列表卻未使用感知頁碼的鍵值。** `[users, list, {page: 1}]` 與 `[users, list, {page: 2}]` 必須是各自獨立的鍵值。
- **每次按鍵輸入都進行失效處理。** 請進行防抖處理，或移至 `onBlur` 時執行。

## 延伸閱讀 {#see-also}

- [瀏覽器客戶端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢介面的 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多後端架構](./multi-backend.md) — 跨後端共用快取
