---
sidebar_position: 6
id: "zh-tw/frontend/netron/caching"
slug: "/zh-tw/docs/frontend/netron/caching"
title: "快取"
description: "LRU 快取、過期重新驗證（stale-while-revalidate）與標籤失效機制。"
locale: "zh-tw"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# 快取 {#caching}

netron-browser 透過其**流暢式 HTTP 介面（fluent HTTP interface）**（`HttpCacheManager`）快取 HTTP 回應；netron-react 則在其上疊加具備 React 感知訂閱機制的查詢快取。

## 兩層快取架構 {#two-cache-layers}

| 層級 | 適用情境 |
| ----- | ----------- |
| **netron-browser 流暢式快取**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 用戶端 |
| **netron-react QueryCache** | React 應用程式 — 由 `useQuery` 使用 |

兩者共用相同的 TTL / 過期重新驗證（stale-while-revalidate）/ 標籤失效語意。請擇一使用 — 不要雙重快取。

> 流暢式快取是透過 `peer.queryFluentInterface(...)` 取得的服務上，於每次呼叫時選擇性啟用的（`.cache(...)`）。基本的 `createClient()` / `HttpClient` 路徑**不會**進行快取（`NetronClientOptions.http` 沒有任何快取選項；僅多後端 `HttpBackendOptions` 保留了無作用的舊版 `caching`/`cacheTTL`/`batching` 欄位）。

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
| `staleTime` | `0` | 資料在 N 毫秒內維持新鮮狀態；在新鮮期間掛載或訂閱時不會重新擷取 |
| `cacheTime` | `5 * 60_000` | 在最後一個訂閱者卸載 N 毫秒後從快取中移除 |
| `refetchOnWindowFocus` | `true` | 當分頁重新取得焦點時重新擷取 |
| `refetchOnReconnect` | `true` | 當 WS / 網路重新連線時重新擷取 |
| `refetchInterval` | `false` | 定期重新擷取的間隔毫秒數（同一個 `(cache, delay, queryKey)` 在所有觀察者間共用單一計時器；會略過進行中、排隊中、退避（backoff）的週期，以及無效或 `> 2_147_483_647` 毫秒的值） |
| `refetchIntervalInBackground` | `false` | 在分頁隱藏時（`document.hidden`）仍繼續週期性輪詢 |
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

引數會以深度相等（deep-equal）比較 — `{a:1, b:2}` 與 `{b:2, a:1}` 視為相符。底層鍵值比對與批次處理輔助函式（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）也可直接從 `@omnitron-dev/netron-react/cache` 匯入。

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

TanStack 風格的篩選方法位於**用戶端（client）**上；底層的讀寫方法則位於 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所屬物件 | 效果 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | 在不建立訂閱的情況下讀取快取資料 |
| `getQueryCache().set(key, data)` | cache | 直接寫入快取並取代該鍵值進行中的讀取 |
| `getQueryCache().setError(key, error)` | cache | 在查詢項目上記錄明確的錯誤狀態 |
| `getQueryCache().getReadStats()` | cache | 彙總讀取准入計數器（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）— 不包含鍵值、使用者或承載資料 |
| `invalidateQueries(filters)` | client | 將符合條件的一般與無限查詢標記為過期，同時保持快取值可見；活躍的訂閱者會重新擷取（無限查詢會依序重新整理保留的分頁並一同提交） |
| `removeQueries(filters)` | client | 從快取中移除 |
| `cancelQueries(filters)` | client | 中止符合篩選條件的進行中查詢 |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | 在不進行渲染的情況下預熱快取；即使佇列已滿仍會加入已等待中的讀取，否則在容量飽和時直接略過而不配置快取狀態 |
| `resetQueryScope()` | client | 遞增查詢範疇修訂版（`getQueryScopeRevision()`）、清除查詢與變更快取並通知提供者（provider） |
| `clear()` | client | 清除所有內容 |

直接寫入（`set`）與失效操作會取代進行中的讀取並發出取消訊號，因此較早請求的延遲回應無法覆寫較新的狀態。每個查詢快照都會追蹤 `QueryRead`（`lastReadRevision: number` 與 `isReadConfirmed: boolean`）：`lastReadRevision` 會在所有觀察者間每次被接受的快取讀取時單調遞增一次，而本機寫入（`set`/`update`）、`invalidate`、`setError`、重試退避（`onBackoff`）與 SSR 水合（hydration）會將 `isReadConfirmed` 重設為 `false`，但不會回滾 `lastReadRevision`。若在保有殘留資料且已記錄錯誤的情況下重新掛載，會顯示 `'error'` 狀態而非隱藏失敗的背景讀取。一般查詢與無限查詢會儲存各自獨立的快取項目，而用戶端篩選方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）則使用相同的 `QueryFilters` 同時比對兩者。

### 帳戶與權限邊界 {#account-and-permission-boundaries}

在傳輸層完成任何權杖重新整理（token refresh）後，最終的 `401` 或 `403` 會清除該精確查詢鍵值對應的一般與無限查詢項目（包含保留的分頁與游標），並捨棄透過 `keepPreviousData` 顯示的任何複本。短暫的中斷可能會保留上一次成功的回應，但一旦存取遭到拒絕，後續的中斷就會使結果維持空白。

當伺服器在下一次讀取之前推送存取已撤銷的事件時，請立即標記受影響的鍵值：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 會取消該鍵值等待中的讀取，使延遲的回應無法重新填入快取；而且在存取拒絕仍處於快取狀態期間，觀察者會忽略 `initialData` 與 `placeholderData`，直到後續發生成功的讀取或明確寫入為止。

從 Omnitron 0.4.42 起，`NetronReactClient` 會透過 `watchAuthScope` 自動監看其設定的 `AuthenticationClient`（使用 `WeakRef` 以避免用戶端被持續保留在記憶體中），並在驗證範疇（使用者 ID、工作階段 ID、角色、權限、範疇、權杖類型/核發者/受眾、不透明權杖或非空上下文中繼資料）變更時重設查詢與變更快取。保留相同已驗證範疇的一般權杖重新整理則會維持快取完整不變。

當您的應用程式切換驗證權杖本身之外的授權邊界時（例如目前的工作區、租戶或組織），請在不中斷傳輸連線的情況下明確重設快取範疇：

- 在單一後端的 `NetronReactClient` 上呼叫 `client.resetQueryScope()`（`<NetronProvider>` 會以 `getQueryScopeRevision()` 作為其上下文子樹的 key，讓觀察者乾淨地重新掛載，同時將傳輸層所有權保留在 keyed 邊界之外）。
- 將不透明的 `cacheScope` prop（租戶/組織/權限的修訂版本，絕不能是權杖）傳遞給 `<MultiBackendProvider cacheScope={scopeRevision}>`。
- 在查詢鍵值中包含目前的工作區或租戶，並在跨越授權邊界時停用 `keepPreviousData`。
- 對於必須在 `pagehide`、分頁隱藏或視窗失焦時同步撤回的檢視，請使用 [`useSensitiveQuery`](./react.md#usesensitivequery)。敏感型變體位於與一般 `useQuery` 項目隔離的私有快取命名空間中（且排除於 `dehydrate()` 之外），會在最後一個觀察者卸載時立即過期，並且仍會受公開的 `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll` 及 401/403 存取拒絕撤銷。

### 受限的共享讀取與取消機制 {#bounded-shared-reads-and-cancellation}

每個 `QueryCache` 都會在查詢鍵值合併（coalescing）之後、RPC 分派之前，強制套用每個快取專屬的 `QueryScheduler`。可透過 `NetronReactClient` 上的 `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）或 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` 進行設定：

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

無效的限制值會擲出 `RangeError`。超出 FIFO 佇列上限的不同讀取會以 `QueryCapacityError`（`retryable === false`）拒絕，而重試則會保有原本的准入插槽（admission slot）。`QueryCache` 也會將活躍的已啟用讀取者與被動監聽者分開追蹤：當最後一個已啟用的觀察者卸載或停用時，未保留的背景讀取會在一個微任務（microtask）後中止（藉此保留 React StrictMode 與同層級元件重新訂閱的行為）。明確呼叫的 `refetch()`、`prefetchQuery()` 以及 `suspense: true` 的擷取則會在卸載後持續保留。

若要直接讀取或以函式方式修補快取值，請使用 `client.getQueryData(queryKey)` 與 `client.setQueryData(queryKey, updater)`（後者會向活躍的觀察者發出 `'queryUpdated'` 事件）：

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### 篩選器模式 {#filter-patterns}

用戶端的篩選方法接受一個 `QueryFilters` 物件 — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 預設為前綴比對；加上 `exact: true` 則改為精確比對。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函式形式的 `predicate` 讓您可以依據存活時間、狀態或任何自訂條件進行失效處理。

## 過期重新驗證（Stale-while-revalidate） {#stale-while-revalidate}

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

回傳結果中會公開 `isStale` — 元件可以在過期重新驗證執行期間顯示低調的「重新整理中」指示器。

## 樂觀更新 {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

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

運作模式：
1. **取消（Cancel）**：避免與進行中的擷取發生競態條件。
2. **快照（Snapshot）**：保存狀態以便回滾。
3. **樂觀寫入（Optimistic write）**：提供即時的 UI 回饋。
4. **錯誤時回滾（Rollback on error）**：還原快照。
5. **完成時失效（Invalidate on settled）**：與伺服器端的真實狀態重新同步。

## 標籤式失效機制 {#tag-based-invalidation}

對於非 React HTTP 用戶端，請將 `HttpCacheManager` 附加至對等端（peer），並透過流暢式介面 `.cache({ tags })` 為呼叫加上標籤：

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
  .getUser('u_42');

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
- `feature:<flag>` — 當功能旗標切換時使其失效

單一快取項目可以攜帶多個標籤；使其中任何一個標籤失效都會移除該項目，並解除任何相符之進行中等待讀取的關聯。`cache.invalidate()` 也接受鍵值 `RegExp` 或 `'prefix*'` 字串以進行模式比對失效。

`HttpCacheManager` 亦公開了一個會在 `clear()` 時輪替的 `scope` 物件（用以撤銷進行中的填入並重設去重複範疇）、`getShared(key, fetcher, options, onEntry?, signal?)`（用以合併共用相符快取策略與已排序標籤的並行快取未命中），以及結合 `maxEntries` + `maxSizeBytes` 的寫入順序驅逐機制（過大的項目會繞過儲存空間並清除該鍵值上的任何舊值，且不會驅逐不相關的項目）。在 `QueryBuilder` 中，`.dedupe(intentId)` 會將進行中的去重複範圍限定為 `(transport, cacheManager.scope, service, method, intent, optimistic)`（樂觀寫入只有在明確呼叫 `.dedupe(intentId)` 時才會去重複），`.optimistic()` 與 `.background()` 無法同時並用，而 `.invalidateOn(tags)` 會在成功時於原始 `cacheManager.scope` 內將標籤失效一次。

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

當使用者將滑鼠懸停在連結上時，預先擷取目標頁面的資料，讓目標畫面能立即渲染。`fetcher` 會接收一個 `AbortSignal`；即使讀取佇列已滿，`prefetchQuery` 仍會加入相同鍵值已等待中的讀取，否則在容量飽和時直接略過而不配置快取狀態（同時遞增 `getReadStats().rejected`）。

## 快取統計資訊 {#cache-stats}

流暢式 `HttpCacheManager` 會公開命中/未命中（hit/miss）統計資訊：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可於開發者工具或指標儀表板中呈現。

## 與 React Query 的相容性 {#react-query-parity}

netron-react 的 QueryCache API 在高階設計上有意與 TanStack Query 相容 — 如果您曾使用過 React Query，其心智模型可直接延續。差異之處在於：

- 快取鍵值為 `[service, method, args]`，而非自由格式。
- 底層由 netron-browser 驅動，而非原生的 fetch。
- 透過 `useService` / `useQuery` hook 進行訂閱；回傳結構相同。

## 最佳實踐 {#best-practices}

- **大多數讀取查詢設定 `staleTime` ≥ 30 秒** — 可省去不必要的重新擷取。
- **儀表板與管理介面設定 `refetchOnWindowFocus: true`** — 在切回分頁後維持資料新鮮。
- **需要即時回饋的變更操作採用樂觀更新** — 但務必在完成時執行失效，以收斂至伺服器端的真實狀態。
- **變更操作後使用合理的最大範圍鍵值進行失效** — 例如在建立使用者後使 `['users']` 失效，即可同時涵蓋 `list`、`count` 與 `getUser` 的呼叫端。
- **非 React 用戶端使用標籤（tags）** — 相較於鍵值模式，標籤更容易推論與維護。
- **不要快取變更型呼叫。**`delete` / `update` 絕不應該從快取讀取資料。

## 反模式 {#anti-patterns}

- **到處設定 `staleTime: 0`。** 這會使快取失去意義；每次掛載都會重新擷取。
- **`cacheTime: Infinity`。** 快取會無限制增長；而且頁面重新載入後的首次呼叫仍會是冷快取。
- **從多個元件手動寫入快取。** 請改用失效機制；手動寫入容易導致資料不一致。
- **快取分頁清單時未包含分頁資訊鍵值。** `[users, list, {page: 1}]` 與 `[users, list, {page: 2}]` 必須是不同的鍵值。
- **在每次按鍵輸入後立即使其失效。** 請進行防抖（debounce）處理或改移至 `onBlur` 事件。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流式介面的 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多後端](./multi-backend.md) — 跨後端共用快取
