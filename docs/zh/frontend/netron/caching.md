---
sidebar_position: 6
id: "zh/frontend/netron/caching"
slug: "/zh/docs/frontend/netron/caching"
title: "缓存"
description: "LRU 缓存、过时重验证（stale-while-revalidate）与标签失效机制。"
locale: "zh"
canonicalId: "frontend/netron/caching"
canonicalSha256: "40adc27c19c96b56"
---

# 缓存 {#caching}

netron-browser 通过其**流式 HTTP 接口**（`HttpCacheManager`）缓存 HTTP 响应；netron-react 则在其上叠加了一层具备 React 感知订阅机制的查询缓存。

## 两层缓存 {#two-cache-layers}

| 层级 | 适用场景 |
| ----- | ----------- |
| **netron-browser 流式缓存**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 客户端 |
| **netron-react QueryCache** | React 应用 — 由 `useQuery` 使用 |

两层共享相同的 TTL / stale-while-revalidate / 标签失效语义。请择一使用，切勿双重缓存。

> 流式缓存是在通过 `peer.queryFluentInterface(...)` 获取的服务上按次调用显式启用的（`.cache(...)`）。基础的 `createClient()` / `HttpClient` 路径**不会**进行缓存（`NetronClientOptions.http` 不包含任何缓存选项；仅多后端 `HttpBackendOptions` 保留了不起作用的旧版 `caching`/`cacheTTL`/`batching` 字段）。

## netron-react 的 QueryCache {#netron-react-querycache}

每个 `useQuery` / `useService(...).x.useQuery` 都会自动使用该缓存：

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| 选项 | 默认值 | 含义 |
| ------ | ------- | ------- |
| `staleTime` | `0` | 数据保持新鲜的毫秒数；在新鲜期内，组件挂载或订阅时不会重新获取 |
| `cacheTime` | `5 * 60_000` | 最后一个订阅者卸载 N 毫秒后从缓存中清除 |
| `refetchOnWindowFocus` | `true` | 标签页重新获得焦点时重新获取 |
| `refetchOnReconnect` | `true` | WS / 网络重连时重新获取 |
| `refetchInterval` | `false` | 周期性重新获取间隔（毫秒）（同一 `(cache, delay, queryKey)` 在多个观察者之间共享同一个定时器；会跳过正在进行、排队中或退避期间的周期，以及无效或 `> 2_147_483_647` ms 的值） |
| `refetchIntervalInBackground` | `false` | 当标签页处于隐藏状态（`document.hidden`）时继续轮询 |
| `enabled` | `true` | 为 `false` 时跳过该查询 |
| `placeholderData` | — | 首次获取完成前的初始占位值 |
| `select` | — | 按订阅对 `data` 进行转换 |

### 缓存键 {#cache-key}

根据 `[service, method, args]` 生成：

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

参数采用深度相等比较 — `{a:1, b:2}` 与 `{b:2, a:1}` 视为匹配。底层的键匹配和批处理辅助函数（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）也可以直接从 `@omnitron-dev/netron-react/cache` 导入。

### 编程式缓存访问 {#programmatic-cache-access}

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

TanStack 风格的过滤方法位于**客户端（client）**上；底层的读写方法位于 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所属对象 | 作用 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | 不建立订阅直接读取缓存数据 |
| `getQueryCache().set(key, data)` | cache | 直接写入缓存并取代该键正在进行的读取请求 |
| `getQueryCache().setError(key, error)` | cache | 在查询条目上记录显式错误状态 |
| `getQueryCache().getReadStats()` | cache | 汇总读取准入计数器（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）— 不包含任何键、用户或载荷信息 |
| `invalidateQueries(filters)` | client | 将匹配的常规查询和无限查询标记为过时，同时保留可见的缓存值；活跃订阅者会重新获取（无限查询会按顺序刷新已保留的分页并统一提交） |
| `removeQueries(filters)` | client | 从缓存中移除 |
| `cancelQueries(filters)` | client | 中止匹配过滤条件且正在进行的查询 |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | 在不渲染组件的情况下预热缓存；即使队列已满也会加入已在等待中的读取请求，否则在容量饱和时不分配缓存状态直接跳过 |
| `resetQueryScope()` | client | 递增查询作用域修订号（`getQueryScopeRevision()`），清空查询与变更缓存并通知 Provider |
| `clear()` | client | 清空所有缓存 |

直接写入（`set`）与失效操作会取代正在进行的读取请求并发出取消信号，从而确保较早请求的延迟响应不会覆盖更新的状态。每个查询快照都会追踪 `QueryRead`（`lastReadRevision: number` 和 `isReadConfirmed: boolean`）：每次被接受的缓存读取在跨观察者间会使 `lastReadRevision` 单调递增一次，而本地写入（`set`/`update`）、`invalidate`、`setError`、重试退避（`onBackoff`）以及 SSR 水合会将 `isReadConfirmed` 重置为 `false`，但不会回滚 `lastReadRevision`。在保留缓存数据且已记录错误的情况下重新挂载时，会呈现 `'error'` 状态，而不是掩盖失败的后台读取。常规查询与无限查询会分别存储独立的缓存条目，而客户端过滤方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）则通过相同的 `QueryFilters` 同时匹配这两类查询。

### 账号与权限边界 {#account-and-permission-boundaries}

在传输层完成任何令牌刷新后，最终返回的 `401` 或 `403` 会清除该精确查询键对应的常规查询与无限查询条目（包括保留的分页和游标），并丢弃通过 `keepPreviousData` 展示的任何副本。短暂的网络中断可以继续保留上次成功的响应，但一旦访问被拒绝，随后的中断则会使结果保持为空。

当服务端在下一次读取前推送了权限撤销事件时，应立即标记受影响的键：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 会取消该键上待处理的读取请求，防止延迟响应重新填充缓存；并且在后续成功读取或显式写入之前，只要拒绝状态仍在缓存中，观察者就会忽略 `initialData` 和 `placeholderData`。

从 Omnitron 0.4.42 起，`NetronReactClient` 会通过 `watchAuthScope` 自动监听其配置的 `AuthenticationClient`（使用 `WeakRef`，因此不会将客户端滞留在内存中），并在认证作用域发生变化时（用户 ID、会话 ID、角色、权限、作用域、令牌类型/签发者/受众、不透明令牌或非空上下文元数据）重置查询与变更缓存。保留相同已验证作用域的常规令牌刷新则会保持缓存完整。

当你的应用在认证令牌本身之外切换授权边界时（例如切换当前工作区、租户或组织），应显式重置缓存作用域而无需断开传输连接：

- 在单后端 `NetronReactClient` 上调用 `client.resetQueryScope()`（`<NetronProvider>` 会以 `getQueryScopeRevision()` 作为其上下文子树的 key，从而让观察者干净地重新挂载，同时将传输层的所有权保留在该 keyed 边界之外）。
- 向 `<MultiBackendProvider cacheScope={scopeRevision}>` 传递一个不透明的 `cacheScope` 属性（即租户/组织/权限修订号，切勿传入令牌）。
- 将当前工作区或租户包含在查询键中，并在跨越授权边界时禁用 `keepPreviousData`。
- 对于必须在 `pagehide`、标签页隐藏或窗口失焦时同步撤回数据的视图，请使用 [`useSensitiveQuery`](./react.md#usesensitivequery)。敏感查询变体位于与普通 `useQuery` 条目隔离的私有缓存命名空间中（且不包含在 `dehydrate()` 内），在最后一个观察者卸载后会立即过期，并且仍会被公开的 `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll` 以及 401/403 访问拒绝所撤销。

### 有界共享读取与取消 {#bounded-shared-reads-and-cancellation}

每个 `QueryCache` 都会在查询键合并（coalescing）之后、RPC 分发之前强制执行一个按缓存实例划分的 `QueryScheduler`。你可以通过 `NetronReactClient` 上的 `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）或 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` 来配置限制：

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

无效的限制值会抛出 `RangeError`。超出 FIFO 队列容量的不同读取请求会以 `QueryCapacityError`（`retryable === false`）被拒绝，而重试操作则会继续持有同一个准入槽位。`QueryCache` 还会将活跃的已启用读取器与被动监听器分开追踪：当最后一个已启用的观察者卸载或被禁用时，非保留的后台读取会在一个微任务后中止（从而兼容 React StrictMode 以及兄弟节点的重新订阅）。显式的 `refetch()`、`prefetchQuery()` 以及 `suspense: true` 的获取请求在组件卸载后仍会保持保留状态。

如需直接读取或以函数式方式更新缓存值，请使用 `client.getQueryData(queryKey)` 和 `client.setQueryData(queryKey, updater)`（后者会向活跃观察者派发 `'queryUpdated'` 事件）：

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### 过滤模式 {#filter-patterns}

客户端的过滤方法接收一个 `QueryFilters` 对象 — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 默认采用前缀匹配；如需精确匹配，请添加 `exact: true`。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函数形式的 `predicate` 让你能够根据存活时间、状态或任意自定义条件来使缓存失效。

## 过时重验证（Stale-while-revalidate） {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

组件挂载时的执行流程：

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

结果中会暴露 `isStale` 属性 — 组件可以在后台执行 stale-while-revalidate 期间展示一个轻量的“刷新中”指示器。

## 乐观更新 {#optimistic-updates}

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

实现模式：
1. **取消**正在进行的获取请求，避免产生竞态条件。
2. **创建快照**以便回滚。
3. **乐观写入**以提供即时 UI 反馈。
4. **出错时回滚** — 恢复此前保存的快照。
5. **完成（settled）时使缓存失效** — 与服务端真实数据重新同步。

## 基于标签的失效机制 {#tag-based-invalidation}

对于非 React 的 HTTP 客户端，可将 `HttpCacheManager` 挂载到 peer 上，并通过流式 `.cache({ tags })` 为调用打标签：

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

标签可以是任意字符串 — 典型模式包括：

- `user:<id>` — 使单个用户的查询失效
- `tenant:<id>` — 使单个租户的查询失效
- `entity:<type>` — 使整个集合的查询失效
- `feature:<flag>` — 当特性开关切换时使相关查询失效

单个缓存条目可以携带多个标签；使其中任意一个标签失效都会清除该条目，并分离所有匹配的正在进行中的待处理读取请求。`cache.invalidate()` 还接受键的 `RegExp` 或 `'prefix*'` 字符串，用于基于模式的失效处理。

`HttpCacheManager` 还暴露了一个在 `clear()` 时轮换的 `scope` 对象（用于撤销正在进行的填充并重置去重作用域）、用于合并具有相同缓存策略和已排序标签的并发未命中的 `getShared(key, fetcher, options, onEntry?, signal?)`，以及结合 `maxEntries` + `maxSizeBytes` 的按写入顺序驱逐策略（超大条目会绕过存储并清除该键上的任何旧值，而不会驱逐不相关的条目）。在 `QueryBuilder` 中，`.dedupe(intentId)` 会将正在进行的请求去重的作用域限定为 `(transport, cacheManager.scope, service, method, intent, optimistic)`（乐观写入仅在显式指定 `.dedupe(intentId)` 时才会去重），`.optimistic()` 与 `.background()` 不能同时使用，而 `.invalidateOn(tags)` 会在发起该调用的 `cacheManager.scope` 内操作成功时使对应标签失效一次。

## 预取 {#prefetching}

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

当用户将鼠标悬停在链接上时，预取目标页面的数据，以便跳转后能立即渲染。`fetcher` 会接收一个 `AbortSignal`；即使读取队列已满，`prefetchQuery` 也会加入同一键上已在等待中的读取请求，否则在容量饱和时不分配缓存状态直接跳过（同时递增 `getReadStats().rejected`）。

## 缓存统计 {#cache-stats}

流式 `HttpCacheManager` 会暴露命中/未命中统计信息：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可在开发者工具或指标面板中展示。

## 与 React Query 的一致性 {#react-query-parity}

netron-react 的 QueryCache API 在高层设计上有意与 TanStack Query 保持兼容 — 如果你用过 React Query，原有的心智模型可以无缝迁移。主要差异如下：

- 缓存键固定为 `[service, method, args]`，而非自由形式。
- 底层由 netron-browser 驱动，而非原生 fetch。
- 通过 `useService` / `useQuery` Hooks 进行订阅；返回结构一致。

## 最佳实践 {#best-practices}

- 大多数读取查询建议设置 **`staleTime` ≥ 30 s** — 减少不必要的重复请求。
- 仪表盘和管理后台界面建议开启 **`refetchOnWindowFocus: true`** — 确保切回标签页后数据保持最新。
- 需要快速反馈的变更操作可使用**乐观更新** — 但务必在完成（settled）时触发失效，以与服务端真实状态保持收敛一致。
- 变更操作后**按合理的最宽泛键使缓存失效** — 例如创建用户后使 `['users']` 失效，可同时覆盖 `list`、`count` 和 `getUser` 调用方。
- **非 React 客户端建议使用标签** — 比键匹配模式更容易推理和维护。
- **不要缓存变更类调用。** `delete` / `update` 绝不应该从缓存中读取。

## 反模式 {#anti-patterns}

- **处处使用 `staleTime: 0`。** 会使缓存形同虚设；每次挂载都会重新获取数据。
- **`cacheTime: Infinity`。** 缓存会无限制增长；无论如何，页面重新加载后的首次调用都是冷启动。
- **从多个组件手动写入缓存。** 请使用缓存失效机制；手动写入会导致数据不一致。
- **缓存分页列表时未使用包含页码的键。**
  `[users, list, {page: 1}]` 和 `[users, list, {page: 2}]`
  必须是不同的键。
- **每次按键后都触发缓存失效。** 请进行防抖处理，或移至
  `onBlur` 中执行。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多后端](./multi-backend.md) — 跨后端共享缓存
