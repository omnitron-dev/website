---
sidebar_position: 11
id: "zh-tw/frontend/netron/ssr"
slug: "/zh-tw/docs/frontend/netron/ssr"
title: "伺服器端渲染 (SSR)"
description: "伺服器端渲染 — 脫水／注水與注水安全性。"
locale: "zh-tw"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "d39da7ff6cfb0f07"
---

# 伺服器端渲染 (SSR) {#ssr}

`netron-react` 透過在伺服器上序列化 `QueryCache`，並在用戶端重新注水（rehydrate）來支援伺服器端渲染。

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

伺服器的 `dehydrate()` 會傳回快取的純物件（plain-object）快照（同步執行，無需 `await`）。用戶端的 `hydrate()` 方法則會從該快照填充全新建立的用戶端快取。

## 注水語意 {#hydration-semantics}

完成注水後：
- 來自伺服器的快取查詢在掛載（mount）時**不會**重新擷取（直到依據 `staleTime` 變為過時為止）。`DehydratedState` 會省略 `QueryRead`，且 `hydrate()` 會將每個項目初始化為 `lastReadRevision: 0` 與 `isReadConfirmed: false` — 經過注水的 SSR 快照永遠不會斷言用戶端的讀取確認狀態。
- 訂閱（Subscription）不會跨端保留 — 它們會在用戶端重新建立訂閱。
- 變更（Mutation）狀態不會進行脫水（它是請求本地端專屬的狀態）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` 傳回的是 `{ isHydrating, markHydrated }`（`HydrationContextValue`），而非布林值。當用戶端渲染需要依據注水是否完成來進行**分支判斷**時，請解構出 `isHydrating`：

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

這對於任何依賴瀏覽器專屬狀態的 UI（例如 `localStorage`、`window.matchMedia` 等）非常有用 — 在完成注水前先渲染 `null`，即可避免 SSR 與用戶端之間的不一致。

## 串流 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

進行串流渲染時，建議在綁定資料的區塊周圍使用 `<Suspense>` 邊界；將 `{ suspense: true }` 傳遞給 `useQuery`，即可順暢整合。

## 依使用者區分的快取脫水 {#per-user-dehydration}

針對需要驗證的資料，請使用請求範圍（request-scoped）的快取。對於接受 Bearer 憑證的上游服務，請將 Token 設定在發出呼叫的 HTTP 用戶端上，並將上游基礎 URL 保存在受信任的伺服器設定中。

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

頁面中僅應包含發出請求的使用者有權限接收的資料。

## 從脫水中排除查詢 {#excluding-queries-from-dehydration}

`dehydrate()` 不接受任何參數 — 它會自動只對**成功**的一般查詢進行脫水。發生錯誤或進行中的查詢，以及所有 [`useSensitiveQuery`](./react.md#usesensitivequery) 項目（這些項目在 SSR 期間會傳回閒置狀態，並存放在私有的快取命名空間中）都會自動排除，且變更（Mutation）狀態屬於請求本地端。若要將其他一般快取項目排除在快照之外，請在脫水前將其移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 套件大小考量 {#bundle-size-considerations}

瀏覽器與 SSR 使用相同的套件進入點。選擇 `transport: 'http'` 會執行 HTTP 路徑，並避免在伺服器上開啟 Socket。最終的套件大小取決於匯入項目與打包工具的輸出。

## 注意事項 {#caveats}

- **訂閱不會持久保留。** 伺服器端不會啟動訂閱；改由用戶端接手建立。
- **樂觀更新變更（Optimistic mutations）** 若在脫水時仍處於進行中將會遺失 — 請先等待它們完成。
- **時間敏感資料**（如時鐘、「X 分鐘前」）需要在包裝元素上加上 `suppressHydrationWarning`，或採用由 `useHydration` 閘控的條件渲染。

## 最佳實務 {#best-practices}

- **預先擷取首屏（above-the-fold）資料。** 不要對整個應用程式進行脫水 — 只挑選填滿初始渲染畫面的查詢即可。
- **依使用者建立專屬用戶端。** 不要跨請求重複使用伺服器端用戶端。
- **為脫水查詢設定 `staleTime > 0`。** 否則用戶端會立即重新擷取資料，使 SSR 失去意義。
- **使用 `useHydration` 處理瀏覽器專屬 UI。** 主題切換、地理位置、功能旗標等都應加以閘控。

## 反模式 {#anti-patterns}

- **跨使用者共用脫水快取。** 這會導致資料外洩。
- **在伺服器上串流 WebSocket。** WebSocket 在注水前無法運作；快取會重新注水，但即時訂閱是在用戶端啟動的。
- **呼叫 `client.hydrate()` 卻沒有對應的伺服器預先擷取。** 快取是空的，這麼做只會徒增複雜度。

## 延伸閱讀 {#see-also}

- [快取機制](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR 語意
- [傳輸層](./transports.md) — 適用於邊緣執行時期（Edge Runtime）的 HTTP 傳輸
