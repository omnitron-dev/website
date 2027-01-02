---
sidebar_position: 11
id: "ko/frontend/netron/ssr"
slug: "/ko/docs/frontend/netron/ssr"
title: "서버 사이드 렌더링 (SSR)"
description: "서버 사이드 렌더링 — dehydrate / hydrate 및 하이드레이션 안전성을 다룹니다."
locale: "ko"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# 서버 사이드 렌더링 (SSR) {#ssr}

netron-react는 서버에서 QueryCache를 직렬화하고 클라이언트에서 리하이드레이션(rehydration)하여 서버 사이드 렌더링을 지원합니다.

## 패턴 — Next.js / Remix 스타일 {#pattern--nextjs--remix-style}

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

서버의 `dehydrate()`는 캐시의 일반 객체 스냅샷을 (`await` 없이 동기적으로) 반환합니다. `client.hydrate(dehydratedState)`를 호출하면 초기 렌더링 전에 캐시가 채워지며, `<NetronProvider>`에 `dehydratedState`를 전달하면 `useHydration().isHydrating`이 동작하고 쿼리 스코프 초기화로부터 하이드레이션을 보호합니다(이 prop을 전달하지 않으면 `useHydration().isHydrating`은 `false`로 유지됩니다).

## 하이드레이션 동작 방식 {#hydration-semantics}

하이드레이션 이후의 동작은 다음과 같습니다.
- 서버에서 캐시된 쿼리는 마운트 시 다시 페치(refetch)되지 **않습니다**(`staleTime`에 따라 만료되기 전까지 유지됩니다). `DehydratedState`에는 `QueryRead`가 생략되며, `hydrate()`는 모든 항목을 `lastReadRevision: 0` 및 `isReadConfirmed: false`로 초기화합니다. 즉, 하이드레이션된 SSR 스냅샷은 클라이언트 측 읽기 확인을 단정하지 않습니다.
- 구독(subscription)은 서버에서 클라이언트로 이어지지 않으며, 클라이언트 측에서 다시 구독됩니다.
- 뮤테이션(mutation) 상태는 요청 지역(request-local) 상태이므로 디하이드레이션되지 않습니다.

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()`는 불리언이 아니라 `{ isHydrating, markHydrated }` (`HydrationContextValue`)를 반환합니다. 클라이언트 사이드 렌더링에서 하이드레이션 완료 여부에 따라 **분기**해야 할 때는 `isHydrating`을 구조 분해하여 사용합니다.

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

브라우저 전용 상태(localStorage, `window.matchMedia` 등)에 의존하는 모든 UI에 유용하며, 하이드레이션이 완료될 때까지 `null`을 렌더링해 SSR과 클라이언트 간의 불일치를 방지할 수 있습니다.

## 스트리밍 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

스트리밍 렌더링에서는 데이터가 바인딩된 영역을 `<Suspense>` 경계로 감싸는 것을 권장합니다. `useQuery`에 `{ suspense: true }`를 전달하면 자연스럽게 통합됩니다.

## 사용자별 디하이드레이션 {#per-user-dehydration}

인증이 필요한 데이터에는 요청 범위(request-scoped) 캐시를 사용합니다. Bearer 자격 증명을 받는 업스트림 서비스의 경우, 호출을 수행하는 HTTP 클라이언트에 토큰을 설정하세요. 업스트림 기본 URL은 신뢰할 수 있는 서버 구성에 보관해야 합니다.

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

페이지에는 요청한 사용자가 수신할 권한이 있는 데이터만 포함하세요.

## 디하이드레이션에서 쿼리 제외하기 {#excluding-queries-from-dehydration}

`dehydrate()`는 인수를 받지 않으며, **성공한** 일반 쿼리만 자동으로 디하이드레이션합니다. 오류가 발생했거나 진행 중인 쿼리, 그리고 모든 [`useSensitiveQuery`](./react.md#usesensitivequery) 항목(SSR 중에는 유휴 상태를 반환하고 비공개 캐시 네임스페이스에 저장됨)은 자동으로 제외되며, 뮤테이션 상태는 요청 지역 상태입니다. 추가적인 일반 캐시 항목을 스냅샷에서 제외하려면 디하이드레이션하기 전에 해당 항목을 제거하세요.

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 번들 크기 고려 사항 {#bundle-size-considerations}

브라우저와 SSR은 동일한 패키지 진입점을 사용합니다. `transport: 'http'`를 선택하면 HTTP 경로가 실행되어 서버에서 소켓을 여는 것을 방지합니다. 번들 크기는 임포트(import) 항목과 번들러 출력 결과에 따라 달라집니다.

## 주의 사항 {#caveats}

- **구독은 유지되지 않습니다.** 서버 측에서는 구독이 시작되지 않으며 클라이언트가 이를 인계받습니다.
- 디하이드레이션 시점에 진행 중인 **낙관적 뮤테이션(optimistic mutations)**은 유실되므로 먼저 완료되도록 해야 합니다.
- **시간에 민감한 데이터**(시계, "X분 전" 등)는 래퍼 요소에 `suppressHydrationWarning`을 지정하거나 `useHydration`으로 제어되는 렌더링이 필요합니다.

## 모범 사례 {#best-practices}

- **초기 화면(above-the-fold) 데이터를 프리페치하세요.** 앱 전체를 디하이드레이션하지 말고 초기 렌더링을 채우는 쿼리만 선택하세요.
- **사용자별 클라이언트를 사용하세요.** 여러 요청 간에 서버 측 클라이언트를 재사용하지 마세요.
- **디하이드레이션된 쿼리에는 `staleTime > 0`을 설정하세요.** 그렇지 않으면 클라이언트가 즉시 다시 페치하여 SSR의 이점이 사라집니다.
- **브라우저 전용 UI에는 `useHydration`을 사용하세요.** 테마 전환, 위치 정보, 기능 플래그 등을 하이드레이션 이후에 렌더링되도록 제어하세요.

## 안티패턴 {#anti-patterns}

- **사용자 간 디하이드레이션된 캐시 공유.** 데이터가 유출됩니다.
- **서버에서의 WebSocket 스트리밍.** 하이드레이션 전에는 WebSocket이 동작하지 않으며, 캐시는 리하이드레이션되지만 실시간 구독은 클라이언트에서 시작됩니다.
- **일치하는 서버 프리페치 없이 `client.hydrate()` 호출.** 캐시가 비어 있어 아무런 이득 없이 복잡성만 추가됩니다.

## 관련 문서 {#see-also}

- [캐싱](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR 동작 방식
- [전송 계층(Transports)](./transports.md) — 엣지 런타임용 HTTP
