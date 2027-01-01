---
sidebar_position: 6
id: "zh/frontend/netron/caching"
slug: "/zh/docs/frontend/netron/caching"
title: "缓存"
description: "LRU 缓存、stale-while-revalidate 策略与基于标签的缓存失效。"
locale: "zh"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# 缓存 {#caching}

netron-browser 通过其**流式 HTTP 接口**（`HttpCacheManager`）缓存 HTTP 响应；netron-react 则在其上叠加了一层具备 React 感知订阅能力的查询缓存。

## 两层缓存 {#two-cache-layers}

| 层级 | 适用场景 |
| ---- | -------- |
| **netron-browser 流式缓存**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 客户端 |
| **netron-react QueryCache** | React 应用 —— 由 `useQuery` 使用 |

两者共用相同的 TTL / stale-while-revalidate / 标签失效语义。请二选一，不要双重缓存。

> 流式缓存需要在通过 `peer.queryFluentInterface(...)` 获取的服务上按次显式启用（`.cache(...)`）。基础的 `createClient()` / `HttpClient` 路径**不会**进行缓存 —— 其 `http.caching` / `http.cacheTTL` 选项当前不生效。

## netron-react QueryCache {#netron-react-querycache}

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
| ---- | ------ | ---- |
| `staleTime` | `0` | 数据保持新鲜的毫秒数；处于新鲜期内时，订阅不会触发重新获取 |
| `cacheTime` | `5 * 60_000` | 最后一个订阅者卸载后经过多少毫秒从缓存中移除 |
| `refetchOnMount` | `true` | 组件挂载并订阅该键时重新获取 |
| `refetchOnWindowFocus` | `true` | 标签页重新获得焦点时重新获取 |
| `refetchOnReconnect` | `true` | WS / 网络重连时重新获取 |
| `refetchInterval` | `false` | 周期性重新获取间隔（毫秒）（同一 `(cache, delay, queryKey)` 在多个观察者之间共享同一个定时器；会跳过正在进行/排队中/处于退避期的周期以及无效或 `> 2_147_483_647` 毫秒的值） |
| `refetchIntervalInBackground` | `false` | 当标签页处于隐藏状态（`document.hidden`）时继续轮询 |
| `enabled` | `true` | 为 `false` 时跳过该查询 |
| `placeholderData` | — | 首次获取完成前的初始占位值 |
| `select` | — | 按订阅对 `data` 进行转换 |

### 缓存键 {#cache-key}

由 `[service, method, args]` 生成：

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

参数采用深度相等比较 —— `{a:1, b:2}` 与 `{b:2, a:1}` 视为匹配。底层的键匹配和批处理辅助函数（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）也可以直接从 `@omnitron-dev/netron-react/cache` 导入。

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
| ---- | -------- | ---- |
| `getQueryCache().get(key)` | cache | 不建立订阅直接读取缓存数据 |
| `getQueryCache().set(key, data)` | cache | 直接写入缓存，并使该键上正在进行的读取失效 |
| `getQueryCache().setError(key, error)` | cache | 在查询条目上记录显式的错误状态 |
| `getQueryCache().getReadStats()` | cache | 汇总读取准入计数器（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）—— 不包含键、用户或载荷 |
| `invalidateQueries(filters)` | client | 将匹配的常规查询与无限查询标记为陈旧（stale），同时保留可见的缓存值；活跃订阅者会重新获取（无限查询会按顺序刷新保留的页面并统一提交） |
| `removeQueries(filters)` | client | 从缓存中移除 |
| `cancelQueries(filters)` | client | 中止匹配过滤条件且正在进行的查询 |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | 在不渲染组件的情况下预热缓存；即使队列已满也会加入已处于等待中的读取，否则在饱和时不分配缓存状态并直接跳过 |
| `resetQueryScope()` | client | 递增查询作用域修订号（`getQueryScopeRevision()`），清空查询和变更缓存，并通知 provider |
| `clear()` | client | 清空所有缓存 |

直接写入（`set`）与失效操作会覆盖正在进行的读取并发送取消信号，从而防止更早请求的延迟响应覆盖更新的状态。每个查询快照都会追踪 `QueryRead`（`lastReadRevision: number` 与 `isReadConfirmed: boolean`）：跨观察者的每次已受理缓存读取都会使 `lastReadRevision` 单调递增一次，而本地写入（`set`/`update`）、`invalidate`、`setError`、重试退避（`onBackoff`）以及 SSR 水合会将 `isReadConfirmed` 重置为 `false`，但不会回滚 `lastReadRevision`。在保留数据和已记录错误的情况下重新挂载时，会暴露 `'error'` 状态，而不是隐藏失败的后台读取。常规查询与无限查询各自存储独立的缓存条目，但客户端过滤方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）会使用相同的 `QueryFilters` 同时匹配这两者。

### 账户与权限边界 {#account-and-permission-boundaries}

在传输层完成任何令牌刷新之后，若最终仍返回 `401` 或 `403`，则会清除该精确查询键对应的常规条目与无限查询条目（包括保留的页面和游标），并丢弃通过 `keepPreviousData` 展示的任何副本。短暂的网络中断可以继续保留上一次成功的响应，但一旦访问被拒绝，随后的中断都会使结果保持为空。

当服务端在下一次读取前推送了访问权限撤销事件时，请立即标记受影响的键：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 会取消该键上正在等待的读取，使延迟到达的响应无法重新填充缓存；在后续成功读取或显式写入之前，观察者也会忽略 `initialData` 和 `placeholderData`，直到拒绝状态解除。

自 Omnitron 0.4.42 起，`NetronReactClient` 会通过 `watchAuthScope` 自动监听其配置的 `AuthenticationClient`（使用 `WeakRef` 以避免在内存中滞留客户端实例），并在认证作用域（用户 ID、会话 ID、角色、权限、作用域、令牌类型/签发者/受众、不透明令牌或非空上下文元数据）发生变化时重置查询与变更缓存。保留相同已验证作用域的常规令牌刷新则会保持缓存完好。

当应用在认证令牌本身之外切换授权边界时（例如切换当前工作区、租户或组织），请在不断开传输连接的前提下显式重置缓存作用域：

- 在单后端 `NetronReactClient` 上调用 `client.resetQueryScope()`（`<NetronProvider>` 会以 `getQueryScopeRevision()` 作为其上下文子树的 key，从而在将传输所有权保留在带 key 边界之外的同时，干净地重新挂载观察者）。
- 向 `<MultiBackendProvider cacheScope={scopeRevision}>` 传入一个不透明的 `cacheScope` 属性（即租户/组织/权限修订号，切勿传入令牌）。
- 将当前工作区或租户包含在查询键中，并在跨越授权边界时禁用 `keepPreviousData`。
- 对于必须在 `pagehide`、标签页隐藏或窗口失焦时同步撤回数据的视图，请使用 [`useSensitiveQuery`](./react.md#usesensitivequery)。敏感变体位于与普通 `useQuery` 条目隔离的私有缓存命名空间中（且不包含在 `dehydrate()` 内），会在最后一个观察者卸载时立即过期，并且仍会被公开的 `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll` 以及 401/403 访问拒绝所撤销。

### 有界共享读取与取消 {#bounded-shared-reads-and-cancellation}

每个 `QueryCache` 都会在查询键合并之后、RPC 派发之前，执行按缓存独立的 `QueryScheduler` 调度限制。可通过 `NetronReactClient`（`cache: { maxConcurrent, maxQueued }`）或 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` 上的 `QueryLimits` 配置限制：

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

无效的限制会抛出 `RangeError`。超出 FIFO 队列容量的不同读取会以 `QueryCapacityError`（`retryable === false`）被拒绝，而重试会继续占用同一个准入槽位。`QueryCache` 还会将活跃的已启用读取者与被动监听器分开追踪：当最后一个已启用观察者卸载或被禁用时，非保留的后台读取会在一个微任务后中止（从而兼容 React StrictMode 与兄弟组件的重新订阅）。显式的 `refetch()`、`prefetchQuery()` 以及 `suspense: true` 获取在卸载后仍会保留。

若要以函数式方式局部更新缓存值，请先读取再写入：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 过滤模式 {#filter-patterns}

客户端的过滤方法接收一个 `QueryFilters` 对象 —— `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 默认执行前缀匹配；如需精确匹配，请添加 `exact: true`。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函数形式的 `predicate` 允许你按数据存留时间、状态或任意自定义条件来使缓存失效。

## 过期重新验证（Stale-while-revalidate） {#stale-while-revalidate}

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

结果中暴露了 `isStale` —— 组件可以在后台执行 stale-while-revalidate 期间展示一个轻量的“刷新中”指示器。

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

典型模式：
1. **取消（Cancel）** —— 避免与正在进行的获取发生竞态。
2. **快照（Snapshot）** —— 用于失败回滚。
3. **乐观写入（Optimistic write）** —— 提供即时的 UI 反馈。
4. **出错回滚（Rollback on error）** —— 恢复先前快照。
5. **结束后失效（Invalidate on settled）** —— 与服务端真实状态重新同步。

## 基于标签的失效 {#tag-based-invalidation}

对于非 React HTTP 客户端，请将 `HttpCacheManager` 挂载到 peer，并通过流式接口 `.cache({ tags })` 为调用打上标签：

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

标签可以是任意字符串 —— 常见模式如下：

- `user:<id>` —— 使某位用户的查询失效
- `tenant:<id>` —— 使某个租户的查询失效
- `entity:<type>` —— 使某个集合失效
- `feature:<flag>` —— 当某个特性开关翻转时失效

单个缓存条目可以携带多个标签；使其中任意一个标签失效都会移除该条目，并分离任何匹配的正在进行的等待中读取。`cache.invalidate()` 也支持传入键的 `RegExp` 或 `'prefix*'` 字符串以实现基于模式的失效。

`HttpCacheManager` 还暴露了一个在 `clear()` 时轮换的 `scope` 对象（用于撤销正在进行的填充请求并重置去重作用域）、用于合并具有相同缓存策略和已排序标签的并发未命中的 `getShared(key, fetcher, options, onEntry?, signal?)`，以及结合 `maxEntries` 与 `maxSizeBytes` 的按写入顺序淘汰机制（超大条目会绕过存储并清除该键上的旧值，而不会淘汰无关条目）。在 `QueryBuilder` 中，`.dedupe(intentId)` 将进行中的请求去重作用域限定为 `(transport, cacheManager.scope, service, method, intent, optimistic)`（乐观写入仅在显式指定 `.dedupe(intentId)` 时才进行去重），`.optimistic()` 与 `.background()` 不能同时使用，而 `.invalidateOn(tags)` 会在所属 `cacheManager.scope` 内请求成功时使标签失效一次。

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

当用户悬停在链接上时，可以预取目标页面的数据，从而在跳转时立即完成渲染。`fetcher` 会接收一个 `AbortSignal`；即使读取队列已满，`prefetchQuery` 也会加入针对同一键已处于等待中的读取，而在容量饱和且没有等待中的读取时，则会跳过而不分配缓存状态（同时递增 `getReadStats().rejected`）。

## 缓存统计 {#cache-stats}

流式 `HttpCacheManager` 暴露了命中/未命中统计信息：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可用于在开发者工具或指标面板中展示。

## 与 React Query 的一致性 {#react-query-parity}

netron-react 的 QueryCache API 在高层设计上刻意保持与 TanStack Query 兼容 —— 如果你使用过 React Query，原有的心智模型可以直接沿用。主要差异如下：

- 缓存键固定为 `[service, method, args]`，而非自由格式。
- 底层由 netron-browser 驱动，而非原生 fetch。
- 通过 `useService` / `useQuery` hooks 订阅；返回值结构一致。

## 最佳实践 {#best-practices}

- **对于大多数读取查询将 `staleTime` 设为 ≥ 30 s** —— 可减少不必要的重复请求。
- **在仪表盘和管理后台界面开启 `refetchOnWindowFocus: true`** —— 切回标签页时保持数据新鲜。
- **在需要快速反馈的变更操作中使用乐观更新** —— 但务必在操作结束后执行失效操作，以收敛到服务端真实状态。
- **变更后按合理的最大前缀键进行失效** —— 创建用户后使 `['users']` 失效，可同时覆盖 `list`、`count` 和 `getUser` 的调用方。
- **非 React 客户端优先使用标签** —— 比维护键模式更容易推理。
- **不要缓存变更类调用。** `delete` / `update` 绝不应该从缓存中读取。

## 反模式 {#anti-patterns}

- **处处设置 `staleTime: 0`。** 会使缓存失效；每次挂载都会重新获取数据。
- **设置 `cacheTime: Infinity`。** 缓存会无限增长；而且页面重新加载后的首次调用依然是冷缓存。
- **从多个组件手动写入缓存。** 应使用缓存失效机制；手动写入容易导致数据不一致。
- **缓存分页列表时未使用区分页码的键。** `[users, list, {page: 1}]` 和 `[users, list, {page: 2}]` 必须是不同的键。
- **每次按键后都触发失效。** 应进行防抖处理或移至 `onBlur` 时触发。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多后端](./multi-backend.md) — 跨后端共享缓存
