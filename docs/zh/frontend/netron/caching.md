---
sidebar_position: 6
id: "zh/frontend/netron/caching"
slug: "/zh/docs/frontend/netron/caching"
title: "缓存"
description: "LRU 缓存、过期重验证（stale-while-revalidate）与标签失效。"
locale: "zh"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# 缓存 {#caching}

netron-browser 通过其**流式 HTTP 接口**（`HttpCacheManager`）缓存 HTTP 响应；netron-react 在其之上叠加了一层支持 React 感知订阅的查询缓存。

## 两层缓存 {#two-cache-layers}

| 层级 | 适用场景 |
| ---- | -------- |
| **netron-browser 流式缓存**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 客户端 |
| **netron-react QueryCache** | React 应用 —— 由 `useQuery` 使用 |

两者共享相同的 TTL / 过期重验证（stale-while-revalidate）/ 标签失效语义。选择其中一层即可——不要重复缓存。

> 流式缓存需要在通过 `peer.queryFluentInterface(...)` 获取的服务上按次调用显式开启（`.cache(...)`）。基础的 `createClient()` / `HttpClient` 路径**不会**进行缓存——其 `http.caching` / `http.cacheTTL` 选项目前不起作用。

## netron-react 的 QueryCache {#netron-react-querycache}

每个 `useQuery` / `useService(...).x.useQuery` 都会自动使用它：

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
| `staleTime` | `0` | 数据保持新鲜的毫秒数；在新鲜期内订阅不会重新拉取 |
| `cacheTime` | `5 * 60_000` | 最后一个订阅者卸载后在缓存中保留的毫秒数，超时后移除 |
| `refetchOnMount` | `true` | 当组件挂载并订阅此键时重新拉取 |
| `refetchOnWindowFocus` | `false` | 当标签页重新获得焦点时重新拉取 |
| `refetchOnReconnect` | `true` | 当 WS / 网络重新连接时重新拉取 |
| `refetchInterval` | `false` | 周期性重新拉取的间隔（毫秒） |
| `enabled` | `true` | 为 `false` 时跳过该查询 |
| `placeholderData` | — | 首次拉取完成前的初始占位值 |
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

参数按深度相等（deep-equal）比较 —— `{a:1, b:2}` 与 `{b:2, a:1}` 视为匹配。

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
| `getQueryCache().get(key)` | cache | 读取缓存数据而不创建订阅 |
| `getQueryCache().set(key, data)` | cache | 直接写入缓存 |
| `invalidateQueries(filters)` | client | 标记为过期 → 订阅者重新拉取 |
| `removeQueries(filters)` | client | 从缓存中移除 |
| `cancelQueries(filters)` | client | 中止匹配过滤器的进行中查询 |
| `prefetchQuery(key, fetcher)` | client | 在不渲染组件的情况下预热缓存 |
| `clear()` | client | 清空全部缓存 |

若要以函数式方式局部更新缓存值，请先读取再写入：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 过滤模式 {#filter-patterns}

client 的过滤方法接收一个 `QueryFilters` 对象 —— `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 默认执行前缀匹配；传入 `exact: true` 可进行精确匹配。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函数式的 `predicate` 形式允许你按存活时间、状态或任意自定义条件使其失效。

## 过期重验证（Stale-while-revalidate） {#stale-while-revalidate}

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

结果中会暴露 `isStale` —— 组件可以在过期重验证运行期间显示一个轻量的“刷新中”指示器。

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

模式步骤：
1. **取消（Cancel）**：避免与进行中的拉取请求产生竞态条件。
2. **快照（Snapshot）**：保存当前状态以便回滚。
3. **乐观写入（Optimistic write）**：提供即时的 UI 反馈。
4. **出错时回滚（Rollback on error）**：恢复快照数据。
5. **结束后失效（Invalidate on settled）**：与服务端真实数据重新同步。

## 基于标签的失效 {#tag-based-invalidation}

对于非 React HTTP 客户端，可将 `HttpCacheManager` 挂载到 peer 上，并通过流式的 `.cache({ tags })` 为调用打上标签：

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

- `user:<id>` —— 使单个用户的查询失效
- `tenant:<id>` —— 使单个租户的查询失效
- `entity:<type>` —— 使整个实体集合失效
- `feature:<flag>` —— 当特性开关切换时使其失效

单条缓存记录可以携带多个标签；使其中任意一个失效都会移除该记录。`cache.invalidate()` 也支持传入用于键匹配的 `RegExp` 或 `'prefix*'` 字符串来进行基于模式的失效。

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

当用户将鼠标悬停在链接上时预取目标数据，使目标页面能够即时渲染。

## 缓存统计 {#cache-stats}

流式 `HttpCacheManager` 暴露了命中/未命中统计信息：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可将其展示在开发者工具或指标监控面板中。

## 与 React Query 的一致性 {#react-query-parity}

netron-react 的 QueryCache API 在高层设计上刻意保持与 TanStack Query 兼容 —— 如果你用过 React Query，其心智模型可以直接沿用。主要区别在于：

- 缓存键为 `[service, method, args]`，而非自由格式。
- 底层由 netron-browser 驱动，而非原生 fetch。
- 通过 `useService` / `useQuery` Hook 进行订阅，返回形态相同。

## 最佳实践 {#best-practices}

- **对于大多数读取查询将 `staleTime` 设为 ≥ 30 秒** —— 减少不必要的重复拉取。
- **在仪表盘和管理界面中启用 `refetchOnWindowFocus: true`** —— 切回标签页时保持数据新鲜。
- **对需要快速反馈的变更操作使用乐观更新** —— 但务必在结束后执行失效，以与服务端真实状态收敛一致。
- **变更操作后按合理的最宽泛键进行失效** —— 例如创建用户后使 `['users']` 失效，可同时覆盖 `list`、`count` 和 `getUser` 的调用方。
- **非 React 客户端使用标签** —— 比基于键的模式更易于推理与维护。
- **不要缓存变更类调用。** `delete` / `update` 永远不应从缓存读取。

## 反模式 {#anti-patterns}

- **所有地方都设置 `staleTime: 0`。** 这会抵消缓存的作用，导致每次挂载都重新拉取。
- **设置 `cacheTime: Infinity`。** 缓存会无限制增长，而且页面刷新后的首次调用本来就是冷启动。
- **从多个组件手动写入缓存。** 应改用失效机制；多处手动写入容易导致状态漂移。
- **缓存分页列表却不使用包含页码的键。** `[users, list, {page: 1}]` 和 `[users, list, {page: 2}]` 必须是不同的键。
- **每次按键输入后都触发失效。** 应进行防抖处理，或移至 `onBlur` 时触发。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) —— 流式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) —— `useQuery` / `useMutation`
- [多后端](./multi-backend.md) —— 跨后端共享缓存
