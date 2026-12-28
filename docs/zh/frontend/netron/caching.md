---
sidebar_position: 6
id: "zh/frontend/netron/caching"
slug: "/zh/docs/frontend/netron/caching"
title: "缓存"
description: "LRU 缓存、stale-while-revalidate 策略与基于标签的缓存失效。"
locale: "zh"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# 缓存 {#caching}

netron-browser 通过其**链式 HTTP 接口**（`HttpCacheManager`）缓存 HTTP 响应；netron-react 在其之上叠加了一层具备 React 感知能力的订阅式查询缓存。

## 两层缓存 {#two-cache-layers}

| 层级 | 适用场景 |
| ----- | ----------- |
| **netron-browser 链式缓存**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 客户端 |
| **netron-react QueryCache** | React 应用——由 `useQuery` 使用 |

两者共享相同的 TTL / stale-while-revalidate / 标签失效语义。请择一使用——不要双重缓存。

> 链式缓存是通过 `peer.queryFluentInterface(...)` 获取服务后按次调用显式启用的（`.cache(...)`）。基础的 `createClient()` / `HttpClient` 路径**不会**进行缓存——其 `http.caching` / `http.cacheTTL` 选项当前不生效。

## netron-react QueryCache {#netron-react-querycache}

所有 `useQuery` / `useService(...).x.useQuery` 都会自动使用它：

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
| `cacheTime` | `5 * 60_000` | 最后一个订阅者卸载 N 毫秒后从缓存中移除 |
| `refetchOnMount` | `true` | 组件挂载并订阅该键时重新获取 |
| `refetchOnWindowFocus` | `true` | 标签页重新获得焦点时重新获取 |
| `refetchOnReconnect` | `true` | WS / 网络重连时重新获取 |
| `refetchInterval` | `false` | 周期性重新获取的间隔毫秒数（跳过正在请求中的键以及无效值或 `> 2_147_483_647` ms 的值） |
| `refetchIntervalInBackground` | `false` | 标签页处于隐藏状态（`document.hidden`）时是否继续轮询 |
| `enabled` | `true` | 为 `false` 时跳过该查询 |
| `placeholderData` | — | 首次获取完成前的初始占位值 |
| `select` | — | 按订阅转换 `data` |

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

参数会进行深度相等比较——`{a:1, b:2}` 与 `{b:2, a:1}` 视为匹配。底层的键匹配和批处理辅助函数（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）也可以直接从 `@omnitron-dev/netron-react/cache` 导入。

### 编程式访问缓存 {#programmatic-cache-access}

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
| `getQueryCache().get(key)` | cache | 直接读取缓存数据而不建立订阅 |
| `getQueryCache().set(key, data)` | cache | 直接写入缓存并取代该键正在进行中的读取请求 |
| `getQueryCache().setError(key, error)` | cache | 在查询条目上记录显式的错误状态 |
| `getQueryCache().getReadStats()` | cache | 汇总读取准入计数器（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）——不包含键、用户或载荷数据 |
| `invalidateQueries(filters)` | client | 将匹配的常规查询和无限查询标记为陈旧，同时保留缓存值可见；活跃订阅者会重新获取（无限查询会按顺序刷新已保留的分页并一同提交） |
| `removeQueries(filters)` | client | 从缓存中移除 |
| `cancelQueries(filters)` | client | 中止匹配过滤条件的进行中查询 |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | 在不渲染的情况下预热缓存；即使队列已满也会加入已在等待中的读取请求，否则在容量饱和时直接跳过而不分配缓存状态 |
| `resetQueryScope()` | client | 递增查询作用域版本号（`getQueryScopeRevision()`），清空查询和变更缓存并通知 Provider |
| `clear()` | client | 清空全部缓存 |

直接写入（`set`）和缓存失效操作会取代正在进行中的读取并发送取消信号，从而避免较早请求的延迟响应覆盖更新的状态。常规查询和无限查询会分别存储独立的缓存条目，而客户端过滤方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）则使用相同的 `QueryFilters` 同时匹配两者。

### 账号与权限边界 {#account-and-permission-boundaries}

传输层完成所有令牌刷新后，如果最终仍返回 `401` 或 `403`，系统会清除该精确查询键对应的常规条目和无限条目（包括保留的分页与游标），并丢弃通过 `keepPreviousData` 展示的所有副本。短暂的网络中断可以保留最后一次成功的响应继续可见，而一旦访问被拒绝，随后的中断都会使结果保持为空。

当服务端在下一次读取前推送访问撤销事件时，请立即标记受影响的键：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 会取消该键的待处理读取，使延迟到达的响应无法重新填充它；在拒绝状态缓存期间，观察者会忽略 `initialData` 和 `placeholderData`，直到后续发生成功的读取或显式写入为止。

自 Omnitron 0.4.42 起，`NetronReactClient` 会通过 `watchAuthScope` 自动监听其配置的 `AuthenticationClient`（使用 `WeakRef`，避免在内存中持有客户端引用），并在已认证作用域发生变化（用户 ID、会话 ID、角色、权限、作用域、令牌类型/签发者/受众、不透明令牌或非空上下文元数据）时重置查询与变更缓存。若常规令牌刷新保持了相同的已验证作用域，缓存则会保留不变。

当应用切换认证令牌本身之外的授权边界（例如当前工作区、租户或组织）时，请在不断开传输连接的情况下显式重置缓存作用域：

- 在单后端 `NetronReactClient` 上调用 `client.resetQueryScope()`（`<NetronProvider>` 会使用 `getQueryScopeRevision()` 作为其上下文子树的 key，使观察者干净地重新挂载，而传输连接的所有权则保持在该 key 边界之外）。
- 向 `<MultiBackendProvider cacheScope={scopeRevision}>` 传入一个不透明的 `cacheScope` 属性（租户/组织/权限修订版本号，切勿传入令牌）。
- 在跨授权边界时，将当前工作区或租户包含在查询键中，并禁用 `keepPreviousData`。

### 有界共享读取与取消 {#bounded-shared-reads-and-cancellation}

每个 `QueryCache` 都会在查询键合并之后、RPC 派发之前强制执行各自独立的 `QueryScheduler`。可以通过 `NetronReactClient` 上的 `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）或 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` 配置限制：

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

无效的限制配置会抛出 `RangeError`。超出 FIFO 队列容量的不同读取请求会以 `QueryCapacityError`（`retryable === false`）拒绝，而重试则会沿用同一个准入槽位。`QueryCache` 还会将活跃的已启用读取者与被动监听者分开追踪：当最后一个已启用的观察者卸载或被禁用时，非保留的后台读取会在一个微任务之后中止（从而兼容 React StrictMode 和兄弟组件的重新订阅）。显式的 `refetch()`、`prefetchQuery()` 以及 `suspense: true` 发起的获取在组件卸载后仍会保留。

若要以函数式方式修补缓存值，请先读取再写入：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 过滤模式 {#filter-patterns}

客户端的过滤方法接收一个 `QueryFilters` 对象——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 默认按前缀匹配；添加 `exact: true` 可进行精确匹配。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函数形式的 `predicate` 可以让你按存活时间、状态或任意自定义条件来使缓存失效。

## Stale-while-revalidate {#stale-while-revalidate}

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

返回结果中暴露了 `isStale`——组件可以在 stale-while-revalidate 运行期间显示一个轻量的“刷新中”指示器。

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

模式：
1. **取消**正在进行中的获取请求，避免竞态条件。
2. **快照**当前缓存，用于回滚。
3. **乐观写入**，提供即时的 UI 反馈。
4. **出错时回滚**——恢复之前的快照。
5. **完成后失效**——重新与服务端真实状态同步。

## 基于标签的缓存失效 {#tag-based-invalidation}

对于非 React HTTP 客户端，可以将 `HttpCacheManager` 挂载到 peer 上，并通过链式的 `.cache({ tags })` 为调用打上标签：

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

标签可以是任意字符串——常见模式如下：

- `user:<id>` — 使单个用户的查询失效
- `tenant:<id>` — 使单个租户的查询失效
- `entity:<type>` — 使单个集合的查询失效
- `feature:<flag>` — 当功能开关切换时使其相关查询失效

单个缓存条目可以携带多个标签；使其中任一标签失效都会移除该条目。`cache.invalidate()` 也支持传入键的 `RegExp` 或 `'prefix*'` 字符串以进行模式匹配失效。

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

当用户悬停在链接上时，可以预取目标页面的数据，使目标视图即时渲染。`fetcher` 会接收到一个 `AbortSignal`；即使读取队列已满，`prefetchQuery` 也会加入同一键已在等待中的读取请求，否则在容量饱和时直接跳过而不分配缓存状态（同时递增 `getReadStats().rejected`）。

## 缓存统计 {#cache-stats}

链式的 `HttpCacheManager` 暴露了命中/未命中统计信息：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可在开发工具或指标仪表盘中展示这些数据。

## 与 React Query 的一致性 {#react-query-parity}

netron-react 的 QueryCache API 在高层设计上刻意保持与 TanStack Query 兼容——如果你使用过 React Query，心智模型可以直接沿用。主要差异在于：

- 缓存键固定为 `[service, method, args]`，而非自由格式。
- 底层由 netron-browser 驱动，而非原生 fetch。
- 通过 `useService` / `useQuery` Hooks 进行订阅；用法形态一致。

## 最佳实践 {#best-practices}

- **大多数读取查询使用 `staleTime` ≥ 30 s**——避免不必要的重复获取。
- **仪表盘与管理后台启用 `refetchOnWindowFocus: true`**——在切回标签页后保持数据新鲜。
- **对需要快速反馈的变更使用乐观更新**——但务必在完成后使缓存失效，以收敛至服务端真实状态。
- **变更后按合理的最宽泛键使缓存失效**——创建用户后使 `['users']` 失效，即可同时覆盖 `list`、`count` 和 `getUser` 的调用方。
- **非 React 客户端使用标签**——比键模式更容易理解和维护。
- **不要缓存变更类调用。** `delete` / `update` 永远不应从缓存中读取。

## 反模式 {#anti-patterns}

- **处处设置 `staleTime: 0`。** 这会让缓存形同虚设；每次组件挂载都会重新获取。
- **设置 `cacheTime: Infinity`。** 缓存会无限制增长；而且页面刷新后的首次调用本来就是冷启动。
- **在多个组件中手动写入缓存。** 请使用缓存失效机制；手动写入容易产生状态漂移。
- **缓存分页列表时未使用包含页码的键。** `[users, list, {page: 1}]` 和 `[users, list, {page: 2}]` 必须是彼此独立的键。
- **每次按键都触发失效。** 请进行防抖处理，或移至 `onBlur` 中执行。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 链式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多后端](./multi-backend.md) — 跨后端共享缓存
