---
sidebar_position: 6
id: "zh/frontend/netron/caching"
slug: "/zh/docs/frontend/netron/caching"
title: "缓存"
description: "LRU 缓存、过时重新验证（stale-while-revalidate）与标签失效。"
locale: "zh"
canonicalId: "frontend/netron/caching"
canonicalSha256: "513a04dacbd1db8d"
---

# 缓存 {#caching}

netron-browser 通过其**流式 HTTP 接口**（`HttpCacheManager`）缓存 HTTP 响应；netron-react 在此之上叠加了一个支持 React 订阅感知的查询缓存。

## 两层缓存 {#two-cache-layers}

| 层级 | 适用场景 |
| ----- | ----------- |
| **netron-browser 流式缓存**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 客户端 |
| **netron-react QueryCache** | React 应用 —— 由 `useQuery` 使用 |

两者共享相同的 TTL / stale-while-revalidate / 标签失效语义。请二选一，切勿重复缓存。

> 流式缓存默认关闭，需在通过 `peer.queryFluentInterface(...)` 获取的服务上按次调用显式启用（`.cache(...)`）。基础的 `createClient()` / `HttpClient` 路径**不会**进行缓存 —— 其 `http.caching` / `http.cacheTTL` 选项目前处于未激活状态。

## netron-react QueryCache {#netron-react-querycache}

由每个 `useQuery` / `useService(...).x.useQuery` 自动使用：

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
| `staleTime` | `0` | 数据保持新鲜的毫秒数；在新鲜期内，订阅时不会重新获取 |
| `cacheTime` | `5 * 60_000` | 最后一个订阅者卸载 N 毫秒后从缓存中丢弃 |
| `refetchOnMount` | `true` | 组件挂载并订阅该键时重新获取 |
| `refetchOnWindowFocus` | `true` | 标签页重新获得焦点时重新获取 |
| `refetchOnReconnect` | `true` | WS / 网络重连时重新获取 |
| `refetchInterval` | `false` | 按毫秒定期重新获取（同一 `(cache, delay, queryKey)` 在多个观察者之间共享一个定时器；跳过正在进行中/已排队/退避阶段的周期，以及无效值或 `> 2_147_483_647` ms 的值） |
| `refetchIntervalInBackground` | `false` | 当标签页处于隐藏状态（`document.hidden`）时继续轮询 |
| `enabled` | `true` | 为 `false` 时跳过该查询 |
| `placeholderData` | — | 首次获取前的初始占位值 |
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

参数按深度相等（deep-equal）进行比较 —— `{a:1, b:2}` 与 `{b:2, a:1}` 视为匹配。底层键匹配与批处理辅助函数（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）也可直接从 `@omnitron-dev/netron-react/cache` 导入。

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

TanStack 风格的过滤方法位于 **client** 上；底层的读写方法位于 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所在对象 | 作用 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | 在不订阅的情况下读取缓存数据 |
| `getQueryCache().set(key, data)` | cache | 直接写入缓存并取代该键正在进行的读取请求 |
| `getQueryCache().setError(key, error)` | cache | 在查询条目上记录显式错误状态 |
| `getQueryCache().getReadStats()` | cache | 汇总读取准入计数器（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）—— 不包含键、用户或载荷数据 |
| `invalidateQueries(filters)` | client | 将匹配的常规查询和无限查询标记为过时，同时保留可见的缓存值；活跃订阅者将重新获取（无限查询会按顺序刷新保留的页面并统一提交） |
| `removeQueries(filters)` | client | 从缓存中移除 |
| `cancelQueries(filters)` | client | 中止匹配过滤器的正在进行的查询 |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | 在不渲染的情况下预热缓存；即使队列已满也会加入已处于等待中的读取，否则在容量饱和时直接跳过且不分配缓存状态 |
| `resetQueryScope()` | client | 递增查询作用域版本号（`getQueryScopeRevision()`），清空查询与变更缓存并通知 Provider |
| `clear()` | client | 清空全部缓存 |

直接写入（`set`）和失效操作会取代正在进行的读取并发出取消信号，从而防止较早请求的延迟响应覆盖较新的状态。常规查询与无限查询存储在独立的缓存条目中，而客户端过滤方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）可通过相同的 `QueryFilters` 同时匹配两者。

### 账户与权限边界 {#account-and-permission-boundaries}

在传输层完成任何令牌刷新后，最终返回的 `401` 或 `403` 会清除该精确查询键对应的常规与无限查询条目（包括保留的页面和游标），并丢弃通过 `keepPreviousData` 显示的任何副本。短暂的网络中断可以保留上一次成功的响应，但一旦访问被拒绝，后续的中断会使结果保持为空。

当服务端在下一次读取前推送访问撤销事件时，请立即标记受影响的键：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 会取消该键待处理的读取请求，防止延迟响应重新填充缓存；在后续成功读取或显式写入之前，观察者在缓存拒绝状态期间会忽略 `initialData` 和 `placeholderData`。

从 Omnitron 0.4.42 开始，`NetronReactClient` 会通过 `watchAuthScope` 自动监听其配置的 `AuthenticationClient`（使用 `WeakRef` 以避免在内存中滞留客户端实例），并在认证作用域发生变更（用户 ID、会话 ID、角色、权限、作用域、令牌类型/签发者/受众、不透明令牌或非空上下文元数据）时重置查询与变更缓存。保留相同已验证作用域的常规令牌刷新则不会影响现有缓存。

当你的应用在认证令牌本身之外切换授权边界（例如当前活动的工作区、租户或组织）时，请在不中断传输连接的情况下显式重置缓存作用域：

- 在单后端 `NetronReactClient` 上调用 `client.resetQueryScope()`（`<NetronProvider>` 会以 `getQueryScopeRevision()` 作为其上下文子树的 key，从而让观察者干净地重新挂载，同时传输层所有权保持在该 keyed 边界之外）。
- 向 `<MultiBackendProvider cacheScope={scopeRevision}>` 传递一个不透明的 `cacheScope` 属性（租户/组织/权限版本号，切勿传入令牌）。
- 在查询键中包含当前活动的工作区或租户，并在跨越授权边界时禁用 `keepPreviousData`。
- 对于必须在 `pagehide`、标签页隐藏或窗口失焦时同步撤回数据的视图，请使用 [`useSensitiveQuery`](./react.md#usesensitivequery)。敏感变体位于与普通 `useQuery` 条目隔离的私有缓存命名空间中（且不包含在 `dehydrate()` 中），在最后一个观察者卸载时立即过期，并且仍会被公开的 `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll` 以及 401/403 访问拒绝所撤销。

### 有界共享读取与取消 {#bounded-shared-reads-and-cancellation}

每个 `QueryCache` 都会在查询键合并之后、RPC 派发之前强制执行逐缓存的 `QueryScheduler`。可通过 `NetronReactClient` 上的 `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）或 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` 进行配置：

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

无效的限制值会抛出 `RangeError`。超出 FIFO 队列容量的不同读取请求会以 `QueryCapacityError`（`retryable === false`）被拒绝，而重试操作会继续持有同一准入槽位。`QueryCache` 还会将活跃的已启用读取者与被动监听器分开追踪：当最后一个已启用的观察者卸载或被禁用时，非保留的后台读取会在一个微任务后中止（从而兼容 React StrictMode 与兄弟组件的重新订阅）。显式的 `refetch()`、`prefetchQuery()` 以及 `suspense: true` 的获取操作在组件卸载后仍会保留。

若要以函数式方式修补缓存值，请先读取再设置：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 过滤模式 {#filter-patterns}

客户端的过滤方法接受一个 `QueryFilters` 对象 ——
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。
`queryKey` 默认执行前缀匹配；添加 `exact: true` 可启用精确匹配。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函数式的 `predicate` 形式允许你按存活时间、状态或任何自定义条件进行失效处理。

## 过时重新验证（Stale-while-revalidate） {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

组件挂载时的流程：

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

结果中暴露了 `isStale` —— 组件可以在 stale-while-revalidate 执行期间展示一个轻量的“刷新中”指示器。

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

执行模式：
1. **取消**正在进行的获取请求，避免竞态条件。
2. **快照**当前状态，用于回滚。
3. **乐观写入**，提供即时 UI 反馈。
4. **出错时回滚** —— 恢复快照数据。
5. **完成（settled）后失效** —— 与服务端真实状态重新同步。

## 基于标签的失效 {#tag-based-invalidation}

对于非 React HTTP 客户端，请将 `HttpCacheManager` 挂载到 peer 上，并通过流式 `.cache({ tags })` 为调用打上标签：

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

标签为任意字符串 —— 常见模式包括：

- `user:<id>` —— 使单个用户的查询失效
- `tenant:<id>` —— 使单个租户的查询失效
- `entity:<type>` —— 使单个集合失效
- `feature:<flag>` —— 当特性开关切换时使缓存失效

单个缓存条目可以携带多个标签；使其中任意一个标签失效都会丢弃该条目，并分离任何匹配的正在进行的待处理读取。`cache.invalidate()` 还接受用于按模式失效的键 `RegExp` 或 `'prefix*'` 字符串。

`HttpCacheManager` 还暴露了一个会在 `clear()` 时轮换的 `scope` 对象（用于撤销正在进行的填充并重置去重作用域）、`getShared(key, fetcher, options, onEntry?, signal?)`（用于合并共享相同缓存策略和已排序标签的并发未命中请求），以及结合 `maxEntries` + `maxSizeBytes` 的写入顺序驱逐策略（超大条目会绕过存储，并清除该键上原有的旧值，而不会驱逐无关条目）。在 `QueryBuilder` 中，`.dedupe(intentId)` 将正在进行的请求去重作用域限定在 `(transport, cacheManager.scope, service, method, intent, optimistic)`（乐观写入仅在显式指定 `.dedupe(intentId)` 时才进行去重），`.optimistic()` 与 `.background()` 不能同时使用，且 `.invalidateOn(tags)` 会在成功时于原始 `cacheManager.scope` 内使标签失效一次。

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

当用户悬停在链接上时，预取目标页面的数据，使目标页面得以即时渲染。`fetcher` 会接收一个 `AbortSignal`；即使读取队列已满，`prefetchQuery` 也会加入同一键已处于等待中的读取请求，否则在容量饱和时跳过操作且不分配缓存状态（同时递增 `getReadStats().rejected`）。

## 缓存统计 {#cache-stats}

流式 `HttpCacheManager` 暴露了命中/未命中统计信息：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可用于在开发者工具或指标仪表盘中展示。

## 与 React Query 的一致性 {#react-query-parity}

netron-react 的 QueryCache API 在高层次上刻意与 TanStack Query 保持兼容 —— 如果你使用过 React Query，原有的心智模型可以直接沿用。主要区别在于：

- 缓存键固定为 `[service, method, args]`，而非自由格式。
- 底层由 netron-browser 驱动，而非原生 fetch。
- 通过 `useService` / `useQuery` Hook 进行订阅，形态一致。

## 最佳实践 {#best-practices}

- 对大多数读取查询设置 **`staleTime` ≥ 30 s** —— 减少不必要的重新获取。
- 对仪表盘和管理后台界面启用 **`refetchOnWindowFocus: true`** —— 切回标签页时保持数据新鲜。
- 对需要快速反馈的变更操作使用**乐观更新** —— 但务必在完成后执行失效，以收敛到服务端真实状态。
- 变更操作后**按合理的最大范围键进行失效** —— 例如在创建用户后使 `['users']` 失效，可一并覆盖 `list` + `count` + `getUser` 的调用方。
- 对非 React 客户端**使用标签（tags）** —— 比键模式更容易理解和维护。
- **不要缓存变更类调用。** `delete` / `update` 绝不应从缓存读取。

## 反模式 {#anti-patterns}

- **到处都设置 `staleTime: 0`。** 这会削弱缓存的作用；每次挂载都会重新获取。
- **设置 `cacheTime: Infinity`。** 缓存会无限制增长；况且页面刷新后的首次调用本来就是冷启动。
- **从多个组件手动写入缓存。** 请使用失效机制；手动写入容易导致状态漂移。
- **缓存分页列表时不带分页感知键。** `[users, list, {page: 1}]` 与 `[users, list, {page: 2}]` 必须是不同的键。
- **每次按键输入后都触发失效。** 请做防抖处理，或改为在 `onBlur` 时触发。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多后端](./multi-backend.md) — 跨后端共享缓存
