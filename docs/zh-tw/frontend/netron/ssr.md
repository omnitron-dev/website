---
sidebar_position: 11
id: "zh-tw/frontend/netron/ssr"
slug: "/zh-tw/docs/frontend/netron/ssr"
title: "SSR 伺服器端渲染"
description: "伺服器端渲染 — dehydrate / hydrate 與水合安全性。"
locale: "zh-tw"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# SSR 伺服器端渲染 {#ssr}

netron-react 透過在伺服器端序列化 QueryCache，並在用戶端進行再水合（rehydrate），來支援伺服器端渲染。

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

伺服器端的 `dehydrate()` 會（同步地，無需 `await`）傳回快取的純物件快照。用戶端的 `hydrate()` 方法則會從該快照填入全新用戶端的快取。

## 水合語意 {#hydration-semantics}

水合之後：
- 來自伺服器的已快取查詢**不會**在掛載時重新擷取（直到依據 `staleTime` 過期為止）。`DehydratedState` 會省略 `QueryRead`，且 `hydrate()` 會將每個項目初始化為 `lastReadRevision: 0` 與 `isReadConfirmed: false` — 經水合的 SSR 快照絕不會斷言用戶端的讀取確認狀態。
- 訂閱不會延續 — 它們會在用戶端重新建立訂閱。
- 變更（mutation）狀態不會被脫水（它是請求區域性的）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` 會傳回 `{ isHydrating, markHydrated }`（`HydrationContextValue`），而非布林值。當用戶端渲染需要依據水合是否已完成進行**分支判斷**時，請解構 `isHydrating`：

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

這對於任何依賴瀏覽器專屬狀態（localStorage、`window.matchMedia` 等）的 UI 非常有用 — 在完成水合前先渲染 `null`，以避免 SSR 與用戶端產生差異。

## 串流 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

若使用串流渲染，建議在資料綁定區塊外層加上 `<Suspense>` 邊界；將 `{ suspense: true }` 傳入 `useQuery` 即可順暢整合。

## 每位使用者的個別脫水處理 {#per-user-dehydration}

針對已驗證資料請使用請求範圍的快取。對於接受 Bearer 憑證的上游服務，請將權杖放在發出呼叫的 HTTP 用戶端上，並將上游基礎 URL 保存在受信任的伺服器設定中。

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

頁面中僅納入請求使用者有權接收的資料。

## 從脫水快照中排除查詢 {#excluding-queries-from-dehydration}

`dehydrate()` 不接受任何參數 — 它會自動只脫水**成功**的一般查詢。發生錯誤或進行中的查詢，以及所有 [`useSensitiveQuery`](./react.md#usesensitivequery) 項目（在 SSR 期間會傳回閒置狀態並位於私有快取命名空間中）都會自動被排除，而變更狀態則是請求區域性的。若要將其他一般快取項目排除在快照之外，請在脫水前將它們移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 套件大小考量 {#bundle-size-considerations}

瀏覽器與 SSR 使用相同的套件進入點。選擇 `transport: 'http'` 會走 HTTP 路徑，並避免在伺服器上開啟 Socket。套件大小取決於匯入項目與打包工具的輸出結果。

## 注意事項 {#caveats}

- **訂閱不會持續保留。** 伺服器端不會啟動訂閱；將由用戶端接手。
- **樂觀變更（Optimistic mutations）** 若在脫水當下仍在進行中將會遺失 — 請先讓它們完成。
- **時間敏感資料**（時鐘、「X 分鐘前」）需要在包裝元素上加上 `suppressHydrationWarning`，或使用受 `useHydration` 閘控的渲染。

## 最佳實務 {#best-practices}

- **預先擷取首屏（above-the-fold）資料。** 不要脫水整個應用程式 — 挑選填充初始渲染所需的查詢即可。
- **每位使用者獨立的用戶端。** 不要跨請求重複使用伺服器端用戶端。
- **為脫水查詢設定 `staleTime > 0`。** 否則用戶端會立即重新擷取，失去 SSR 的意義。
- **為瀏覽器專屬 UI 使用 `useHydration`。** 主題切換、地理位置、功能旗標 — 請為它們加上閘控。

## 反模式 {#anti-patterns}

- **跨使用者共用脫水快取。** 這會洩漏資料。
- **在伺服器上串流傳輸 WebSocket。** WS 在水合前無法運作；快取會進行再水合，但即時訂閱會在用戶端啟動。
- **沒有對應伺服器預先擷取就呼叫 `client.hydrate()`。** 快取是空的；這只是徒增複雜度。

## 延伸閱讀 {#see-also}

- [快取機制](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR 語意
- [傳輸層](./transports.md) — 適用於邊緣執行時期的 HTTP
