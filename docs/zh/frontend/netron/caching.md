---
sidebar_position: 6
id: "zh/frontend/netron/caching"
slug: "/zh/docs/frontend/netron/caching"
title: "缓存"
description: "LRU 缓存、过期重验证（stale-while-revalidate）与标签失效。"
locale: "zh"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# 缓存 {#caching}

netron-browser 通过其**流式 HTTP 接口**（`HttpCacheManager`）缓存 HTTP 响应；netron-react 则在其上叠加了一层具备 React 感知订阅机制的查询缓存。

## 两层缓存 {#two-cache-layers}

| 层级 | 适用场景 |
| ----- | ----------- |
| **netron-browser 流式缓存**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 客户端 |
| **netron-react QueryCache** | React 应用 — 由 `useQuery` 使用 |

两者共享相同的 TTL / 过期重验证（stale-while-revalidate） / 标签失效语义。请二选一，切勿重复缓存。

> 流式缓存需要在通过 `peer.queryFluentInterface(...)` 获取的服务上按次调用显式启用（`.cache(...)`）。基本的 `createClient()` / `HttpClient` 路径**不会**进行缓存 — 其 `http.caching` / `http.cacheTTL` 选项目前处于未启用状态。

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
| `cacheTime` | `5 * 60_000` | 最后一个订阅者卸载后在缓存中保留的毫秒数，超时后清除 |
| `refetchOnMount` | `true` | 组件挂载并订阅该键时重新获取 |
| `refetchOnWindowFocus` | `true` | 标签页重新获得焦点时重新获取 |
| `refetchOnReconnect` | `true` | WebSocket / 网络重连时重新获取 |
| `refetchInterval` | `false` | 定期重新获取的间隔（毫秒） |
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

TanStack 风格的过滤方法挂载在**客户端（client）**上；底层的读写方法挂载在 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所属对象 | 作用 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | 不建立订阅直接读取缓存数据 |
| `getQueryCache().set(key, data)` | cache | 直接写入缓存并覆盖该键正在进行中的读取请求 |
| `getQueryCache().setError(key, error)` | cache | 在查询条目上显式记录错误状态 |
| `invalidateQueries(filters)` | client | 将匹配的普通查询和无限查询标记为过期，同时保留可见的缓存值；活跃订阅者会重新获取（无限查询会按顺序刷新保留的分页并一起提交） |
| `removeQueries(filters)` | client | 从缓存中移除 |
| `cancelQueries(filters)` | client | 中止匹配过滤条件的进行中查询 |
| `prefetchQuery(key, fetcher)` | client | 在不渲染的情况下预热缓存 |
| `clear()` | client | 清空所有缓存 |

直接写入（`set`）和失效操作会覆盖正在进行中的读取请求并触发取消信号，从而确保较早请求的延迟响应不会覆盖较新的状态。普通查询和无限查询各自存储独立的缓存条目，而客户端过滤方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）可通过相同的 `QueryFilters` 同时匹配两者。

### 账户与权限边界 {#account-and-permission-boundaries}

在传输层完成令牌刷新后，若最终仍返回 `401` 或 `403`，系统会清除该精确查询键对应的普通条目和无限查询条目（包括保留的分页和游标），并丢弃通过 `keepPreviousData` 展示的任何副本。短暂的网络中断可以继续保留上一次成功的响应，而一旦访问被拒绝，后续中断将使结果保持为空。

当服务端在下一次读取前推送了权限吊销事件时，请立即标记受影响的键：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 会取消该键上挂起的读取请求，避免延迟响应重新填充缓存；同时在被拒绝状态缓存期间，观察者会忽略 `initialData` 和 `placeholderData`，直到后续成功读取或显式写入为止。

在现有传输连接上更改认证凭据仍不会自动隔离 `QueryCache`。为防止在切换用户或吊销权限后仍显示先前账户或角色的缓存读取结果，请采取以下措施：

- 当缓存视图可能在身份变更后继续存在时，将当前活跃账户或权限作用域包含在查询键中。
- 跨越工作区或授权边界时禁用 `keepPreviousData`。
- 在登出或切换账户时调用 `client.clear()`、构造新的 `NetronReactClient`，或使用新的 React `key` 重新挂载 `NetronProvider` / `MultiBackendProvider`。

若要以函数式方式修补缓存值，请先读取再写入：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 过滤模式 {#filter-patterns}

客户端的过滤方法接收一个 `QueryFilters` 对象 — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 默认按前缀匹配；添加 `exact: true` 可改为精确匹配。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函数式的 `predicate` 形式允许你按缓存存活时间、状态或任意自定义条件执行失效操作。

## 过期重验证 {#stale-while-revalidate}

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

结果对象中暴露了 `isStale` — 组件可以在过期重验证（stale-while-revalidate）执行期间展示一个轻量的“刷新中”指示器。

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

标准模式：
1. **取消（Cancel）**：避免与正在进行中的请求产生竞态。
2. **快照（Snapshot）**：保存当前数据以便回滚。
3. **乐观写入（Optimistic write）**：提供即时的 UI 反馈。
4. **出错回滚（Rollback on error）**：恢复快照数据。
5. **结束后失效（Invalidate on settled）**：与服务端真实状态重新同步。

## 基于标签的失效 {#tag-based-invalidation}

对于非 React HTTP 客户端，将 `HttpCacheManager` 挂载到 peer，并通过流式接口 `.cache({ tags })` 为调用打上标签：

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

标签为任意字符串 — 常见模式如下：

- `user:<id>` — 使单个用户的查询失效
- `tenant:<id>` — 使单个租户的查询失效
- `entity:<type>` — 使单个集合失效
- `feature:<flag>` — 当特性开关切换时使其失效

单个缓存条目可以携带多个标签；使其中任意一个标签失效都会清除该条目。`cache.invalidate()` 也支持传入键的 `RegExp` 或 `'prefix*'` 字符串以实现基于模式的失效。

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

当用户将指针悬停在链接上时，预先获取目标数据，使目标页面能够即时渲染。

## 缓存统计 {#cache-stats}

流式 `HttpCacheManager` 暴露了命中/未命中统计信息：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可在开发者工具或指标仪表盘中展示这些数据。

## 与 React Query 的一致性 {#react-query-parity}

netron-react 的 QueryCache API 在高层设计上刻意保持与 TanStack Query 兼容 — 如果你用过 React Query，心智模型可以无缝迁移。主要区别在于：

- 缓存键固定为 `[service, method, args]`，而非自由格式。
- 底层由 netron-browser 驱动，而非原生 fetch。
- 通过 `useService` / `useQuery` Hooks 订阅；返回结构保持一致。

## 最佳实践 {#best-practices}

- 对大多数读取查询设置 **`staleTime` ≥ 30 s** — 减少不必要的重复请求。
- 为仪表盘和管理界面开启 **`refetchOnWindowFocus: true`** — 切回标签页后保持数据新鲜。
- 对需要即时反馈的变更使用**乐观更新** — 但务必在操作结束后触发失效，以与服务端真实状态保持一致。
- 变更后按**合理的最大范围键**执行失效 — 创建用户后使 `['users']` 失效，可同时覆盖 `list`、`count` 与 `getUser` 的调用方。
- 在非 React 客户端中**使用标签** — 比键模式更易于推理和维护。
- **不要缓存变更类调用。** `delete` / `update` 绝不应该从缓存读取结果。

## 反模式 {#anti-patterns}

- **处处使用 `staleTime: 0`。** 这会让缓存失去意义；每次挂载都会重新请求。
- **使用 `cacheTime: Infinity`。** 缓存会无限制增长；而且页面刷新后的首次调用本来就是冷启动。
- **在多个组件中手动写入缓存。** 应改用失效机制；手动写入容易导致数据不一致。
- **缓存分页列表时未在键中区分页码。** `[users, list, {page: 1}]` 与 `[users, list, {page: 2}]` 必须是不同的键。
- **每次按键输入都触发失效。** 应进行防抖处理或移至 `onBlur` 中执行。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多后端](./multi-backend.md) — 跨后端共享缓存
