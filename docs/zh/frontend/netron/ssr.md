---
sidebar_position: 11
id: "zh/frontend/netron/ssr"
slug: "/zh/docs/frontend/netron/ssr"
title: "服务端渲染（SSR）"
description: "服务端渲染 — dehydrate / hydrate 与水合安全性。"
locale: "zh"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# 服务端渲染（SSR） {#ssr}

netron-react 通过在服务端序列化 QueryCache 并在客户端重新水合，来提供服务端渲染支持。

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

服务端的 `dehydrate()` 会同步返回一个缓存的纯对象快照（无需 `await`）。客户端的 `hydrate()` 方法则利用该快照填充新建客户端的缓存。

## 水合语义 {#hydration-semantics}

水合完成后：
- 来自服务端的已缓存查询在挂载时**不会**重新请求（直到根据 `staleTime` 过期为止）。
- 订阅状态不会延续——它们会在客户端重新订阅。
- 变更（Mutation）状态不会被脱水（它仅限当前请求局部有效）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` 返回 `{ isHydrating, markHydrated }`（`HydrationContextValue`），而非布尔值。当客户端渲染需要根据水合是否完成来进行**分支判断**时，请解构 `isHydrating`：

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

这适用于任何依赖仅限浏览器状态（如 localStorage、`window.matchMedia` 等）的 UI——在水合完成前先渲染 `null`，以避免服务端渲染与客户端输出不一致。

## 流式 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

在流式渲染场景下，建议在绑定数据的区块外层使用 `<Suspense>` 边界；只需向 `useQuery` 传入 `{ suspense: true }`，即可实现无缝集成。

## 按用户脱水 {#per-user-dehydration}

对于需要身份认证的数据，请使用请求作用域的缓存。如果上游服务接受 Bearer 凭据，请将令牌配置在发起调用的 HTTP 客户端上，并将上游基础 URL 保存在受信任的服务端配置中。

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

仅在页面中包含当前请求用户有权接收的数据。

## 从脱水中排除查询 {#excluding-queries-from-dehydration}

`dehydrate()` 不接受任何参数——它会自动仅脱水**成功**的查询。出错或进行中的查询会被跳过，以便客户端重新发起请求，而变更状态仅限请求局部有效。若要将敏感条目排除在快照之外，请在脱水前将其从缓存中移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 包体积考量 {#bundle-size-considerations}

浏览器端与 SSR 使用相同的包入口点。选择 `transport: 'http'` 会走 HTTP 路径，从而避免在服务端打开 Socket 连接。最终的包体积取决于实际的导入内容与打包器输出。

## 注意事项 {#caveats}

- **订阅状态不会保留。** 服务端不会发起订阅，由客户端接管并建立订阅。
- 在脱水时仍处于进行中的**乐观变更（Optimistic mutations）**将会丢失——请先等待其完成。
- **时间敏感数据**（如时钟、“X 分钟前”）需要在包裹元素上设置 `suppressHydrationWarning`，或使用受 `useHydration` 门控的渲染方式。

## 最佳实践 {#best-practices}

- **预取首屏数据。** 不要对整个应用进行脱水——仅挑选用于填充初始渲染的查询。
- **为每个用户创建独立的客户端。** 不要在多个请求之间复用同一个服务端客户端实例。
- **为脱水查询设置 `staleTime > 0`。** 否则客户端会立即重新请求，使 SSR 失去意义。
- **使用 `useHydration` 控制仅限浏览器的 UI。** 如主题切换、地理位置、特性开关等，均应进行门控处理。

## 反模式 {#anti-patterns}

- **在用户之间共享脱水缓存。** 这会导致数据泄露。
- **在服务端使用流式 WebSocket。** WebSocket 在水合前无法工作；缓存会完成重新水合，但实时订阅会在客户端启动。
- **调用 `client.hydrate()` 却没有对应的服务端预取。** 此时缓存为空，只会白白增加复杂度。

## 另请参阅 {#see-also}

- [缓存](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR 语义
- [传输层](./transports.md) — 面向边缘运行时的 HTTP 传输
