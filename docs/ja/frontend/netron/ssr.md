---
sidebar_position: 11
id: "ja/frontend/netron/ssr"
slug: "/ja/docs/frontend/netron/ssr"
title: "サーバーサイドレンダリング（SSR）"
description: "サーバーサイドレンダリング — dehydrate / hydrate、ハイドレーションの安全性。"
locale: "ja"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# サーバーサイドレンダリング（SSR） {#ssr}

netron-react は、サーバー上で QueryCache をシリアライズし、クライアント側で再ハイドレートすることで、サーバーサイドレンダリングをサポートしています。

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

サーバー側の `dehydrate()` は、キャッシュのプレーンオブジェクトのスナップショットを返します（同期処理のため `await` は不要です）。`client.hydrate(dehydratedState)` を呼び出すと初期レンダリング前にキャッシュが投入され、`dehydratedState` を `<NetronProvider>` に渡すことで `useHydration().isHydrating` が駆動し、クエリスコープのリセットからハイドレーションが保護されます（このプロパティを渡さない場合、`useHydration().isHydrating` は `false` のままになります）。

## ハイドレーションのセマンティクス {#hydration-semantics}

ハイドレーション後の動作は次のとおりです。
- サーバーから取得されたキャッシュ済みクエリは、マウント時に再フェッチ**されません**（`staleTime` に従ってステイルになるまで保持されます）。`DehydratedState` には `QueryRead` が含まれず、`hydrate()` はすべてのエントリを `lastReadRevision: 0` および `isReadConfirmed: false` で初期化します。つまり、ハイドレートされた SSR スナップショットがクライアント側の読み取り確認（read confirmation）を表明することはありません。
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

`useHydration()` は真偽値ではなく `{ isHydrating, markHydrated }`（`HydrationContextValue`）を返します。クライアントサイドレンダリングでハイドレーションが完了したかどうかに応じて処理を**分岐**させる必要がある場合は、`isHydrating` を分割代入して使用します。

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

ブラウザ専用の状態（localStorage や `window.matchMedia` など）に依存する UI に便利です。ハイドレーションが完了するまで `null` をレンダリングすることで、SSR とクライアント間の不整合を防ぐことができます。

## ストリーミング SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

ストリーミングでは、データにバインドされたセクションの周囲に `<Suspense>` バウンダリを配置することを推奨します。`useQuery` に `{ suspense: true }` を渡すことで、スムーズに統合できます。

## ユーザーごとのデハイドレーション {#per-user-dehydration}

認証済みデータにはリクエストスコープのキャッシュを使用してください。Bearer 認証情報を受け取るアップストリームサービスの場合は、呼び出しを行う HTTP クライアントにトークンを設定してください。アップストリームのベース URL は信頼できるサーバー設定に保持してください。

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

リクエスト元のユーザーが受信を許可されているデータのみをページに含めてください。

## デハイドレーションからのクエリ除外 {#excluding-queries-from-dehydration}

`dehydrate()` は引数を取らず、**成功した**通常のクエリのみを自動的にデハイドレートします。エラーになったクエリや実行中のクエリ、およびすべての [`useSensitiveQuery`](./react.md#usesensitivequery) エントリ（SSR 中はアイドル状態を返し、プライベートなキャッシュ名前空間に存在します）は自動的に除外され、ミューテーションの状態もリクエストローカルとなります。その他の通常のキャッシュエントリをスナップショットから除外したい場合は、デハイドレートする前に削除してください。

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## バンドルサイズに関する考慮事項 {#bundle-size-considerations}

ブラウザと SSR では同じパッケージエントリーポイントが使用されます。`transport: 'http'` を選択すると HTTP パスが実行され、サーバー上でソケットを開くことを回避できます。バンドルサイズはインポート内容とバンドラの出力に依存します。

## 注意点 {#caveats}

- **サブスクリプションは永続化されません。** サーバー側では開始されず、クライアント側が引き継ぎます。
- **楽観的ミューテーション（Optimistic mutations）** がデハイドレーション時に実行中の場合は失われます。先に完了させてください。
- **時刻に依存するデータ**（時計や「X 分前」など）には、ラッパー要素への `suppressHydrationWarning` の指定、または `useHydration` でゲートされたレンダリングが必要です。

## ベストプラクティス {#best-practices}

- **ファーストビュー（above-the-fold）のデータをプリフェッチする。** アプリ全体をデハイドレートせず、初期レンダリングを満たすクエリのみを選択してください。
- **ユーザーごとにクライアントを用意する。** サーバーサイドのクライアントをリクエスト間で再利用しないでください。
- **デハイドレートするクエリには `staleTime > 0` を設定する。** そうしないとクライアントが即座に再フェッチを行い、SSR の意味がなくなってしまいます。
- **ブラウザ専用の UI には `useHydration` を使用する。** テーマ切り替え、位置情報、フィーチャーフラグなどは `useHydration` で制御してください。

## アンチパターン {#anti-patterns}

- **デハイドレートされたキャッシュをユーザー間で共有すること。** データ漏洩の原因になります。
- **サーバー上で WebSocket をストリーミングすること。** ハイドレーション前は WebSocket が動作しません。キャッシュは再ハイドレートされますが、ライブサブスクリプションはクライアント側で開始されます。
- **対応するサーバープリフェッチなしで `client.hydrate()` を呼び出すこと。** キャッシュが空のままとなり、無意味に複雑さが増すだけです。

## 関連項目 {#see-also}

- [キャッシング](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` の SSR セマンティクス
- [トランスポート](./transports.md) — エッジランタイム向け HTTP
