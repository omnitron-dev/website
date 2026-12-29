---
sidebar_position: 11
id: "ko/frontend/netron/ssr"
slug: "/ko/docs/frontend/netron/ssr"
title: "서버 사이드 렌더링(SSR)"
description: "서버 사이드 렌더링 — dehydrate / hydrate, 하이드레이션 안전성."
locale: "ko"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "05d05fa15bc76ea4"
---

# 서버 사이드 렌더링(SSR) {#ssr}

netron-react는 서버에서 QueryCache를 직렬화하고 클라이언트에서 다시 하이드레이션(rehydration)하는 방식으로 서버 사이드 렌더링을 지원합니다.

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

서버의 `dehydrate()`는 캐시의 일반 객체 스냅샷을 동기적으로 반환합니다(`await` 불필요). 클라이언트의 `hydrate()` 메서드는 해당 스냅샷으로부터 새 클라이언트의 캐시를 채웁니다.

## 하이드레이션 동작 방식 {#hydration-semantics}

하이드레이션 이후 동작은 다음과 같습니다.
- 서버에서 캐시된 쿼리는 마운트 시 다시 가져오지 **않습니다**(`staleTime`에 따라 stale 상태가 되기 전까지 유지됩니다).
- 구독(subscription)은 이어지지 않으며, 클라이언트 측에서 다시 구독합니다.
- 뮤테이션(mutation) 상태는 dehydrate되지 않습니다(요청 단위의 로컬 상태이기 때문입니다).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()`은 불리언이 아니라 `{ isHydrating, markHydrated }`(`HydrationContextValue`)를 반환합니다. 클라이언트 사이드 렌더링에서 하이드레이션 완료 여부에 따라 **분기**해야 할 때는 `isHydrating`을 구조 분해 할당하세요.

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

브라우저 전용 상태(localStorage, `window.matchMedia` 등)에 의존하는 UI에 유용합니다. SSR과 클라이언트 간 불일치를 방지하려면 하이드레이션이 완료될 때까지 `null`을 렌더링하세요.

## 스트리밍 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

스트리밍 환경에서는 데이터에 바인딩된 섹션 주위에 `<Suspense>` 경계를 두는 것을 권장합니다. `useQuery`에 `{ suspense: true }`를 전달하면 깔끔하게 연동됩니다.

## 사용자별 dehydration {#per-user-dehydration}

인증된 데이터에는 요청 범위(request-scoped) 캐시를 사용하세요. 베어러(bearer) 자격 증명을 받는 업스트림 서비스의 경우, 호출을 수행하는 HTTP 클라이언트에 토큰을 설정하세요. 업스트림 기본 URL은 신뢰할 수 있는 서버 설정에 보관해야 합니다.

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

요청한 사용자가 수신할 권한이 있는 데이터만 페이지에 포함하세요.

## dehydration에서 쿼리 제외하기 {#excluding-queries-from-dehydration}

`dehydrate()`는 인자를 받지 않으며, **성공한** 일반 쿼리만 자동으로 dehydrate합니다. 오류가 발생했거나 진행 중인 쿼리, 그리고 모든 [`useSensitiveQuery`](./react.md#usesensitivequery) 항목(SSR 중에는 idle 상태를 반환하며 비공개 캐시 네임스페이스에 저장됨)은 자동으로 제외되고, 뮤테이션 상태는 요청 단위 로컬 상태로 취급됩니다. 그 외 일반 캐시 항목을 스냅샷에서 추가로 제외하려면 dehydrate 전에 해당 항목을 제거하세요.

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 번들 크기 고려 사항 {#bundle-size-considerations}

브라우저와 SSR은 동일한 패키지 진입점을 사용합니다. `transport: 'http'`를 선택하면 HTTP 경로로 실행되어 서버에서 소켓을 열지 않습니다. 번들 크기는 import 구성과 번들러 출력 결과에 따라 달라집니다.

## 주의 사항 {#caveats}

- **구독은 유지되지 않습니다.** 서버 측에서는 구독이 시작되지 않으며, 클라이언트가 이를 이어받아 처리합니다.
- dehydration 시점에 진행 중인 **낙관적 뮤테이션(optimistic mutation)**은 손실되므로 먼저 완료되도록 해야 합니다.
- **시간에 민감한 데이터**(시계, "X분 전" 표시 등)는 래퍼 요소에 `suppressHydrationWarning`을 지정하거나 `useHydration`으로 제어되는 렌더링이 필요합니다.

## 모범 사례 {#best-practices}

- **초기 화면(above-the-fold) 데이터를 프리페치하세요.** 앱 전체를 dehydrate하지 말고, 초기 렌더링을 채우는 데 필요한 쿼리만 선택하세요.
- **사용자별 클라이언트를 사용하세요.** 서버 측 클라이언트를 여러 요청 간에 재사용하지 마세요.
- **dehydrate된 쿼리에는 `staleTime > 0`을 설정하세요.** 그렇지 않으면 클라이언트가 즉시 다시 가져오게 되어 SSR의 이점이 사라집니다.
- **브라우저 전용 UI에는 `useHydration`을 사용하세요.** 테마 전환, 위치 정보(geolocation), 기능 플래그 등을 안전하게 제어할 수 있습니다.

## 안티패턴 {#anti-patterns}

- **사용자 간에 dehydrate된 캐시를 공유하는 것.** 데이터가 유출될 수 있습니다.
- **서버에서 WebSocket을 스트리밍하는 것.** 하이드레이션 이전에는 WebSocket이 동작하지 않습니다. 캐시는 다시 하이드레이션되지만 실시간 구독은 클라이언트에서 시작됩니다.
- **대응하는 서버 프리페치 없이 `client.hydrate()`를 호출하는 것.** 캐시가 비어 있어 불필요한 복잡성만 추가됩니다.

## 참고 항목 {#see-also}

- [캐싱](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR 동작 방식
- [전송 계층](./transports.md) — 엣지 런타임용 HTTP
