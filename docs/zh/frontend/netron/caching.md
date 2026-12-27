---
sidebar_position: 6
id: "zh/frontend/netron/caching"
slug: "/zh/docs/frontend/netron/caching"
title: "缓存"
description: "LRU 缓存、过期重验证（stale-while-revalidate）与标签失效。"
locale: "zh"
canonicalId: "frontend/netron/caching"
canonicalSha256: "d8b21813dec01133"
---

# 缓存 {#caching}

netron-browser 通过其**流式 HTTP 接口**（`HttpCacheManager`）缓存 HTTP 响应；netron-react 在其上叠加了一层具备 React 感知订阅能力的查询缓存。

## 两层缓存 {#two-cache-layers}

| 层级 | 适用场景 |
| ----- | ----------- |
| **netron-browser 流式缓存**（`HttpCacheManager`） | 原生 JS / Web Worker / 非 React HTTP 客户端 |
| **netron-react QueryCache** | React 应用 — 由 `useQuery` 使用 |

两者共享相同的 TTL / stale-while-revalidate / 标签失效语义。请任选其一——切勿双重缓存。

> 流式缓存需要在通过 `peer.queryFluentInterface(...)` 获取的服务上按调用显式启用（`.cache(...)`）。基础的 `createClient()` / `HttpClient` 路径**不会**进行缓存——其 `http.caching` / `http.cacheTTL` 选项目前处于未启用状态。

## netron-react QueryCache {#netron-react-querycache}

由每次 `useQuery` / `useService(...).x.useQuery` 自动使用：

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
| `cacheTime` | `5 * 60_000` | 最后一个订阅者卸载后 N 毫秒从缓存中清除 |
| `refetchOnMount` | `true` | 组件挂载并订阅该键时重新获取 |
| `refetchOnWindowFocus` | `false` | 标签页重新获得焦点时重新获取 |
| `refetchOnReconnect` | `true` | WS / 网络重连时重新获取 |
| `refetchInterval` | `false` | 定期重新获取的时间间隔（毫秒） |
| `enabled` | `true` | 为 `false` 时跳过查询 |
| `placeholderData` | — | 首次获取前的初始值 |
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

参数采用深度相等比较 — `{a:1, b:2}` 与 `{b:2, a:1}` 视为匹配。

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

TanStack 风格的过滤方法位于 **client** 上；底层读写方法位于 **QueryCache**（`client.getQueryCache()`）上：

| 方法 | 所属对象 | 作用 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | 不建立订阅直接读取缓存数据 |
| `getQueryCache().set(key, data)` | cache | 直接写入缓存并取代该键正在进行中的读取请求 |
| `getQueryCache().setError(key, error)` | cache | 在查询条目上记录显式错误状态 |
| `invalidateQueries(filters)` | client | 将匹配的常规查询和无限查询标记为过期，同时保留已缓存的值可见；活跃订阅者会重新获取（无限查询会按顺序刷新保留的页面并一起提交） |
| `removeQueries(filters)` | client | 从缓存中删除 |
| `cancelQueries(filters)` | client | 中止匹配过滤条件的进行中查询 |
| `prefetchQuery(key, fetcher)` | client | 不触发渲染直接预热缓存 |
| `clear()` | client | 清空所有缓存 |

直接写入（`set`）和失效操作会取代正在进行中的读取请求并发出取消信号，从而避免较早请求的延迟响应覆盖较新的状态。常规查询和无限查询存储各自独立的缓存条目，而 client 的过滤方法（`invalidateQueries`、`removeQueries`、`cancelQueries`）可通过相同的 `QueryFilters` 同时匹配这两类查询。

### 账号与权限边界 {#account-and-permission-boundaries}

在传输层完成任何令牌刷新后，最终的 `401` 或 `403` 响应会清除该精确查询键对应的常规条目和无限查询条目（包括保留的页面和游标），并丢弃通过 `keepPreviousData` 显示的任何副本。短暂的网络中断可以保留最后一次成功的响应继续可见，而一旦访问被拒绝，后续的中断将使结果保持为空。

当服务端在下一次读取前推送访问权限已撤销事件时，应立即标记受影响的键：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` 会取消该键的待处理读取请求，防止延迟响应重新填充缓存；同时在被拒绝状态缓存期间，观察者会忽略 `initialData` 和 `placeholderData`，直到后续出现成功的读取或显式写入为止。

在现有传输连接上更改认证凭据仍不会自动隔离 `QueryCache`。为防止在切换用户或撤销权限后显示另一个账号或角色的缓存读取结果：

- 当缓存视图可能跨越身份变更继续存在时，请在查询键中包含当前活跃账号或权限作用域。
- 在跨工作区或跨授权边界时禁用 `keepPreviousData`。
- 在登出或切换账号时，调用 `client.clear()`、构造新的 `NetronReactClient`，或使用新的 React `key` 重新挂载 `NetronProvider` / `MultiBackendProvider`。

如需以函数式方式修补缓存值，请先读取再设置：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### 过滤模式 {#filter-patterns}

client 的过滤方法接收一个 `QueryFilters` 对象 — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` 默认采用前缀匹配；如需精确匹配，请添加 `exact: true`。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

函数式的 `predicate` 形式允许你按存活时间、状态或任何自定义条件进行失效操作。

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

结果中暴露了 `isStale` — 组件可以在后台执行 stale-while-revalidate 期间展示一个轻量的“正在刷新”提示。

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
1. **取消**（Cancel），避免与进行中的获取请求产生竞态条件。
2. **快照**（Snapshot），用于回滚。
3. **乐观写入**（Optimistic write），提供即时 UI 反馈。
4. **出错时回滚**（Rollback on error）— 恢复快照。
5. **结束后失效**（Invalidate on settled）— 与服务端真实状态重新同步。

## 基于标签的失效 {#tag-based-invalidation}

对于非 React HTTP 客户端，请将 `HttpCacheManager` 挂载到 peer 上，并通过流式 `.cache({ tags })` 为调用打标签：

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

标签是任意字符串 — 典型模式包括：

- `user:<id>` — 使单个用户的查询失效
- `tenant:<id>` — 使单个租户的查询失效
- `entity:<type>` — 使单个集合失效
- `feature:<flag>` — 当特性开关翻转时使其失效

单个缓存条目可以携带多个标签；使其中任一标签失效都会清除该条目。`cache.invalidate()` 也支持传入键的 `RegExp` 或 `'prefix*'` 字符串进行基于模式的失效。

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

当用户将鼠标悬停在链接上时，预取目标页面的数据，使目标视图能够即时渲染。

## 缓存统计 {#cache-stats}

流式 `HttpCacheManager` 暴露了命中/未命中统计信息：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

可在开发者工具或指标仪表盘中展示这些数据。

## 与 React Query 的一致性 {#react-query-parity}

netron-react 的 QueryCache API 在高层设计上刻意与 TanStack Query 保持兼容 — 如果你用过 React Query，心智模型可以无缝迁移。主要差异在于：

- 缓存键固定为 `[service, method, args]`，而非自由格式。
- 底层由 netron-browser 驱动，而非原生 fetch。
- 通过 `useService` / `useQuery` hook 进行订阅；结构保持一致。

## 最佳实践 {#best-practices}

- 对大多数读取查询设置 **`staleTime` ≥ 30 s** — 减少不必要的重新获取。
- 对仪表盘和管理后台界面设置 **`refetchOnWindowFocus: true`** — 切回标签页后保持数据新鲜。
- 对需要快速反馈的变更使用**乐观更新** — 但务必在结束后执行失效，以与服务端真实状态收敛一致。
- 变更后**按合理的最大范围键进行失效** — 创建用户后使 `['users']` 失效，可同时覆盖 `list`、`count` 和 `getUser` 的调用方。
- **非 React 客户端使用标签** — 比键模式更易于推理和维护。
- **不要缓存变更类调用。** `delete` / `update` 绝不应该从缓存读取。

## 反模式 {#anti-patterns}

- **到处设置 `staleTime: 0`。** 这会让缓存形同虚设；每次挂载都会重新获取。
- **设置 `cacheTime: Infinity`。** 缓存会无限增长；而且页面重新加载后的首次调用本来就是冷启动。
- **从多个组件手动写入缓存。** 应当使用失效机制；手动写入容易产生状态漂移。
- **缓存分页列表却不使用区分页码的键。** `[users, list, {page: 1}]` 和 `[users, list, {page: 2}]` 必须是不同的键。
- **每次按键输入都触发失效。** 应当进行防抖（debounce）或移至 `onBlur` 时触发。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流式 `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [多后端](./multi-backend.md) — 跨后端共享缓存
