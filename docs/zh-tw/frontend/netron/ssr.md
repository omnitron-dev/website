---
sidebar_position: 11
id: "zh-tw/frontend/netron/ssr"
slug: "/zh-tw/docs/frontend/netron/ssr"
title: "伺服器端渲染 (SSR)"
description: "伺服器端渲染 — dehydrate / hydrate 與 hydration 安全性。"
locale: "zh-tw"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# 伺服器端渲染 (SSR) {#ssr}

netron-react 透過在伺服器端序列化 QueryCache 並在用戶端重新水合（rehydrate），以支援伺服器端渲染。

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

伺服器端的 `dehydrate()` 會（同步地，不需 `await`）回傳快取的純物件快照。用戶端的 `hydrate()` 方法則會從該快照填充全新用戶端的快取。

## Hydration 語意 {#hydration-semantics}

完成 hydration 之後：
- 來自伺服器的已快取查詢在掛載時**不會**重新擷取（直到依據 `staleTime` 過期為止）。
- 訂閱不會延續 — 它們會在用戶端重新訂閱。
- Mutation 狀態不會被脫水（它是請求區域性的狀態）。

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

當用戶端渲染需要根據 hydration 是否已完成來進行**分支判斷**時：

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

這對於任何依賴僅限瀏覽器端狀態（例如 localStorage、`window.matchMedia` 等）的 UI 非常有用 — 在完成 hydration 前先渲染 `null`，以避免 SSR 與用戶端輸出不一致。

## 串流 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

進行串流渲染時，建議在繫結資料的區塊周圍使用 `<Suspense>` 邊界；將 `{ suspense: true }` 傳遞給 `useQuery` 即可順暢整合。

## 依使用者區分的脫水 {#per-user-dehydration}

針對需要驗證的資料，請使用請求範圍（request-scoped）的快取。對於接受 Bearer 憑證的上游服務，請將權杖放在發起呼叫的 HTTP 用戶端上，並將上游基底 URL 保存在受信任的伺服器組態中。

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

頁面中僅可包含提出請求的使用者有權接收的資料。

## 從脫水中排除查詢 {#excluding-queries-from-dehydration}

`dehydrate()` 不接受任何參數 — 它會自動只對**成功**的查詢進行脫水。發生錯誤或仍在進行中的查詢會被略過，讓用戶端重新發起全新請求，而 mutation 狀態則屬於請求區域性狀態。若要將敏感項目排除在快照之外，請在脫水前先將它們從快取中移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 套件體積考量 {#bundle-size-considerations}

瀏覽器與 SSR 共用同一個套件進入點。選擇 `transport: 'http'` 會執行 HTTP 路徑，並避免在伺服器端開啟 Socket。最終的套件體積取決於匯入的內容與打包工具的輸出。

## 注意事項 {#caveats}

- **訂閱不會持續保留。** 在伺服器端不會啟動訂閱；由用戶端接手處理。
- 在脫水當下仍在進行中的**樂觀更新（Optimistic mutations）**將會遺失 — 請先等待它們完成。
- **具時效性的資料**（例如時鐘、「X 分鐘前」）需要在外層元素加上 `suppressHydrationWarning`，或採用受 `useHydration` 閘控的渲染方式。

## 最佳實務 {#best-practices}

- **預先擷取首屏（above-the-fold）資料。** 不要將整個應用程式的快取都脫水 — 請挑選填滿初始畫面所需的查詢。
- **為每位使用者建立獨立的用戶端。** 不要跨請求重複使用伺服器端用戶端實例。
- **為脫水查詢設定 `staleTime > 0`。** 否則用戶端會立即重新擷取，失去 SSR 的意義。
- **為僅限瀏覽器端的 UI 使用 `useHydration`。** 佈景主題切換、地理位置、功能旗標 — 請用它進行閘控。

## 反模式 {#anti-patterns}

- **跨使用者共用脫水後的快取。** 這會導致資料外洩。
- **在伺服器端串流 WebSocket。** WebSocket 在 hydration 之前無法運作；快取會重新水合，但即時訂閱會在用戶端啟動。
- **沒有對應伺服器預先擷取卻呼叫 `client.hydrate()`。** 快取是空的；這只是徒增複雜度。

## 延伸閱讀 {#see-also}

- [快取](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR 語意
- [傳輸層](./transports.md) — 適用於邊緣執行時期的 HTTP
