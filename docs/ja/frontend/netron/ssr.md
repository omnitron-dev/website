---
sidebar_position: 11
id: "ja/frontend/netron/ssr"
slug: "/ja/docs/frontend/netron/ssr"
title: "サーバーサイドレンダリング (SSR)"
description: "サーバーサイドレンダリング — dehydrate / hydrate とハイドレーションの安全性。"
locale: "ja"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "05d05fa15bc76ea4"
---

# サーバーサイドレンダリング (SSR) {#ssr}

netron-react は、サーバー上で QueryCache をシリアライズし、クライアント側で再ハイドレートすることで、サーバーサイドレンダリングをサポートします。

## パターン — Next.js / Remix スタイル {#pattern--nextjs--remix-style}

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

サーバー側の `dehydrate()` は、キャッシュのプレーンオブジェクトのスナップショットを返します（同期的に実行されるため `await` は不要です）。クライアント側の `hydrate()` メソッドは、そのスナップショットから新しいクライアントのキャッシュを構築します。

## ハイドレーションのセマンティクス {#hydration-semantics}

ハイドレーション後の挙動は次のとおりです。
- サーバーから引き継がれたキャッシュ済みクエリは、マウント時に再フェッチ**されません**（`staleTime` に従って stale になるまで維持されます）。
- サブスクリプションは引き継がれません — クライアント側で再サブスクライブされます。
- ミューテーションの状態はデハイドレートされません（リクエストローカルな状態であるためです）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` は真偽値ではなく `{ isHydrating, markHydrated }`（`HydrationContextValue`）を返します。クライアントサイドレンダリングでハイドレーションが完了したかどうかに応じて**分岐**する必要がある場合は、`isHydrating` を分割代入して使用します。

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

これは、ブラウザー固有の状態（localStorage、`window.matchMedia` など）に依存するあらゆる UI に役立ちます。ハイドレーションが完了するまで `null` をレンダリングすることで、SSR とクライアント間の不整合を防げます。

## ストリーミング SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

ストリーミングを行う場合は、データにバインドされたセクションの周囲に `<Suspense>` バウンダリを配置することを推奨します。`useQuery` に `{ suspense: true }` を渡すことで、スムーズに統合できます。

## ユーザーごとのデハイドレーション {#per-user-dehydration}

認証が必要なデータには、リクエストスコープのキャッシュを使用してください。Bearer 認証情報を受け取るアップストリームサービスに対しては、呼び出しを行う HTTP クライアントにトークンを設定します。アップストリームのベース URL は、信頼できるサーバー設定内に保持してください。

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

リクエスト元ユーザーが受け取ることが許可されているデータのみをページに含めてください。

## デハイドレーションからのクエリ除外 {#excluding-queries-from-dehydration}

`dehydrate()` は引数を取らず、**成功した**通常のクエリのみを自動的にデハイドレートします。エラーになったクエリ、実行中のクエリ、およびすべての [`useSensitiveQuery`](./react.md#usesensitivequery) エントリ（SSR 中は idle を返し、プライベートキャッシュ名前空間に存在します）は自動的に除外され、ミューテーションの状態もリクエストローカルであるため対象外となります。通常のキャッシュエントリをさらにスナップショットから除外したい場合は、デハイドレート前に削除してください。

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## バンドルサイズに関する考慮事項 {#bundle-size-considerations}

ブラウザーと SSR では同じパッケージエントリーポイントを使用します。`transport: 'http'` を選択すると HTTP パスが実行され、サーバー上でソケットを開くのを回避できます。バンドルサイズはインポート内容とバンドラーの出力に依存します。

## 注意点 {#caveats}

- **サブスクリプションは永続化されません。** サーバー側では開始されず、クライアント側が引き継ぎます。
- デハイドレーション時点で実行中の**楽観的ミューテーション**は失われます — 先に完了させてから行ってください。
- **時間に依存するデータ**（時計や「X分前」など）には、ラッパー要素への `suppressHydrationWarning` の付与、または `useHydration` による制御付きレンダリングが必要です。

## ベストプラクティス {#best-practices}

- **ファーストビューのデータをプリフェッチする。** アプリ全体をデハイドレートするのではなく、初期レンダリングに必要なクエリだけを選択してください。
- **ユーザーごとのクライアントを使用する。** リクエスト間でサーバーサイドクライアントを再利用しないでください。
- **デハイドレートするクエリには `staleTime > 0` を設定する。** そうでなければクライアントが即座に再フェッチしてしまい、SSR の意味が失われます。
- **ブラウザー固有の UI には `useHydration` を使用する。** テーマ切り替え、位置情報、機能フラグなどはハイドレーション後に表示するよう制御してください。

## アンチパターン {#anti-patterns}

- **デハイドレートされたキャッシュをユーザー間で共有する。** データ漏洩につながります。
- **サーバー上で WebSocket をストリーミングする。** ハイドレーション前に WS は動作しません。キャッシュは再ハイドレートされますが、ライブサブスクリプションはクライアント側で開始されます。
- **対応するサーバー側のプリフェッチなしに `client.hydrate()` を呼ぶ。** キャッシュが空のままになり、無駄に複雑さが増すだけです。

## 関連項目 {#see-also}

- [キャッシング](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` の SSR セマンティクス
- [トランスポート](./transports.md) — エッジランタイム向けの HTTP
