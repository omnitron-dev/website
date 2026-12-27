---
sidebar_position: 11
id: "ja/frontend/netron/ssr"
slug: "/ja/docs/frontend/netron/ssr"
title: "サーバーサイドレンダリング（SSR）"
description: "サーバーサイドレンダリング — dehydrate / hydrate、ハイドレーションの安全性。"
locale: "ja"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# サーバーサイドレンダリング（SSR） {#ssr}

netron-react は、サーバー上で QueryCache をシリアライズし、クライアント上で再ハイドレートすることでサーバーサイドレンダリングをサポートしています。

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

サーバーの `dehydrate()` は、キャッシュのプレーンオブジェクトのスナップショットを返します（同期的に実行されるため `await` は不要です）。クライアントの `hydrate()` メソッドは、そのスナップショットから新しいクライアントのキャッシュにデータを投入します。

## ハイドレーションのセマンティクス {#hydration-semantics}

ハイドレーション後の動作は次のとおりです。
- サーバーから渡されたキャッシュ済みクエリは、マウント時に再フェッチ**されません**（`staleTime` に従って古くなるまで維持されます）。
- サブスクリプションは引き継がれず、クライアント側で再サブスクライブされます。
- ミューテーションの状態はデハイドレートされません（リクエストローカルです）。

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

ハイドレーションが完了しているかどうかに応じて、クライアントサイドレンダリングを**分岐**させる必要がある場合は次のようにします。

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

ブラウザー専用の状態（localStorage、`window.matchMedia` など）に依存するあらゆる UI に有効です。SSR とクライアントの不一致を防ぐため、ハイドレートされるまで `null` をレンダリングします。

## ストリーミング SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

ストリーミングでは、データにバインドされたセクションを `<Suspense>` 境界で囲むことを推奨します。`useQuery` に `{ suspense: true }` を渡すことで、スムーズに統合されます。

## ユーザー単位のデハイドレーション {#per-user-dehydration}

認証済みデータには、リクエストスコープのキャッシュを使用してください。Bearer 認証情報を受け付けるアップストリームサービスの場合は、呼び出しを行う HTTP クライアントにトークンを設定します。アップストリームのベース URL は、信頼できるサーバー設定に保持してください。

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

ページには、リクエスト元のユーザーが受け取ってよいデータのみを含めてください。

## デハイドレーションからクエリを除外する {#excluding-queries-from-dehydration}

`dehydrate()` は引数を取らず、**成功した**クエリのみを自動的にデハイドレートします。エラーになったクエリや実行中のクエリはスキップされるため、クライアント側で新しくリトライされます。また、ミューテーションの状態はリクエストローカルです。機密エントリをスナップショットに含めないようにするには、デハイドレートする前にキャッシュから削除してください。

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## バンドルサイズに関する考慮事項 {#bundle-size-considerations}

ブラウザーと SSR は同じパッケージエントリーポイントを使用します。`transport: 'http'` を選択すると HTTP パスが実行され、サーバー上でソケットを開くのを回避できます。バンドルサイズはインポート内容とバンドラーの出力に依存します。

## 注意点 {#caveats}

- **サブスクリプションは永続化されません。** サーバー側では開始されず、クライアント側で引き継がれます。
- デハイドレーション時に実行中の**楽観的ミューテーション（Optimistic mutations）**は失われるため、先に完了させてください。
- **時間依存データ**（時計や「X 分前」など）には、ラッパー要素での `suppressHydrationWarning` または `useHydration` で制御されたレンダリングが必要です。

## ベストプラクティス {#best-practices}

- **ファーストビュー（above-the-fold）のデータをプリフェッチする。** アプリ全体をデハイドレートするのではなく、初期レンダリングを満たすクエリのみを選択してください。
- **ユーザー単位のクライアントを使用する。** サーバーサイドのクライアントをリクエスト間で再利用しないでください。
- **デハイドレートするクエリには `staleTime > 0` を設定する。** そうしないとクライアントが即座に再フェッチしてしまい、SSR の意味が失われます。
- **ブラウザー専用 UI には `useHydration` を使用する。** テーマ切り替え、位置情報、機能フラグなどはこれで制御してください。

## アンチパターン {#anti-patterns}

- **デハイドレートされたキャッシュをユーザー間で共有する。** データ漏洩の原因になります。
- **サーバー上で WebSocket をストリーミングする。** WS はハイドレーション前には機能しません。キャッシュは再ハイドレートされますが、ライブサブスクリプションはクライアント側で開始されます。
- **対応するサーバープリフェッチなしに `client.hydrate()` を呼び出す。** キャッシュが空のままとなり、無意味に複雑さが増すだけです。

## 関連項目 {#see-also}

- [キャッシング](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` の SSR セマンティクス
- [トランスポート](./transports.md) — エッジランタイム向け HTTP
