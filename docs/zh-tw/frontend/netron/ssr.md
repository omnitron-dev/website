---
sidebar_position: 11
id: "zh-tw/frontend/netron/ssr"
slug: "/zh-tw/docs/frontend/netron/ssr"
title: "伺服器端渲染 (SSR)"
description: "伺服器端渲染 — dehydrate / hydrate 與水合（hydration）安全性。"
locale: "zh-tw"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# 伺服器端渲染 (SSR) {#ssr}

netron-react 支援伺服器端渲染（SSR），方式是在伺服器端序列化
QueryCache，並在用戶端重新水合（rehydrate）。

## 模式 — Next.js / Remix 風格 {#pattern--nextjs--remix-style}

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

伺服器端的 `dehydrate()` 會回傳快取的純物件（plain-object）快照
（同步執行 — 不需要 `await`）。用戶端的 `hydrate()` 方法會從該快照
填充全新的用戶端快取。

## 水合（Hydration）語意 {#hydration-semantics}

水合之後：
- 來自伺服器的已快取查詢在掛載（mount）時**不會**重新擷取
  （直到依據 `staleTime` 變為過期為止）。
- 訂閱不會延續 — 它們會在用戶端重新訂閱。
- 異動（Mutation）狀態不會被脫水（它是請求區域性的）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` 回傳 `{ isHydrating, markHydrated }`（`HydrationContextValue`），
而非布林值。當用戶端渲染需要根據水合是否已完成來進行**分支判斷**時，
請解構出 `isHydrating`：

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

這對於任何依賴僅限瀏覽器狀態（localStorage、`window.matchMedia` 等）的
UI 非常有用 — 在水合完成前先渲染 `null`，以避免 SSR 與用戶端產生差異。

## 串流 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

進行串流渲染時，建議在綁定資料的區塊周圍使用 `<Suspense>` 邊界；
將 `{ suspense: true }` 傳遞給 `useQuery` 即可順暢整合。

## 依使用者進行脫水（Dehydration） {#per-user-dehydration}

對於需要驗證的資料，請使用請求範圍（request-scoped）的快取。對於接受
Bearer 憑證的上游服務，請將權杖放在發出呼叫的 HTTP 用戶端上，並將
上游基礎 URL 保存在受信任的伺服器組態中。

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

頁面中僅納入發出請求的使用者有權接收的資料。

## 從脫水（Dehydration）中排除查詢 {#excluding-queries-from-dehydration}

`dehydrate()` 不接受任何參數 — 它會自動只對**成功**的查詢進行脫水。
發生錯誤或進行中的查詢會被略過，讓用戶端重新發起請求，而異動狀態則僅限於
當前請求。若要避免敏感項目進入快照中，請在脫水前將它們從快取中移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 套件打包大小考量 {#bundle-size-considerations}

瀏覽器與 SSR 使用相同的套件進入點。選擇 `transport: 'http'` 會執行 HTTP
路徑，並避免在伺服器上開啟 Socket。打包大小取決於匯入內容與打包工具的輸出。

## 注意事項 {#caveats}

- **訂閱不會保留。** 伺服器端不會啟動訂閱；由用戶端接手處理。
- **脫水當下仍在進行中的樂觀異動（Optimistic mutations）**會遺失 —
  請先讓它們完成。
- **時間敏感資料**（時鐘、「X 分鐘前」）需要在包裝元素上設定
  `suppressHydrationWarning`，或使用受 `useHydration` 閘控（gated）的渲染方式。

## 最佳實踐 {#best-practices}

- **預先擷取首屏（above-the-fold）資料。** 不要對整個應用程式進行脫水 —
  請挑選填充初始渲染所需的查詢。
- **每位使用者獨立的用戶端。** 不要跨請求重複使用伺服器端用戶端。
- **為脫水查詢設定 `staleTime > 0`。** 否則用戶端會立即重新擷取，
  進而失去 SSR 的意義。
- **針對僅限瀏覽器的 UI 使用 `useHydration`。** 主題切換、地理位置、
  功能旗標（feature flags） — 請使用它來進行閘控。

## 反模式 {#anti-patterns}

- **跨使用者共用已脫水的快取。** 這會導致資料外洩。
- **在伺服器上串流 WebSocket。** WS 在水合前無法運作；
  快取會重新水合，但即時訂閱是在用戶端啟動的。
- **在沒有對應伺服器預先擷取的情況下呼叫 `client.hydrate()`。**
  快取是空的；你只是徒增複雜度而已。

## 延伸閱讀 {#see-also}

- [快取](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR 語意
- [傳輸層](./transports.md) — 適用於邊緣執行時期（edge runtimes）的 HTTP
