---
sidebar_position: 11
id: "zh-tw/frontend/netron/ssr"
slug: "/zh-tw/docs/frontend/netron/ssr"
title: "伺服器端渲染 (SSR)"
description: "伺服器端渲染 — dehydrate / hydrate 與 hydration 安全性。"
locale: "zh-tw"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# 伺服器端渲染 (SSR) {#ssr}

netron-react 支援伺服器端渲染，方式是在伺服器端序列化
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

伺服器端的 `dehydrate()` 會同步傳回快取的純物件快照（不需 `await`）。
呼叫 `client.hydrate(dehydratedState)` 會在首次渲染前填入快取，而將
`dehydratedState` 傳遞給 `<NetronProvider>` 則會驅動 `useHydration().isHydrating`，
並保護 hydration 免受查詢範圍（query-scope）重設的影響（若未傳入此 prop，
`useHydration().isHydrating` 將維持為 `false`）。

## Hydration 語意 {#hydration-semantics}

Hydration 完成後：
- 來自伺服器的快取查詢在掛載時**不會**重新擷取（直到依據 `staleTime` 過期為止）。
  `DehydratedState` 會省略 `QueryRead`，且 `hydrate()` 會將每個項目初始化為
  `lastReadRevision: 0` 與 `isReadConfirmed: false`——經 hydration 的 SSR 快照
  永遠不會斷言用戶端的讀取確認狀態。
- 訂閱不會延續至用戶端——它們會在用戶端重新訂閱。
- 變更（Mutation）狀態不會進行 dehydrate（它僅限於單次請求範圍內）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` 傳回的是 `{ isHydrating, markHydrated }`（`HydrationContextValue`），
而非布林值。當用戶端渲染需要根據 hydration 是否已完成來進行**分支處理**時，
請解構取得 `isHydrating`：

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

這對於任何依賴僅限瀏覽器狀態（如 localStorage、`window.matchMedia` 等）的
UI 相當實用——在完成 hydration 之前先渲染 `null`，以避免伺服器端渲染與用戶端結果不一致。

## 串流 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

對於串流渲染，建議在資料繫結區塊周圍使用 `<Suspense>` 邊界；
將 `{ suspense: true }` 傳遞給 `useQuery` 即可順暢整合。

## 每位使用者的 dehydration {#per-user-dehydration}

針對需驗證身分的資料，請使用請求範圍（request-scoped）的快取。對於接受
Bearer 憑證的上游服務，請將權杖設定在發出呼叫的 HTTP 用戶端上，並將上游基礎
URL 保存在受信任的伺服器組態中。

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

頁面中僅應包含發出請求的使用者有權接收的資料。

## 從 dehydration 中排除查詢 {#excluding-queries-from-dehydration}

`dehydrate()` 不接受任何參數——它會自動僅對**成功**的一般查詢進行 dehydrate。
發生錯誤或進行中的查詢，以及所有 [`useSensitiveQuery`](./react.md#usesensitivequery)
項目（在 SSR 期間會傳回 idle，且位於私密快取命名空間中）都會自動排除，
而變更狀態則是請求區域性的。若要將額外的一般快取項目排除在快照之外，
請在執行 dehydrate 前將其移除：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 打包大小考量 {#bundle-size-considerations}

瀏覽器與 SSR 使用相同的套件進入點。選擇 `transport: 'http'` 會執行 HTTP
路徑，並避免在伺服器上開啟 Socket。打包大小取決於匯入的內容與打包工具的輸出結果。

## 注意事項 {#caveats}

- **訂閱不會保留。** 伺服器端不會啟動訂閱；由用戶端接手。
- 在進行 dehydrate 時仍在執行中的**樂觀變更（Optimistic mutations）**將會遺失——請先讓它們完成。
- **時間敏感的資料**（例如時鐘、「X 分鐘前」）需要在外層元素上加上
  `suppressHydrationWarning`，或使用受 `useHydration` 閘控的渲染方式。

## 最佳實踐 {#best-practices}

- **預先擷取首屏（above-the-fold）資料。** 不要對整個應用程式進行 dehydrate——請挑選用於填滿首次渲染的查詢。
- **每位使用者獨立的用戶端。** 不要在不同請求之間重複使用伺服器端用戶端。
- **為進行 dehydrate 的查詢設定 `staleTime > 0`。** 否則用戶端會立即重新擷取資料，使 SSR 失去意義。
- **針對僅限瀏覽器的 UI 使用 `useHydration`。** 例如佈景主題切換、地理位置、功能旗標——請加以閘控。

## 反模式 {#anti-patterns}

- **在不同使用者之間共用經過 dehydrate 的快取。** 這會導致資料外洩。
- **在伺服器端串流 WebSocket。** WebSocket 在 hydration 之前無法運作；快取會進行 rehydrate，但即時訂閱是在用戶端才開始的。
- **在沒有對應伺服器預先擷取的情況下呼叫 `client.hydrate()`。** 此時快取為空，只是平白增加複雜度。

## 延伸閱讀 {#see-also}

- [快取](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR 語意
- [傳輸層](./transports.md) — 適用於邊緣執行時期的 HTTP
