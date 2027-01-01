---
sidebar_position: 11
id: "ja/frontend/netron/ssr"
slug: "/ja/docs/frontend/netron/ssr"
title: "サーバーサイドレンダリング（SSR）"
description: "サーバーサイドレンダリング — dehydrate / hydrate、ハイドレーションの安全性。"
locale: "ja"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "d39da7ff6cfb0f07"
---

# サーバーサイドレンダリング（SSR） {#ssr}

netron-react は、サーバー側で QueryCache をシリアライズし、クライアント側で再ハイドレートすることでサーバーサイドレンダリングをサポートしています。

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

サーバーの `dehydrate()` は、キャッシュのプレーンオブジェクトのスナップショットを返します（同期的に実行されるため、`await` は不要です）。クライアントの `hydrate()` メソッドは、そのスナップショットを使って新しいクライアントのキャッシュにデータを展開します。

## ハイドレーションのセマンティクス {#hydration-semantics}

ハイドレーション後の挙動は次のとおりです。
- サーバーから引き継がれたキャッシュ済みクエリは、マウント時に**再フェッチされません**（`staleTime` に従って stale になるまで維持されます）。`DehydratedState` では `QueryRead` が省略され、`hydrate()` はすべてのエントリを `lastReadRevision: 0` および `isReadConfirmed: false` で初期化します — ハイドレートされた SSR スナップショットがクライアント側の読み取り確認を表明することはありません。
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

`useHydration()` は真偽値ではなく、`{ isHydrating, markHydrated }`（`HydrationContextValue`）を返します。ハイドレーションが完了したかどうかに応じてクライアントサイドレンダリングを**分岐**させる必要がある場合は、`isHydrating` を分割代入で取り出してください。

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

ブラウザ専用の状態（localStorage、`window.matchMedia` など）に依存するあらゆる UI に便利です。ハイドレーションが完了するまで `null` をレンダリングすることで、SSR とクライアント間の表示の不一致を防ぐことができます。

## ストリーミング SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

ストリーミングでは、データにバインドされたセクションを `<Suspense>` 境界で囲むことを推奨します。`useQuery` に `{ suspense: true }` を渡すことで、スムーズに統合できます。

## ユーザー単位のデハイドレーション {#per-user-dehydration}

認証が必要なデータには、リクエストスコープのキャッシュを使用してください。Bearer 認証情報を受け付けるアップストリームサービスの場合は、呼び出しを行う HTTP クライアントにトークンを設定してください。アップストリームのベース URL は、信頼できるサーバー設定内に保持してください。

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

ページには、リクエスト元のユーザーが受け取ることを許可されたデータのみを含めてください。

## デハイドレーションからクエリを除外する {#excluding-queries-from-dehydration}

`dehydrate()` は引数を取らず、**成功した**通常のクエリのみを自動的にデハイドレートします。エラーになったクエリや実行中のクエリ、およびすべての [`useSensitiveQuery`](./react.md#usesensitivequery) エントリ（SSR 中は idle を返し、プライベートなキャッシュ名前空間に存在します）は自動的に除外され、ミューテーションの状態もリクエストローカルとなります。通常のキャッシュエントリをさらにスナップショットから除外したい場合は、デハイドレート前にそれらを削除してください。

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## バンドルサイズに関する考慮事項 {#bundle-size-considerations}

ブラウザと SSR は同じパッケージエントリーポイントを使用します。`transport: 'http'` を選択すると HTTP パスが実行され、サーバー上でソケットを開くのを回避できます。バンドルサイズは、インポート内容とバンドラーの出力に依存します。

## 注意点 {#caveats}

- **サブスクリプションは永続化されません。** サーバー側では開始されず、クライアント側が引き継ぎます。
- デハイドレート時点で実行中の**楽観的ミューテーション（Optimistic mutations）**は失われます — 先に完了させてください。
- **時間に依存するデータ**（時計、「X 分前」など）には、ラッパー要素への `suppressHydrationWarning` の設定、または `useHydration` によるゲート付きレンダリングが必要です。

## ベストプラクティス {#best-practices}

- **ファーストビュー（above-the-fold）のデータをプリフェッチする。** アプリ全体をデハイドレートするのではなく、初期レンダリングに必要なクエリを選択してください。
- **ユーザーごとにクライアントを用意する。** サーバー側のクライアントをリクエスト間で再利用しないでください。
- **デハイドレートするクエリには `staleTime > 0` を設定する。** そうしないとクライアントが即座に再フェッチを行い、SSR の意味がなくなってしまいます。
- **ブラウザ専用 UI には `useHydration` を使用する。** テーマ切り替え、位置情報、フィーチャーフラグなどは、`useHydration` で制御してください。

## アンチパターン {#anti-patterns}

- **ユーザー間でデハイドレートされたキャッシュを共有する。** データ漏洩の原因になります。
- **サーバー上で WebSocket をストリーミングする。** ハイドレーション前は WS が動作しません。キャッシュは再ハイドレートされますが、ライブサブスクリプションはクライアント側で開始されます。
- **対応するサーバープリフェッチなしに `client.hydrate()` を呼び出す。** キャッシュが空のままとなり、無意味に複雑さを増やすだけになります。

## 関連項目 {#see-also}

- [キャッシング](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` の SSR セマンティクス
- [トランスポート](./transports.md) — エッジランタイム向けの HTTP
