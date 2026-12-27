---
sidebar_position: 11
id: "zh/frontend/netron/ssr"
slug: "/zh/docs/frontend/netron/ssr"
title: "服务端渲染（SSR）"
description: "服务端渲染——状态脱水（dehydrate）/ 水合（hydrate）与水合安全性。"
locale: "zh"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# 服务端渲染（SSR） {#ssr}

netron-react 通过在服务端序列化 QueryCache 并在客户端重新水合（rehydrate）来支持服务端渲染。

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

服务端的 `dehydrate()` 会（同步地，无需 `await`）返回缓存的普通对象快照。客户端的 `hydrate()` 方法则使用该快照填充全新的客户端缓存。

## 水合语义 {#hydration-semantics}

水合完成后：
- 来自服务端的缓存查询在挂载时**不会**重新请求（直到根据 `staleTime` 过期）。
- 订阅不会继承——它们会在客户端重新订阅。
- 变更（mutation）状态不会被脱水（它是请求局部的）。

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

当客户端渲染需要根据水合是否完成进行**分支判断**时：

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const isHydrated = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state entirely.
  // Reading it above this line would run it on the server too, where
  // `window` does not exist.
  if (!isHydrated) return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <Icon name={dark ? 'sun' : 'moon'} />;
}
```

这对于任何依赖仅限浏览器可用的状态（如 localStorage、`window.matchMedia` 等）的 UI 非常有用——在水合完成前渲染 `null`，以避免 SSR 与客户端之间出现不一致。

## 流式 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

对于流式渲染，建议在绑定数据的区块外包裹 `<Suspense>` 边界；向 `useQuery` 传入 `{ suspense: true }` 即可顺畅集成。

## 按用户脱水 {#per-user-dehydration}

对于需要身份验证的数据，请使用请求作用域的缓存。如果上游服务接受 Bearer 凭据，请将令牌配置在发起调用的 HTTP 客户端上，并将上游基础 URL 保存在受信任的服务端配置中。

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

页面中仅包含当前请求用户有权接收的数据。

## 从脱水中排除查询 {#excluding-queries-from-dehydration}

`dehydrate()` 不接受任何参数——它会自动只对**成功**的查询进行脱水。出错或正在进行中的查询会被跳过，以便客户端重新发起请求；变更状态则是请求局部的。若要将敏感条目排除在快照之外，请在脱水前将其从缓存中移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 打包体积考量 {#bundle-size-considerations}

浏览器端和 SSR 使用相同的包入口点。选择 `transport: 'http'` 会执行 HTTP 路径，从而避免在服务端打开套接字（socket）。最终的打包体积取决于具体的导入内容与打包器输出。

## 注意事项 {#caveats}

- **订阅不会持久保留。** 服务端不会发起订阅，将由客户端接管。
- **脱水时正在进行的乐观更新（optimistic mutation）** 会丢失——请先等待其完成。
- **时间敏感数据**（如时钟、“X 分钟前”）需要在外层元素上添加 `suppressHydrationWarning`，或使用基于 `useHydration` 的条件渲染。

## 最佳实践 {#best-practices}

- **预取首屏数据。** 不要对整个应用进行脱水——只选择用于填充初始渲染的查询。
- **按用户创建客户端实例。** 不要跨请求复用服务端客户端。
- **为脱水查询设置 `staleTime > 0`。** 否则客户端会在挂载后立即重新请求，使 SSR 失去意义。
- **对仅限浏览器的 UI 使用 `useHydration`。** 例如主题切换、地理位置、特性开关等，均应受其门控。

## 反模式 {#anti-patterns}

- **跨用户共享脱水后的缓存。** 这会导致数据泄露。
- **在服务端使用流式 WebSocket。** WebSocket 在水合前无法工作；缓存会重新水合，但实时订阅是在客户端启动的。
- **在没有对应服务端预取的情况下调用 `client.hydrate()`。** 此时缓存为空，只是平添复杂度而无实际收益。

## 另请参阅 {#see-also}

- [缓存](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` 的 SSR 语义
- [传输层](./transports.md) — 适用于边缘运行时的 HTTP 传输
