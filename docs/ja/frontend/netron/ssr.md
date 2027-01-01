---
sidebar_position: 11
id: "ja/frontend/netron/ssr"
slug: "/ja/docs/frontend/netron/ssr"
title: "SSR（サーバーサイドレンダリング）"
description: "サーバーサイドレンダリング — dehydrate / hydrate、ハイドレーションの安全性について説明します。"
locale: "ja"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# SSR（サーバーサイドレンダリング） {#ssr}

netron-react は、サーバー上で QueryCache をシリアライズし、クライアント上で再ハイドレートすることでサーバーサイドレンダリングをサポートします。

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

サーバー側の `dehydrate()` は、キャッシュのプレーンオブジェクトのスナップショットを返します（同期的に実行されるため `await` は不要です）。クライアント側の `hydrate()` メソッドは、そのスナップショットから新しいクライアントのキャッシュを構築します。

## ハイドレーションのセマンティクス {#hydration-semantics}

ハイドレーション後：
- サーバーからのキャッシュ済みクエリは、マウント時に再フェッチ**しません**（`staleTime` に従って古くなるまで）。`DehydratedState` は `QueryRead` を省略し、`hydrate()` はすべてのエントリを `lastReadRevision: 0` および `isReadConfirmed: false` で初期化します — ハイドレートされた SSR スナップショットがクライアント側の読み取り確認を主張することはありません。
- サブスクリプションは引き継がれません — クライアント側で再サブスクライブされます。
- ミューテーションの状態はデハイドレートされません（リクエストローカルです）。

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` は真偽値ではなく `{ isHydrating, markHydrated }`（`HydrationContextValue`）を返します。クライアントサイドレンダリングでハイドレーションが完了したかどうかに応じて**分岐**する必要がある場合は、`isHydrating` を分割代入します：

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

ブラウザー専用の状態（localStorage、`window.matchMedia` など）に依存するあらゆる UI に便利です — SSR とクライアント間の不一致を避けるため、ハイドレートされるまで `null` をレンダリングします。

## ストリーミング SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

ストリーミングでは、データにバインドされたセクションを `<Suspense>` バウンダリで囲むことを推奨します。`useQuery` に `{ suspense: true }` を渡すことでクリーンに統合できます。

## ユーザーごとのデハイドレーション {#per-user-dehydration}

認証済みデータにはリクエストスコープのキャッシュを使用してください。ベアラートークンを受け付けるアップストリームサービスの場合は、呼び出しを行う HTTP クライアントにトークンを設定してください。アップストリームのベース URL は信頼できるサーバー設定に保持してください。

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

ページには、リクエストしているユーザーが受信を許可されているデータのみを含めてください。

## デハイドレーションからクエリを除外する {#excluding-queries-from-dehydration}

`dehydrate()` は引数を取らず、**成功した**通常のクエリのみを自動的にデハイドレートします。エラーが発生したクエリや実行中のクエリ、およびすべての [`useSensitiveQuery`](./react.md#usesensitivequery) エントリ（SSR 中は idle を返し、プライベートキャッシュ名前空間に存在します）は自動的に除外され、ミューテーションの状態はリクエストローカルとなります。追加の通常キャッシュエントリをスナップショットから除外したい場合は、デハイドレートする前に削除してください：

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## バンドルサイズに関する考慮事項 {#bundle-size-considerations}

ブラウザーと SSR では同じパッケージエントリポイントを使用します。`transport: 'http'` を選択すると HTTP パスが実行され、サーバー上でソケットを開くのを回避できます。バンドルサイズはインポート内容とバンドラーの出力に依存します。

## 注意点 {#caveats}

- **サブスクリプションは永続化されません。** サーバー側では開始されず、クライアントが引き継ぎます。
- デハイドレーション時点で実行中の**楽観的ミューテーション**は失われます — 先に完了させてください。
- **時間に依存するデータ**（時計、「X 分前」など）には、ラッパー要素での `suppressHydrationWarning` または `useHydration` で制御されたレンダリングが必要です。

## ベストプラクティス {#best-practices}

- **ファーストビュー（above-the-fold）のデータをプリフェッチする。** アプリ全体をデハイドレートしないでください — 初期レンダリングを満たすクエリのみを選択してください。
- **ユーザーごとのクライアント。** リクエスト間でサーバーサイドクライアントを再利用しないでください。
- **デハイドレートするクエリには `staleTime > 0` を設定する。** そうしないとクライアントが即座に再フェッチしてしまい、SSR の意味がなくなります。
- **ブラウザー専用 UI には `useHydration` を使用する。** テーマ切り替え、位置情報、機能フラグなどはこれで制御してください。

## アンチパターン {#anti-patterns}

- **デハイドレートされたキャッシュをユーザー間で共有する。** データ漏洩につながります。
- **サーバー上での WebSocket ストリーミング。** ハイドレーション前は WS が動作しません。キャッシュは再ハイドレートされますが、ライブサブスクリプションはクライアント側で開始されます。
- **対応するサーバープリフェッチなしで `client.hydrate()` を呼ぶ。** キャッシュが空になり、不要な複雑さを増やすだけになります。

## 関連項目 {#see-also}

- [キャッシュ](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` の SSR セマンティクス
- [トランスポート](./transports.md) — エッジランタイム向けの HTTP
