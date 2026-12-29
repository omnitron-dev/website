---
sidebar_position: 11
id: "zh/frontend/netron/ssr"
slug: "/zh/docs/frontend/netron/ssr"
title: "服务端渲染（SSR）"
description: "服务端渲染——脱水（dehydrate）/ 水合（hydrate）与水合安全。"
locale: "zh"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "05d05fa15bc76ea4"
---

# 服务端渲染（SSR） {#ssr}

netron-react 支持服务端渲染，方法是在服务端序列化 QueryCache，并在客户端进行重新水合（rehydrate）。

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

  // Prefetch everything the page needs:
  const users    = client.service<UserService>('users');
  const projects = client.service<ProjectService>('projects');
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], () => users.list.call({ filter: 'active' }));
  await client.prefetchQuery(['projects', 'getMine'], () => projects.getMine.call());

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

服务端的 `dehydrate()` 会（同步地，无需 `await`）返回缓存的普通对象快照。客户端的 `hydrate()` 方法则使用该快照填充全新的客户端缓存。

## 水合语义 {#hydration-semantics}

水合完成后：
- 来自服务端的缓存查询在组件挂载时**不会**重新请求（直到根据 `staleTime` 变为过期状态）。
- 订阅不会跨端保留——它们会在客户端重新订阅。
- 变更（Mutation）状态不会被脱水（它是请求级本地状态）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` 返回的是 `{ isHydrating, markHydrated }`（`HydrationContextValue`），而不是一个布尔值。当客户端渲染需要根据水合是否完成进行**分支判断**时，解构 `isHydrating` 即可：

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

这适用于任何依赖仅限浏览器状态（如 localStorage、`window.matchMedia` 等）的 UI——在水合完成前返回 `null`，以避免服务端渲染与客户端渲染结果不一致。

## 流式 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

对于流式渲染，建议在绑定数据的区块外包裹 `<Suspense>` 边界；向 `useQuery` 传入 `{ suspense: true }` 即可顺畅集成。

## 按用户隔离的脱水 {#per-user-dehydration}

对于需要鉴权的数据，请使用请求作用域的缓存。如果上游服务接受 Bearer 凭据，请将令牌配置在发起调用的 HTTP 客户端上，并将上游基础 URL 保存在受信任的服务端配置中。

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

`dehydrate()` 不接受参数——它会自动仅脱水**成功**的常规查询。出错或进行中的查询，以及所有 [`useSensitiveQuery`](./react.md#usesensitivequery) 条目（其在 SSR 期间返回空闲状态并存储在私有缓存命名空间中）都会被自动排除，而变更状态则是请求级本地状态。若需将其他普通缓存条目排除在快照之外，请在脱水前将其移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 包体积考量 {#bundle-size-considerations}

浏览器端和 SSR 使用相同的包入口点。选择 `transport: 'http'` 会走 HTTP 路径，避免在服务端打开 socket 连接。最终的包体积取决于实际导入的内容与打包器输出。

## 注意事项 {#caveats}

- **订阅不会持久化。** 服务端不会发起订阅，由客户端接管。
- 脱水时正在进行中的**乐观更新（Optimistic mutations）**会丢失——请先等待其完成。
- **时间敏感数据**（时钟、“X 分钟前”）需要在外层元素上添加 `suppressHydrationWarning`，或使用基于 `useHydration` 的条件渲染。

## 最佳实践 {#best-practices}

- **预取首屏数据。** 不要脱水整个应用——仅挑选填充初始渲染所需的查询。
- **按用户创建客户端实例。** 不要跨请求复用服务端客户端实例。
- **为需要脱水的查询设置 `staleTime > 0`。** 否则客户端会立即重新请求，使 SSR 失去意义。
- **使用 `useHydration` 控制仅限浏览器的 UI。** 主题切换、地理位置、功能开关等都应受其门控。

## 反模式 {#anti-patterns}

- **跨用户共享脱水后的缓存。** 这会导致数据泄露。
- **在服务端流式传输 WebSocket。** WebSocket 在水合完成前无法工作；缓存会正常重新水合，但实时订阅是在客户端启动的。
- **调用 `client.hydrate()` 却没有对应的服务端预取。** 缓存是空的，徒增复杂度。

## 另请参阅 {#see-also}

- [缓存](./caching.md) —— `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) —— `useQuery` 的 SSR 语义
- [传输层](./transports.md) —— 面向边缘运行时的 HTTP 传输
