---
sidebar_position: 11
id: "ja/frontend/netron/ssr"
slug: "/ja/docs/frontend/netron/ssr"
title: "サーバーサイドレンダリング（SSR）"
description: "サーバーサイドレンダリング — dehydrate / hydrate とハイドレーションの安全性。"
locale: "ja"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# サーバーサイドレンダリング（SSR） {#ssr}

netron-react は、サーバー側で QueryCache をシリアライズし、クライアント側で再ハイドレーション（rehydrate）することでサーバーサイドレンダリングをサポートしています。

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

サーバー側の `dehydrate()` は、キャッシュのプレーンオブジェクト形式のスナップショットを返します（同期処理のため `await` は不要です）。クライアント側の `hydrate()` メソッドは、そのスナップショットから新しいクライアントのキャッシュを構築します。

## ハイドレーションのセマンティクス {#hydration-semantics}

ハイドレーション後の挙動は次のとおりです。
- サーバーから引き継がれたキャッシュ済みクエリは、マウント時に**再フェッチされません**（`staleTime` に従って stale になるまで有効です）。
- サブスクリプションは引き継がれず、クライアント側で再サブスクライブされます。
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

`useHydration()` は真偽値ではなく、`{ isHydrating, markHydrated }`（`HydrationContextValue`）を返します。クライアントサイドレンダリングでハイドレーションが完了したかどうかに応じて処理を**分岐**する必要がある場合は、`isHydrating` を分割代入して使用してください。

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

これは、ブラウザー固有の状態（localStorage や `window.matchMedia` など）に依存する UI に便利です。SSR とクライアント間の不整合を防ぐため、ハイドレーションが完了するまで `null` をレンダリングします。

## ストリーミング SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

ストリーミングでは、データにバインドされたセクションの周囲に `<Suspense>` 境界を配置することを推奨します。`useQuery` に `{ suspense: true }` を渡すことでクリーンに統合できます。

## ユーザー単位のデハイドレーション {#per-user-dehydration}

認証が必要なデータにはリクエストスコープのキャッシュを使用してください。Bearer 認証情報を受け付けるアップストリームサービスの場合は、呼び出しを行う HTTP クライアントにトークンを設定してください。アップストリームのベース URL は、信頼できるサーバー設定に保持してください。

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

ページには、リクエスト元のユーザーが受け取ることを許可されているデータのみを含めてください。

## デハイドレーションからクエリを除外する {#excluding-queries-from-dehydration}

`dehydrate()` は引数を取らず、**成功した**クエリのみを自動的にデハイドレートします。エラーになったクエリや実行中のクエリはスキップされるため、クライアント側で新たにリトライされます。また、ミューテーションの状態はリクエストローカルです。機密性の高いエントリをスナップショットに含めないようにするには、デハイドレートする前にキャッシュから削除してください。

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## バンドルサイズに関する考慮事項 {#bundle-size-considerations}

ブラウザーと SSR は同じパッケージエントリーポイントを使用します。`transport: 'http'` を選択すると HTTP パスが実行され、サーバー上でソケットを開くのを回避できます。バンドルサイズはインポート内容とバンドラーの出力に依存します。

## 注意点 {#caveats}

- **サブスクリプションは永続化されません。** サーバー側では開始されず、クライアント側が引き継ぎます。
- デハイドレーション時に実行中の**楽観的ミューテーション（optimistic mutations）**は失われます。完了するまで待ってから処理してください。
- **時間依存のデータ**（時計表示や「X 分前」など）には、ラッパー要素に `suppressHydrationWarning` を指定するか、`useHydration` で制御されたレンダリングが必要です。

## ベストプラクティス {#best-practices}

- **ファーストビュー（above-the-fold）のデータをプリフェッチする。** アプリ全体ではなく、初期レンダリングに必要なクエリを選択してデハイドレートしてください。
- **ユーザーごとにクライアントを用意する。** サーバー側のクライアントをリクエスト間で再利用しないでください。
- **デハイドレートされたクエリには `staleTime > 0` を設定する。** 設定しない場合、クライアントが即座に再フェッチを行い、SSR の意味がなくなってしまいます。
- **ブラウザー専用の UI には `useHydration` を使用する。** テーマ切り替え、位置情報、機能フラグなどは `useHydration` でガードしてください。

## アンチパターン {#anti-patterns}

- **デハイドレートされたキャッシュをユーザー間で共有する。** データ漏洩の原因になります。
- **サーバー上で WebSocket をストリーミングする。** ハイドレーション前に WebSocket は動作しません。キャッシュは再ハイドレーションされますが、ライブサブスクリプションはクライアント側で開始されます。
- **対応するサーバー側のプリフェッチなしに `client.hydrate()` を呼び出す。** キャッシュが空のままになり、メリットがないまま複雑さだけが増してしまいます。

## 関連項目 {#see-also}

- [キャッシング](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` の SSR セマンティクス
- [トランスポート](./transports.md) — エッジランタイム向けの HTTP
