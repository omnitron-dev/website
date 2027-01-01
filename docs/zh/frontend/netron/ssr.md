---
sidebar_position: 11
id: "zh/frontend/netron/ssr"
slug: "/zh/docs/frontend/netron/ssr"
title: "服务端渲染 (SSR)"
description: "服务端渲染 —— dehydrate / hydrate 与水合安全性。"
locale: "zh"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# 服务端渲染 (SSR) {#ssr}

`netron-react` 通过在服务端序列化 QueryCache 并在客户端重新水合（rehydrate）来支持服务端渲染。

## 模式 —— Next.js / Remix 风格 {#pattern--nextjs--remix-style}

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
    const c = new NetronReactClient({
      url: new URL('/api', window.location.origin).href,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache from server
    return c;
  });

  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

服务端的 `dehydrate()` 会同步返回缓存的纯对象快照（无需 `await`）。客户端的 `hydrate()` 方法则使用该快照填充全新的客户端缓存。

## 水合语义 {#hydration-semantics}

水合之后：
- 来自服务端的已缓存查询**不会**在挂载时重新获取（直到根据 `staleTime` 过期）。`DehydratedState` 会省略 `QueryRead`，且 `hydrate()` 会将每个条目初始化为 `lastReadRevision: 0` 和 `isReadConfirmed: false` —— 经水合的 SSR 快照永远不会断言客户端的读取确认状态。
- 订阅不会跨端延续 —— 它们会在客户端重新订阅。
- 变更（Mutation）状态不会被脱水（它是请求级局部状态）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` 返回 `{ isHydrating, markHydrated }`（`HydrationContextValue`），而不是一个布尔值。当客户端渲染需要根据水合是否完成进行**分支**判断时，解构出 `isHydrating`：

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

这对于任何依赖仅限浏览器可用的状态（如 localStorage、`window.matchMedia` 等）的 UI 都非常有用 —— 在水合完成前渲染 `null`，以避免 SSR 与客户端输出不一致。

## 流式 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

对于流式渲染，建议在绑定数据的区块外层使用 `<Suspense>` 边界；向 `useQuery` 传入 `{ suspense: true }` 即可顺畅集成。

## 按用户脱水 {#per-user-dehydration}

对需要身份认证的数据请使用请求作用域的缓存。对于接受 Bearer 凭证的上游服务，请将令牌配置在发起调用的 HTTP 客户端上，并将上游基础 URL 保存在受信任的服务端配置中。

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

`dehydrate()` 不接受任何参数 —— 它会自动仅对**成功**的常规查询进行脱水。出错或正在进行中的查询以及所有 [`useSensitiveQuery`](./react.md#usesensitivequery) 条目（在 SSR 期间返回 idle 并位于私有缓存命名空间中）都会被自动排除，且变更状态属于请求级局部状态。若要将额外的普通缓存条目排除在快照之外，请在脱水前将其移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 打包体积考量 {#bundle-size-considerations}

浏览器端和 SSR 共用同一个包入口。选择 `transport: 'http'` 会走 HTTP 路径，避免在服务端打开套接字。打包体积取决于具体导入和打包器输出。

## 注意事项 {#caveats}

- **订阅不会持久保留。** 服务端不会发起订阅；由客户端接管。
- **脱水时尚未完成的乐观变更（Optimistic mutation）** 会丢失 —— 请先等待其完成。
- **时间敏感数据**（如时钟、“X 分钟前”）需要在外层元素上添加 `suppressHydrationWarning`，或使用受 `useHydration` 门控的渲染方式。

## 最佳实践 {#best-practices}

- **预取首屏数据。** 不要对整个应用进行脱水 —— 仅挑选填充初始渲染所需的查询。
- **按用户创建客户端实例。** 不要跨请求复用服务端客户端实例。
- **为脱水查询设置 `staleTime > 0`。** 否则客户端会立即重新获取数据，使 SSR 失去意义。
- **对仅限浏览器的 UI 使用 `useHydration`。** 主题切换、地理位置、特性开关等都应进行门控处理。

## 反模式 {#anti-patterns}

- **跨用户共享脱水后的缓存。** 这会导致数据泄漏。
- **在服务端使用流式 WebSocket。** WebSocket 在水合前无法工作；缓存会重新水合，但实时订阅在客户端才会启动。
- **没有对应服务端预取却调用 `client.hydrate()`。** 此时缓存为空，只是徒增复杂度。

## 另请参阅 {#see-also}

- [缓存](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` 的 SSR 语义
- [传输层](./transports.md) — 面向边缘运行时的 HTTP 传输
