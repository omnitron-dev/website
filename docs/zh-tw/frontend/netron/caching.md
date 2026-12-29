---
sidebar_position: 6
id: "zh-tw/frontend/netron/caching"
slug: "/zh-tw/docs/frontend/netron/caching"
title: "快取機制"
description: "LRU 快取、stale-while-revalidate、標籤失效機制。"
locale: "zh-tw"
canonicalId: "frontend/netron/caching"
canonicalSha256: "513a04dacbd1db8d"
---

# 快取機制 {#caching}

netron-browser 透過其**流暢式 HTTP 介面（fluent HTTP interface）**（`HttpCacheManager`）來快取 HTTP 回應；netron-react 則在其上疊加了一層具備 React 感知訂閱能力的查詢快取。

## 兩層快取架構 {#two-cache-layers}

| 層級 | 使用時機 |
| ----- | ----------- |
| **netron-browser 流暢式快取**（`HttpCacheManager`） | 原生 JS / Web Workers / 非 React 的 HTTP 用戶端 |
| **netron-react QueryCache** | React 應用程式 — 由 `useQuery` 使用 |

兩者共用相同的 TTL / stale-while-revalidate / 標籤失效（tag invalidation）語意。請擇一使用，切勿雙重快取。

> 流暢式快取在透過 `peer.queryFluentInterface(...)` 取得的服務上採用每次呼叫選擇性啟用（`.cache(...)`）。基本的 `createClient()` / `HttpClient` 路徑**不會**進行快取——其 `http.caching` / `http.cacheTTL` 選項目前不會生效。

## netron-react 的 QueryCache {#netron-react-querycache}

由每一個 `useQuery` / `useService(...).x.useQuery` 自動使用：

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
| `staleTime` | `0` | 資料維持新鮮的毫秒數；在新鮮期間內，訂閱時不會重新擷取 |
| `cacheTime` | `5 * 60_000` | 最後一個訂閱者卸載（unmount）經過 N 毫秒後從快取中移除 |
| `refetchOnMount` | `true` | 當元件掛載並訂閱此鍵時重新擷取 |
| `refetchOnWindowFocus` | `true` | 當分頁重新取得焦點時重新擷取 |
| `refetchOnReconnect` | `true` | 當 WS / 網路重新連線時重新擷取 |
| `refetchInterval` | `false` | 以毫秒為單位的週期性重新擷取（在觀察者之間為每個 `(cache, delay, queryKey)` 共用單一計時器；會略過執行中 / 排隊中 / 退避（backoff）的計時週期，以及無效或 `> 2_147_483_647` 毫秒的值） |
| `refetchIntervalInBackground` | `false` | 當分頁處於隱藏狀態（`document.hidden`）時仍繼續執行週期輪詢 |
| `enabled` | `true` | 當設為 `false` 時略過查詢 |
| `placeholderData` | — | 首次擷取前的初始值 |
| `select` | — | 針對每個訂閱轉換 `data` |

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

參數會進行深度相等比較（deep-equal）——`{a:1, b:2}` 與 `{b:2, a:1}` 會視為相符。底層的鍵比對與批次處理輔助函式（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）也可直接從 `@omnitron-dev/netron-react/cache` 匯入。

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

TanStack 風格的篩選方法位於**用戶端（client）**上；底層的讀寫方法則位於 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所在位置 | 效果 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | 快取 | 在不訂閱的情況下讀取快取資料 |
| `getQueryCache().set(key, data)` | 快取 | 直接寫入快取並取代該鍵正在執行的讀取 |
| `getQueryCache().setError(key, error)` | 快取 | 在查詢項目上記錄明確的錯誤狀態 |
| `getQueryCache().getReadStats()` | 快取 | 彙總讀取准入計數器（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）——不包含鍵、使用者或酬載 |
| `invalidateQueries(filters)` | 用戶端 | 將符合條件的一般查詢與無限查詢標記為過期（stale），同時保留可見的快取值；作用中的訂閱者會重新擷取（無限查詢會依序重新整理保留的頁面並一併提交） |
| `removeQueries(filters)` | 用戶端 | 從快取中移除 |
| `cancelQueries(filters)` | 用戶端 | 中止符合篩選條件的執行中查詢 |
| `prefetchQuery(key, (signal) => ..., opts?)` | 用戶端 | 在不渲染的情況下預熱快取；即使佇列已滿也會加入已在等待中的讀取，否則在飽和時略過且不配置快取狀態 |
| `resetQueryScope()` | 用戶端 | 遞增查詢範圍修訂版號（`getQueryScopeRevision()`）、清除查詢與變更（mutation）快取並通知 provider |
| `clear()` | 用戶端 | 清除所有內容 |

直接寫入（`set`）與失效操作會取代正在執行的讀取並發出取消訊號，使較早請求的延遲回應無法覆蓋較新的狀態。一般查詢與無限查詢會儲存為各自獨立的快取項目，而用戶端篩選方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）則使用相同的 `QueryFilters` 同時比對兩者。

### 帳號與權限邊界 {#account-and-permission-boundaries}

在傳輸層完成任何權杖重新整理（token refresh）後，最終的 `401` 或 `403` 會清除該精確查詢鍵對應的一般與無限項目（包括保留的頁面與游標），並捨棄任何透過 `keepPreviousData` 顯示的複本。暫時性的服務中斷可能會讓最後一次成功的回應維持可見，然而一旦存取遭到拒絕，後續的中斷就會使結果保持為空。

當伺服器在下一次讀取前推送存取權限撤銷事件時，請立即標記受影響的鍵：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 會取消該鍵的待處理讀取，使延遲回應無法重新填入資料；在拒絕狀態快取期間，觀察者會忽略 `initialData` 與 `placeholderData`，直到後續發生成功的讀取或明確寫入為止。

從 Omnitron 0.4.42 起，`NetronReactClient` 會透過 `watchAuthScope` 自動監看其設定的 `AuthenticationClient`（使用 `WeakRef` 以避免用戶端被保留在記憶體中），並在驗證範圍（使用者 ID、工作階段 ID、角色、權限、範圍、權杖類型/簽發者/受眾、不透明權杖或非空的中繼資料內容）變更時重設查詢與變更快取。保留相同已驗證範圍的常規權杖重新整理則會維持快取完整。

當您的應用程式切換驗證權杖本身以外的授權邊界時（例如作用中的工作區、租戶或組織），請在不中斷傳輸連線的情況下明確重設快取範圍：

- 在單一後端的 `NetronReactClient` 上呼叫 `client.resetQueryScope()`（`<NetronProvider>` 會以 `getQueryScopeRevision()` 作為其上下文子樹的 key，讓觀察者能乾淨地重新掛載，同時讓傳輸所有權維持在該 keyed 邊界之外）。
- 將不透明的 `cacheScope` prop（租戶/組織/權限的修訂版號，絕對不要是權杖）傳遞給 `<MultiBackendProvider cacheScope={scopeRevision}>`。
- 在查詢鍵中包含作用中的工作區或租戶，並在跨越授權邊界時停用 `keepPreviousData`。
- 針對必須在 `pagehide`、分頁隱藏或視窗失焦時同步撤回的檢視，請使用 [`useSensitiveQuery`](./react.md#usesensitivequery)。敏感變體位於與一般 `useQuery` 項目隔離的私有快取命名空間中（且會從 `dehydrate()` 中排除），在最後一個觀察者卸載時立即過期，並且仍會被公開的 `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll` 以及 401/403 存取拒絕撤銷。

### 有界共享讀取與取消機制 {#bounded-shared-reads-and-cancellation}

每個 `QueryCache` 都會在查詢鍵合併（coalescing）之後、RPC 分派之前強制執行各自快取的 `QueryScheduler`。請透過 `NetronReactClient` 上的 `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）或 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` 設定限制：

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

無效的限制值會擲出 `RangeError`。超出 FIFO 佇列的不同讀取會以 `QueryCapacityError`（`retryable === false`）拒絕，而重試則會持有相同的准入插槽（admission slot）。`QueryCache` 也會將主動啟用的讀取者與被動監聽器分開追蹤：當最後一個啟用的觀察者卸載或停用時，未保留的背景讀取會在一個微任務（microtask）後中止（以相容 React StrictMode 及同級元件的重新訂閱）。明確的 `refetch()`、`prefetchQuery()` 與 `suspense: true` 擷取則會在卸載期間維持保留狀態。

若要以函式方式修補快取值，請先讀取再設定：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 篩選模式 {#filter-patterns}

用戶端的篩選方法接受 `QueryFilters` 物件——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 預設為前綴比對；若要精確比對，請加上 `exact: true`。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函式形式的 `predicate` 讓您可以依據存在時間、狀態或任何自訂條件進行失效處理。

## 過期時重新驗證（Stale-while-revalidate） {#stale-while-revalidate}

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

結果中會公開 `isStale`——元件可以在 stale-while-revalidate 執行期間顯示低調的「重新整理中」指示器。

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

模式步驟：
1. **取消（Cancel）**以避免與執行中的擷取發生競爭條件（race condition）。
2. **快照（Snapshot）**以便復原（rollback）。
3. **樂觀寫入（Optimistic write）**以提供即時的 UI 回饋。
4. **錯誤時復原（Rollback on error）**——還原快照。
5. **完成時失效（Invalidate on settled）**——與伺服器的真實狀態重新同步。

## 基於標籤的失效機制 {#tag-based-invalidation}

針對非 React 的 HTTP 用戶端，請將 `HttpCacheManager` 附加至 peer，並透過流暢式的 `.cache({ tags })` 為呼叫加上標籤：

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

標籤為任意字串——常見模式如下：

- `user:<id>` — 使單一使用者的查詢失效
- `tenant:<id>` — 使單一租戶的查詢失效
- `entity:<type>` — 使單一集合失效
- `feature:<flag>` — 當功能旗標（flag）切換時失效

單一快取項目可以帶有多個標籤；只要使其中任一標籤失效，便會移除該項目並中斷任何相符的執行中待處理讀取。`cache.invalidate()` 也接受鍵的 `RegExp` 或 `'prefix*'` 字串以進行基於模式的失效處理。

`HttpCacheManager` 亦公開了一個在 `clear()` 時輪替的 `scope` 物件（藉以撤銷執行中的填入操作並重設去重複範圍）、用於合併共用相符快取原則與已排序標籤的並行快取未命中之 `getShared(key, fetcher, options, onEntry?, signal?)`，以及結合 `maxEntries` + `maxSizeBytes` 的寫入順序驅逐機制（超過大小限制的項目會略過儲存，並清除該鍵上任何較舊的值而不驅逐無關項目）。在 `QueryBuilder` 中，`.dedupe(intentId)` 會將執行中的去重複範圍限定為 `(transport, cacheManager.scope, service, method, intent, optimistic)`（樂觀寫入僅在明確指定 `.dedupe(intentId)` 時才會去重複），`.optimistic()` 與 `.background()` 無法同時使用，而 `.invalidateOn(tags)` 會在成功時於原始 `cacheManager.scope` 內將標籤失效一次。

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

當使用者將游標懸停於連結上時，預先擷取目標的資料，使目標頁面能立即渲染。`fetcher` 會接收一個 `AbortSignal`；即使讀取佇列已滿，`prefetchQuery` 仍會加入相同鍵已在等待中的讀取，否則在容量飽和時會略過且不配置快取狀態（並遞增 `getReadStats().rejected`）。

## 快取統計資訊 {#cache-stats}

流暢式的 `HttpCacheManager` 會公開命中／未命中統計資訊：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可呈現於開發者工具或指標儀表板中。

## 與 React Query 的對齊性 {#react-query-parity}

netron-react 的 QueryCache API 在高階設計上刻意與 TanStack Query 相容——若您使用過 React Query，心智模型可以無縫延續。差異之處在於：

- 快取鍵為 `[service, method, args]`，而非自由格式。
- 底層由 netron-browser 驅動，而非原生的 fetch。
- 透過 `useService` / `useQuery` hooks 訂閱；形狀相同。

## 最佳實務 {#best-practices}

- 大多數讀取查詢設定 **`staleTime` ≥ 30 秒**——可省去不必要的重新擷取。
- 儀表板與管理介面設定 **`refetchOnWindowFocus: true`**——確保切回分頁後資料保持最新。
- 針對需要即時回饋的變更操作使用**樂觀更新**——但務必在完成時使其失效，以與伺服器真實狀態收斂一致。
- 在變更操作後**依合理的最廣鍵進行失效**——建立使用者後使 `['users']` 失效，可一併涵蓋 `list` + `count` + `getUser` 的呼叫端。
- **非 React 用戶端請使用標籤**——比鍵模式更容易推論與管理。
- **切勿快取變更呼叫。**`delete` / `update` 絕不應從快取讀取。

## 反模式 {#anti-patterns}

- **到處都設定 `staleTime: 0`。** 這會失去快取的意義；每次掛載都會重新擷取。
- **設定 `cacheTime: Infinity`。** 快取會無限制成長；頁面重新載入後的第一次呼叫本來就是冷啟動。
- **從多個元件手動寫入快取。** 請改用失效機制；手動寫入容易導致資料偏移不一致。
- **快取分頁清單卻未使用感知頁碼的鍵。** `[users, list, {page: 1}]` 與 `[users, list, {page: 2}]` 必須是獨立的鍵。
- **每次按鍵輸入後就立即失效。** 請進行防抖（debounce）處理，或移至 `onBlur` 時執行。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多後端](./multi-backend.md) — 跨後端的共用快取
