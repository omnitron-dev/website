---
sidebar_position: 6
id: "zh/frontend/netron/caching"
slug: "/zh/docs/frontend/netron/caching"
title: "缓存"
description: "LRU 缓存、过期重验（stale-while-revalidate）与标签失效。"
locale: "zh"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# 缓存 {#caching}

netron-browser 通过其**流式 HTTP 接口**（`HttpCacheManager`）缓存 HTTP 响应；netron-react 则在其上层构建了支持 React 感知订阅的查询缓存。

## 两层缓存 {#two-cache-layers}

| 层级 | 适用场景 |
| ----- | ----------- |
| **netron-browser 流式缓存**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 客户端 |
| **netron-react QueryCache** | React 应用 —— 由 `useQuery` 使用 |

两者共享相同的 TTL / stale-while-revalidate / 标签失效语义。选择其中一层即可——不要重复缓存。

> 流式缓存需要在通过 `peer.queryFluentInterface(...)` 获取的服务上按次调用显式启用（`.cache(...)`）。基础的 `createClient()` / `HttpClient` 路径**不会**进行缓存（`NetronClientOptions.http` 没有缓存选项；仅多后端 `HttpBackendOptions` 保留了不起作用的遗留字段 `caching`/`cacheTTL`/`batching`）。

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
| `staleTime` | `0` | 数据在 N 毫秒内保持新鲜；处于新鲜状态时，挂载或订阅不会触发重新请求 |
| `cacheTime` | `5 * 60_000` | 最后一个订阅者卸载 N 毫秒后从缓存中清除 |
| `refetchOnWindowFocus` | `true` | 标签页重新获得焦点时重新请求 |
| `refetchOnReconnect` | `true` | WS / 网络重连时重新请求 |
| `refetchInterval` | `false` | 按毫秒定期重新请求（在多个观察者之间按 `(cache, delay, queryKey)` 共享同一个定时器；跳过进行中/排队中/退避期的触发以及无效或 `> 2_147_483_647` 毫秒的值） |
| `refetchIntervalInBackground` | `false` | 在标签页隐藏（`document.hidden`）时继续定时轮询 |
| `enabled` | `true` | 为 `false` 时跳过该查询 |
| `placeholderData` | — | 首次请求完成前的初始占位值 |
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

参数会进行深度相等比较——`{a:1, b:2}` 与 `{b:2, a:1}` 视为匹配。底层的键匹配和批处理辅助函数（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）也可以直接从 `@omnitron-dev/netron-react/cache` 导入。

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

TanStack 风格的过滤器方法位于 **client** 上；底层的读写方法位于 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所在对象 | 作用 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | 在不订阅的情况下读取缓存数据 |
| `getQueryCache().set(key, data)` | cache | 直接写入缓存，并取代该键当前正在进行的读取请求 |
| `getQueryCache().setError(key, error)` | cache | 在查询条目上记录显式的错误状态 |
| `getQueryCache().getReadStats()` | cache | 聚合读取准入计数器（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）——不包含键、用户或载荷数据 |
| `invalidateQueries(filters)` | client | 将匹配的常规查询和无限查询标记为过期，同时保留缓存值可见；活跃订阅者会重新请求（无限查询会按顺序刷新保留的分页并一起提交） |
| `removeQueries(filters)` | client | 从缓存中移除 |
| `cancelQueries(filters)` | client | 中止与过滤器匹配的正在进行的查询 |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | 在不渲染的情况下预热缓存；即使队列已满也会加入已经处于挂起状态的读取请求，否则在容量饱和时直接跳过而不分配缓存状态 |
| `resetQueryScope()` | client | 递增查询作用域修订号（`getQueryScopeRevision()`），清空查询与变更（mutation）缓存并通知提供者 |
| `clear()` | client | 清空全部内容 |

直接写入（`set`）和失效操作会取代正在进行的读取并触发取消信号，从而防止更早请求的延迟响应覆盖更新后的状态。每个查询快照都会追踪 `QueryRead`（`lastReadRevision: number` 和 `isReadConfirmed: boolean`）：`lastReadRevision` 在所有观察者之间按每次被接受的缓存读取单调递增，而本地写入（`set`/`update`）、`invalidate`、`setError`、重试退避（`onBackoff`）以及 SSR 水合会将 `isReadConfirmed` 清除为 `false`，但不会回滚 `lastReadRevision`。在保留数据且存在已记录错误的情况下重新挂载时，会呈现出 `'error'` 状态，而不会掩盖失败的后台读取。常规查询和无限查询存储各自的缓存条目，而客户端过滤方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）会使用同一个 `QueryFilters` 同时匹配两者。

### 账户与权限边界 {#account-and-permission-boundaries}

在传输层完成任何令牌刷新之后，最终的 `401` 或 `403` 响应会清除该精确查询键对应的常规条目和无限查询条目（包括保留的分页和游标），并丢弃通过 `keepPreviousData` 显示的任何副本。瞬时故障可能会保留上一次成功的响应可见，而一旦访问被拒绝，随后的故障将使结果保持为空。

当服务端在下一次读取之前推送访问权限已撤销事件时，请立即标记受影响的键：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 会取消该键的挂起读取，从而避免延迟响应重新填充缓存；在访问拒绝被缓存期间，直到后续发生成功的读取或显式写入前，观察者都会忽略 `initialData` 和 `placeholderData`。

从 Omnitron 0.4.42 起，`NetronReactClient` 会通过 `watchAuthScope` 自动监听其配置的 `AuthenticationClient`（使用 `WeakRef`，因此不会在内存中保留客户端引用），并在已认证作用域发生变化时（用户 ID、会话 ID、角色、权限、作用域、令牌类型/签发者/受众、不透明令牌或非空上下文元数据）重置查询和变更缓存。保留相同已验证作用域的常规令牌刷新会保持缓存完整。

当你的应用在认证令牌本身之外切换授权边界时（例如切换当前工作区、租户或组织），请在不中断传输连接的情况下显式重置缓存作用域：

- 在单后端 `NetronReactClient` 上调用 `client.resetQueryScope()`（`<NetronProvider>` 会以 `getQueryScopeRevision()` 作为其上下文子树的 key，因此观察者会干净地重新挂载，而传输所有权仍保留在 keyed 边界之外）。
- 向 `<MultiBackendProvider cacheScope={scopeRevision}>` 传递一个不透明的 `cacheScope` prop（租户/组织/权限修订号，绝不能是令牌）。
- 将当前工作区或租户包含在查询键中，并在跨越授权边界时禁用 `keepPreviousData`。
- 对于必须在 `pagehide`、标签页隐藏或窗口失焦时同步撤回内容的视图，请使用 [`useSensitiveQuery`](./react.md#usesensitivequery)。敏感变体存在于与普通 `useQuery` 条目隔离的私有缓存命名空间中（且不包含在 `dehydrate()` 中），在最后一个观察者卸载时立即过期，并且仍会被公开的 `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll` 以及 401/403 访问拒绝所撤销。

### 有界共享读取与取消 {#bounded-shared-reads-and-cancellation}

每个 `QueryCache` 都会在查询键合并之后、RPC 派发之前强制执行按缓存划分的 `QueryScheduler`。可以通过 `NetronReactClient` 上的 `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）或 `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` 来配置限制：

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

无效的限制会抛出 `RangeError`。超出 FIFO 队列的独立读取请求会以 `QueryCapacityError`（`retryable === false`）被拒绝，而重试会继续占用同一个准入槽位。`QueryCache` 还会将活跃的已启用读取者与被动监听器分开追踪：当最后一个已启用观察者卸载或被禁用时，非保留的后台读取会在一个微任务后中止（以保留 React StrictMode 及同级组件的重新订阅）。显式的 `refetch()`、`prefetchQuery()` 以及 `suspense: true` 的请求在卸载后仍会保持保留状态。

如需直接读取或以函数方式更新缓存值，请使用 `client.getQueryData(queryKey)` 和 `client.setQueryData(queryKey, updater)`（后者会向活跃观察者发出 `'queryUpdated'` 事件）：

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### 过滤模式 {#filter-patterns}

客户端的过滤方法接收一个 `QueryFilters` 对象——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 默认按前缀匹配；添加 `exact: true` 可进行精确匹配。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函数形式的 `predicate` 可以让你按存活时间、状态或任何自定义条件进行失效处理。

## 过期重验（Stale-while-revalidate） {#stale-while-revalidate}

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

结果中会暴露 `isStale`——组件可以在 stale-while-revalidate 运行期间显示一个不显眼的“正在刷新”指示器。

## 乐观更新 {#optimistic-updates}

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

通用模式：
1. **取消（Cancel）** —— 避免与正在进行的请求产生竞态。
2. **快照（Snapshot）** —— 用于回滚。
3. **乐观写入（Optimistic write）** —— 提供即时的 UI 反馈。
4. **出错时回滚（Rollback on error）** —— 恢复快照。
5. **落定后失效（Invalidate on settled）** —— 与服务端真实状态重新同步。

## 基于标签的失效 {#tag-based-invalidation}

对于非 React 的 HTTP 客户端，可以将 `HttpCacheManager` 挂载到 peer 上，并通过流式的 `.cache({ tags })` 为调用打上标签：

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

标签是任意字符串——常见模式包括：

- `user:<id>` —— 使单个用户的查询失效
- `tenant:<id>` —— 使单个租户的查询失效
- `entity:<type>` —— 使单个集合失效
- `feature:<flag>` —— 当某个特性开关切换时使其失效

单个缓存条目可以携带多个标签；使其中任一标签失效都会丢弃该条目，并分离任何匹配的正在进行的挂起读取。`cache.invalidate()` 还接受用于按模式失效的键 `RegExp` 或 `'prefix*'` 字符串。

`HttpCacheManager` 还暴露了一个在 `clear()` 时轮换的 `scope` 对象（用于撤销正在进行的填充请求并重置去重作用域）、用于合并具有相同缓存策略和排序后标签的并发未命中请求的 `getShared(key, fetcher, options, onEntry?, signal?)`，以及结合 `maxEntries` + `maxSizeBytes` 的按写入顺序淘汰机制（超大条目会绕过存储并清除该键上的任何旧值，而不会淘汰不相关的条目）。在 `QueryBuilder` 中，`.dedupe(intentId)` 会将进行中的请求去重作用域限定为 `(transport, cacheManager.scope, service, method, intent, optimistic)`（乐观写入仅在显式指定 `.dedupe(intentId)` 时才去重），`.optimistic()` 与 `.background()` 不能同时组合使用，且 `.invalidateOn(tags)` 会在成功时于发起该请求的 `cacheManager.scope` 内使标签失效一次。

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

当用户将指针悬停在链接上时，预取目标页面的数据即可实现即时渲染。`fetcher` 会接收一个 `AbortSignal`；即使读取队列已满，`prefetchQuery` 也会加入同一键上已处于挂起状态的读取请求，否则在容量饱和时直接跳过而不分配缓存状态（同时递增 `getReadStats().rejected`）。

## 缓存统计 {#cache-stats}

流式 `HttpCacheManager` 暴露了命中/未命中统计信息：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可用于在开发者工具或指标仪表板中展示。

## 与 React Query 的对齐程度 {#react-query-parity}

netron-react 的 QueryCache API 在高层设计上刻意保持与 TanStack Query 兼容——如果你使用过 React Query，心智模型可以无缝迁移。主要差异在于：

- 缓存键固定为 `[service, method, args]`，而非自由格式。
- 底层由 netron-browser 驱动，而非原生 fetch。
- 通过 `useService` / `useQuery` Hook 进行订阅；用法形态一致。

## 最佳实践 {#best-practices}

- 对于大多数读取查询，将 **`staleTime` 设为 ≥ 30 s** —— 可减少不必要的重复请求。
- 对于仪表板和管理界面，启用 **`refetchOnWindowFocus: true`** —— 在切换回标签页后保持数据新鲜。
- 对需要快速反馈的变更操作使用**乐观更新** —— 但务必在操作落定后执行失效，以与服务端真实状态收敛一致。
- 变更后**按合理的最大范围键进行失效** —— 创建用户后使 `['users']` 失效，可以一并覆盖 `list` + `count` + `getUser` 的调用方。
- **非 React 客户端使用标签** —— 比键模式更易于推理和维护。
- **不要缓存变更类调用。** `delete` / `update` 绝不应该从缓存中读取。

## 反模式 {#anti-patterns}

- **到处使用 `staleTime: 0`。**这会让缓存形同虚设；每次组件挂载都会重新发起请求。
- **`cacheTime: Infinity`。**缓存会无限增长；而且页面重新加载后的首次调用无论如何都是冷请求。
- **从多个组件手动写入缓存。**请改用缓存失效机制；手动写入容易导致数据不一致。
- **缓存分页列表时未使用区分页码的键。**
  `[users, list, {page: 1}]` 和 `[users, list, {page: 2}]` 必须是相互独立的键。
- **每次按键都触发失效。**请进行防抖处理或将其移至 `onBlur` 中执行。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多后端](./multi-backend.md) — 跨后端共享缓存
