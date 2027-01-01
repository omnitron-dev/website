---
sidebar_position: 1
id: "ko/frontend/netron/index"
slug: "/ko/docs/frontend/netron"
title: "개요"
description: "브라우저 측 Netron RPC — netron-browser + netron-react."
locale: "ko"
canonicalId: "frontend/netron/index"
canonicalSha256: "c10bfa3163c828e5"
---

# 브라우저에서의 Netron {#netron-in-the-browser}

> **서버 측 Netron에 대한 참고 사항:** 서버는 4가지 전송 방식(HTTP / WebSocket / TCP / Unix)을 모두 포함하여 Titan 자체 내부의 `@omnitron-dev/titan/netron`에 내장되어 있습니다. 서버용 패키지를 별도로 설치할 필요가 없습니다. 이 섹션에서는 **브라우저 측** 클라이언트만 다룹니다.

두 개의 패키지가 Netron RPC의 브라우저 측을 담당합니다.

| 패키지 | 역할 | 프레임워크 |
| ------- | ---- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | 전송 계층 — HTTP, WebSocket, 미들웨어, 인증, 멀티 백엔드 | **프레임워크 비종속** — Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React 전용 훅, 프로바이더, 캐시, 개발자 도구 | **React 전용** |

React 앱에서는 두 패키지를 모두 설치합니다. React가 아닌 앱에서는 `netron-browser`만 설치하세요.

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## 두 패키지의 관계 {#how-they-relate}

```mermaid
flowchart LR
  App[Your component]
  Hook[netron-react hook<br/>useQuery / useService]
  Cache[QueryCache]
  Client[netron-browser<br/>NetronClient]
  MW[Middleware pipeline]
  Wire[(HTTP / WS)]
  Server[Titan @Service / @Public]

  App --> Hook --> Cache --> Client --> MW --> Wire --> Server
```

**`netron-browser`는 기반 패키지**이며 모든 JavaScript 환경에서 동작합니다. **`netron-react`는 선택적 계층**으로, 캐시, Suspense, 프로바이더, 개발자 도구, 멀티 백엔드 훅 등 React 연동 기능을 추가합니다. Vue / Svelte / Solid / Angular / Lit 앱에서는 사용하는 프레임워크의 반응성(reactivity) 기본 요소로 `netron-browser` 호출을 직접 감싸서 사용하세요.

## 심층 가이드 {#deep-dives}

주제별 레퍼런스입니다.

- [전송(Transports)](./transports.md) — HTTP 또는 WebSocket 엔드포인트 선택, React에서의 선택 및 재연결 동작
- [미들웨어(Middleware)](./middleware.md) — 3단계 파이프라인, 내장 미들웨어, 커스텀 미들웨어
- [캐싱(Caching)](./caching.md) — LRU 캐시, stale-while-revalidate, 태그 무효화
- [인증 관리자(Auth manager)](./auth.md) — 토큰 로테이션, 탭 간 동기화, 비활성 타임아웃
- [멀티 백엔드(Multi-backend)](./multi-backend.md) — `MultiBackendProvider`, 라우팅, 백엔드별 훅
- [오류 처리(Error handling)](./errors.md) — 타입이 지정된 오류, 재시도 분류, 서킷 브레이커
- [테스트(Testing)](./testing.md) — TestNetronProvider, 통합 패턴
- [SSR](./ssr.md) — 디하이드레이션(dehydration) / 하이드레이션(hydration)

## 빠른 시작 — 단일 백엔드 {#quick-start--single-backend}

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
}

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
});

function App() {
  return (
    <NetronProvider client={client}>
      <UserCard userId="u_42" />
    </NetronProvider>
  );
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading } = users.getUser.useQuery([userId]);
  return isLoading ? <Skeleton /> : <div>{data.email}</div>;
}
```

## 빠른 시작 — 멀티 백엔드 {#quick-start--multi-backend}

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth',    transport: 'http' },
    media:   { path: '/media',   transport: 'http' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'events',  backend: 'streams' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

## 참고 자료 {#see-also}

- [Prism / Netron 통합](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  Prism을 통한 헬퍼 재내보내기(re-export)
- [Titan / Netron](../../titan/netron.md) — 서버 측 구현
- [아키텍처](../../titan/concepts/architecture.md) — 전체 크로스 스택 구조
