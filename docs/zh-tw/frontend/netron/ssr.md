---
sidebar_position: 11
id: "zh-tw/frontend/netron/ssr"
slug: "/zh-tw/docs/frontend/netron/ssr"
title: "伺服器端算繪（SSR）"
description: "伺服器端算繪 — dehydrate / hydrate 與水合（hydration）安全性。"
locale: "zh-tw"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "05d05fa15bc76ea4"
---

# 伺服器端算繪（SSR） {#ssr}

netron-react 支援伺服器端算繪（SSR），作法是在伺服器端將 QueryCache 序列化，並在用戶端重新水合（rehydrate）。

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

伺服器端的 `dehydrate()` 會傳回快取的純物件（plain-object）快照（同步執行——不需 `await`）。用戶端的 `hydrate()` 方法則會根據該快照填充新建立的用戶端快取。

## 水合語意 {#hydration-semantics}

完成水合後：
- 來自伺服器的快取查詢在掛載時**不會**重新擷取（直到依據 `staleTime` 變為過時為止）。
- 訂閱（Subscription）不會延續過來——它們會在用戶端重新訂閱。
- 變更（Mutation）狀態不會進行脫水（僅限於單次請求本地端）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` 傳回的是 `{ isHydrating, markHydrated }`（`HydrationContextValue`），而非布林值。當用戶端算繪需要根據水合是否完成來進行**條件分支**時，請解構取得 `isHydrating`：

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

這對於任何依賴瀏覽器專屬狀態（例如 localStorage、`window.matchMedia` 等）的 UI 都非常實用——在水合完成前先算繪 `null`，即可避免 SSR 與用戶端的結果不一致。

## 串流 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

進行串流時，建議在資料繫結的區塊周圍使用 `<Suspense>` 邊界；將 `{ suspense: true }` 傳入 `useQuery` 即可流暢整合。

## 個別使用者的脫水處理 {#per-user-dehydration}

針對需要驗證的資料，請使用請求範圍（request-scoped）的快取。對於接受 Bearer 憑證的上游服務，請將權杖設定在發起呼叫的 HTTP 用戶端上，並將上游基礎 URL 保存在受信任的伺服器組態中。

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

頁面中僅可包含該請求使用者有權接收的資料。

## 從脫水處理中排除查詢 {#excluding-queries-from-dehydration}

`dehydrate()` 不接受任何參數——它會自動僅對**成功**的一般查詢進行脫水。發生錯誤或仍在進行中的查詢，以及所有 [`useSensitiveQuery`](./react.md#usesensitivequery) 項目（在 SSR 期間會傳回 idle 狀態，且位於私有快取命名空間中）都會自動被排除，而變更（mutation）狀態則是請求本地端專屬。若要將其他一般快取項目排除在快照之外，請在脫水前將它們移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 打包大小考量 {#bundle-size-considerations}

瀏覽器與 SSR 使用相同的套件進入點。選擇 `transport: 'http'` 會執行 HTTP 路徑，並避免在伺服器端開啟 Socket。打包大小取決於匯入的項目與打包工具的輸出結果。

## 注意事項 {#caveats}

- **訂閱不會持續保留。** 伺服器端不會啟動訂閱；由用戶端接手處理。
- **樂觀變更（Optimistic mutations）** 若在脫水當下仍在進行中將會遺失——請先讓它們完成。
- **時間敏感資料**（時鐘、「X 分鐘前」）需要在包裝元素上加上 `suppressHydrationWarning`，或採用 `useHydration` 閘控算繪。

## 最佳實踐 {#best-practices}

- **預先擷取首屏（above-the-fold）資料。** 不要對整個應用程式進行脫水——僅挑選填滿初始算繪所需的查詢。
- **為每位使用者建立獨立的用戶端。** 不要跨請求重複使用伺服器端用戶端。
- **為已脫水的查詢設定 `staleTime > 0`。** 否則用戶端會立即重新擷取，失去 SSR 的意義。
- **針對瀏覽器專屬 UI 使用 `useHydration`。** 主題切換、地理位置、功能旗標等——請加以閘控。

## 反模式 {#anti-patterns}

- **跨使用者共用已脫水的快取。** 這會導致資料外洩。
- **在伺服器上串流 WebSocket。** WS 在水合前無法運作；快取會重新水合，但即時訂閱是在用戶端啟動的。
- **在沒有對應伺服器預先擷取的情況下呼叫 `client.hydrate()`。** 快取會是空的；這只會徒增複雜度。

## 延伸閱讀 {#see-also}

- [快取機制](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` 的 SSR 語意
- [傳輸層](./transports.md) — 適用於邊緣執行時期（edge runtimes）的 HTTP
