---
sidebar_position: 11
id: "ko/frontend/netron/ssr"
slug: "/ko/docs/frontend/netron/ssr"
title: "서버 사이드 렌더링 (SSR)"
description: "서버 사이드 렌더링 — dehydrate / hydrate 및 하이드레이션 안전성."
locale: "ko"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "d39da7ff6cfb0f07"
---

# 서버 사이드 렌더링 (SSR) {#ssr}

netron-react는 서버에서 QueryCache를 직렬화하고 클라이언트에서 다시 하이드레이션(rehydrate)하는 방식으로 서버 사이드 렌더링을 지원합니다.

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

서버의 `dehydrate()`는 캐시의 일반 객체 스냅샷을 (`await` 없이 동기적으로) 반환합니다. 클라이언트의 `hydrate()` 메서드는 해당 스냅샷으로부터 새 클라이언트의 캐시를 채웁니다.

## 하이드레이션 동작 방식 {#hydration-semantics}

하이드레이션 후 동작은 다음과 같습니다:
- 서버에서 캐시된 쿼리는 마운트 시 다시 페치되지 **않습니다**(`staleTime` 기준이 지나 stale 상태가 되기 전까지). `DehydratedState`는 `QueryRead`를 생략하며, `hydrate()`는 모든 항목을 `lastReadRevision: 0` 및 `isReadConfirmed: false`로 초기화합니다. 즉, 하이드레이션된 SSR 스냅샷은 클라이언트 측 읽기 확인(read confirmation)을 단정하지 않습니다.
- 구독(subscription)은 이어지지 않으며, 클라이언트 측에서 다시 구독합니다.
- 뮤테이션 상태는 디하이드레이션되지 않습니다(요청 범위 내 로컬 상태입니다).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()`은 불리언이 아니라 `{ isHydrating, markHydrated }` (`HydrationContextValue`)를 반환합니다. 클라이언트 사이드 렌더링에서 하이드레이션 완료 여부에 따라 **분기**해야 하는 경우 `isHydrating`을 구조 분해 할당하세요:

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

브라우저 전용 상태(localStorage, `window.matchMedia` 등)에 의존하는 모든 UI에 유용합니다. 하이드레이션이 완료될 때까지 `null`을 렌더링하여 SSR과 클라이언트 간의 불일치를 방지하세요.

## 스트리밍 SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

스트리밍을 사용할 때는 데이터와 바인딩된 섹션 주위에 `<Suspense>` 경계를 배치하는 것이 좋습니다. `useQuery`에 `{ suspense: true }`를 전달하면 자연스럽게 통합됩니다.

## 사용자별 디하이드레이션 {#per-user-dehydration}

인증된 데이터에는 요청 범위(request-scoped) 캐시를 사용하세요. Bearer 자격 증명을 수락하는 업스트림 서비스의 경우, 호출을 수행하는 HTTP 클라이언트에 토큰을 설정하세요. 업스트림 기본 URL은 신뢰할 수 있는 서버 구성에 보관하세요.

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

페이지에는 요청한 사용자가 수신할 수 있는 데이터만 포함하세요.

## 디하이드레이션에서 쿼리 제외하기 {#excluding-queries-from-dehydration}

`dehydrate()`는 인자를 받지 않으며, **성공한** 일반 쿼리만 자동으로 디하이드레이션합니다. 오류가 발생했거나 진행 중인(in-flight) 쿼리와 모든 [`useSensitiveQuery`](./react.md#usesensitivequery) 항목(SSR 중에는 유휴(idle) 상태를 반환하고 비공개 캐시 네임스페이스에 저장됨)은 자동으로 제외되며, 뮤테이션 상태는 요청 범위 내 로컬 상태입니다. 일반 캐시 항목 중 추가적인 항목을 스냅샷에서 제외하려면 디하이드레이션하기 전에 제거하세요:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## 번들 크기 고려 사항 {#bundle-size-considerations}

브라우저와 SSR은 동일한 패키지 진입점(entry point)을 사용합니다. `transport: 'http'`를 선택하면 HTTP 경로가 실행되어 서버에서 소켓을 열지 않습니다. 번들 크기는 임포트(import)와 번들러 출력 결과에 따라 달라집니다.

## 주의 사항 {#caveats}

- **구독은 유지되지 않습니다.** 서버 측에서는 구독이 시작되지 않으며 클라이언트가 이를 이어받아 처리합니다.
- 디하이드레이션 시점에 진행 중인 **낙관적 뮤테이션(optimistic mutations)**은 손실됩니다. 먼저 완료되도록 두세요.
- **시간에 민감한 데이터**(시계, "X분 전" 등)에는 래퍼(wrapper) 요소에 `suppressHydrationWarning`을 지정하거나 `useHydration`으로 제어되는 렌더링이 필요합니다.

## 모범 사례 {#best-practices}

- **스크롤 없이 바로 보이는 영역(above-the-fold)의 데이터를 미리 가져오세요(prefetch).** 앱 전체를 디하이드레이션하지 말고, 초기 렌더링을 채우는 쿼리만 선택하세요.
- **사용자별 클라이언트를 사용하세요.** 여러 요청에 걸쳐 서버 측 클라이언트를 재사용하지 마세요.
- **디하이드레이션된 쿼리에는 `staleTime > 0`을 설정하세요.** 그렇지 않으면 클라이언트가 즉시 다시 페치하여 SSR의 이점이 사라집니다.
- **브라우저 전용 UI에는 `useHydration`을 사용하세요.** 테마 전환, 위치 정보(geolocation), 기능 플래그(feature flags) 등을 게이트(gate) 처리하세요.

## 안티패턴 {#anti-patterns}

- **사용자 간에 디하이드레이션된 캐시 공유.** 데이터가 유출될 수 있습니다.
- **서버에서 WebSocket 스트리밍 사용.** 하이드레이션 전에는 WS가 작동하지 않습니다. 캐시는 다시 하이드레이션되지만 실시간 구독은 클라이언트에서 시작됩니다.
- **일치하는 서버 프리페치 없이 `client.hydrate()` 호출.** 캐시가 비어 있으므로 아무런 이점 없이 복잡성만 증가합니다.

## 함께 보기 {#see-also}

- [캐싱](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR 동작 방식
- [전송(Transports)](./transports.md) — 엣지 런타임용 HTTP
