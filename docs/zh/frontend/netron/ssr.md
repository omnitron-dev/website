---
sidebar_position: 11
id: "zh/frontend/netron/ssr"
slug: "/zh/docs/frontend/netron/ssr"
title: "服务端渲染（SSR）"
description: "服务端渲染 — dehydrate / hydrate 与水合安全性。"
locale: "zh"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# 服务端渲染（SSR） {#ssr}

netron-react 通过在服务端序列化 QueryCache 并在客户端重新注水来支持服务端渲染。

## 模式 — Next.js / Remix 风格 {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs via client.invoke():
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], (signal) =>
    client.invoke('users', 'list', [{ filter: 'active' }], { signal }),
  );
  await client.prefetchQuery(['projects', 'getMine'], (signal) =>
    client.invoke('projects', 'getMine', [], { signal }),
  );

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const baseUrl =
      typeof window !== 'undefined'
        ? new URL('/api', window.location.origin).href
        : process.env.API_URL!;
    const c = new NetronReactClient({
      url: baseUrl,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache immediately for first render
    return c;
  });

  return (
    <NetronProvider client={client} dehydratedState={dehydratedState}>
      <Outlet />
    </NetronProvider>
  );
}
```

服务端的 `dehydrate()` 会同步返回一个缓存的纯对象快照（无需 `await`）。在首次渲染前调用 `client.hydrate(dehydratedState)` 会填充缓存，而将 `dehydratedState` 传递给 `<NetronProvider>` 则会驱动 `useHydration().isHydrating` 并防止水合过程因查询作用域重置而受影响（如果不传该 prop，`useHydration().isHydrating` 将始终保持为 `false`）。

## 水合语义 {#hydration-semantics}

水合完成后：
- 来自服务端的缓存查询**不会**在挂载时重新请求（直到根据 `staleTime` 过期）。`DehydratedState` 省略了 `QueryRead`，且 `hydrate()` 会将每个条目的 `lastReadRevision` 初始化为 `0`、`isReadConfirmed` 初始化为 `false` —— 经水合的 SSR 快照绝不会声明客户端已确认读取。
- 订阅不会沿用 —— 它们会在客户端重新建立订阅。
- 变更（Mutation）状态不会被脱水（它仅限当前请求本地有效）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` 返回的是 `{ isHydrating, markHydrated }`（即 `HydrationContextValue`），而不是布尔值。当客户端渲染需要根据水合是否完成来**分支**处理时，请解构出 `isHydrating`：

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const { isHydrating } = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state while hydrating
  // (or on the server, where `window` does not exist).
  if (isHydrating || typeof window === 'undefined') return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <span>{dark ? 'dark' : 'light'}</span>;
}
```

这适用于任何依赖仅限浏览器端状态（如 localStorage、`window.matchMedia` 等）的 UI —— 在完成水合前返回 `null`，以避免 SSR 与客户端渲染结果不一致。

## 流式 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

对于流式渲染，建议在绑定数据的区域外包裹 `<Suspense>` 边界；向 `useQuery` 传入 `{ suspense: true }` 即可无缝集成。

## 按用户隔离脱水 {#per-user-dehydration}

对于需要鉴权的数据，请使用请求作用域的缓存。如果上游服务接受 Bearer 凭据，请将令牌配置在发起请求的 HTTP 客户端上，并将上游基础 URL 保存在受信任的服务端配置中。

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { NetronReactClient } from '@omnitron-dev/netron-react';

async function prefetchWorkspace(apiUrl: string, accessToken: string) {
  const rpc = new HttpClient({
    url: apiUrl,
    redirect: 'error',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const client = new NetronReactClient({ url: apiUrl, transport: 'http' });
  await rpc.connect();
  try {
    await client.prefetchQuery(['workspace', 'current'], () =>
      rpc.invoke('Workspace', 'current', []),
    );
    return client.dehydrate();
  } finally {
    await rpc.disconnect();
  }
}
```

仅在页面中包含请求用户有权接收的数据。

## 从脱水中排除查询 {#excluding-queries-from-dehydration}

`dehydrate()` 不接受任何参数 —— 它会自动仅对**成功**的常规查询进行脱水。出错或进行中的查询以及所有 [`useSensitiveQuery`](./react.md#usesensitivequery) 条目（在 SSR 期间返回 idle 并存放在私有缓存命名空间中）都会被自动排除，且变更状态仅限当前请求本地有效。如需将额外的普通缓存条目排除在快照之外，请在脱水前将其移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 包体积考量 {#bundle-size-considerations}

浏览器和 SSR 使用相同的包入口。选择 `transport: 'http'` 会走 HTTP 路径，避免在服务端打开 Socket 连接。实际包体积取决于具体导入内容以及打包器的输出。

## 注意事项 {#caveats}

- **订阅不会持久化。** 服务端不会发起订阅，由客户端接管。
- **脱水时仍在进行中的乐观变更（Optimistic mutations）**会丢失 —— 请先等待其完成。
- **时间敏感数据**（如时钟、“X 分钟前”）需要在外层元素上添加 `suppressHydrationWarning`，或使用基于 `useHydration` 门控的渲染。

## 最佳实践 {#best-practices}

- **预取首屏数据。** 不要对整个应用做脱水 —— 只挑选填充初始渲染所需的查询。
- **按用户创建客户端实例。** 不要跨请求复用服务端客户端。
- **为脱水查询设置 `staleTime > 0`。** 否则客户端会立即重新请求，使 SSR 失去意义。
- **使用 `useHydration` 门控仅限浏览器端的 UI。** 主题切换、地理位置、特性开关等均应通过它来控制。

## 反模式 {#anti-patterns}

- **跨用户共享脱水缓存。** 这会导致数据泄露。
- **在服务端进行流式 WebSocket 传输。** WebSocket 在水合完成前无法工作；缓存会完成注水，但实时订阅会在客户端启动。
- **在没有匹配服务端预取的情况下调用 `client.hydrate()`。** 此时缓存为空，只会徒增复杂度而无实际收益。

## 另请参阅 {#see-also}

- [缓存](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` 的 SSR 语义
- [传输层](./transports.md) — 适用于边缘运行时的 HTTP 传输
