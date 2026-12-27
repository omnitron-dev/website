---
sidebar_position: 1
id: "ko/frontend/overview"
slug: "/ko/docs/frontend/overview"
title: "프론트엔드 개요"
description: "Titan 앱의 브라우저 측 전반을 다루는 세 가지 패키지입니다."
locale: "ko"
canonicalId: "frontend/overview"
canonicalSha256: "f49bd8d3d3386e72"
---

# 프론트엔드 개요 {#frontend-overview}

> **서버 측** Netron은 Titan 자체에 내장되어 있습니다
> (`@omnitron-dev/titan/netron`, 네 가지 전송 계층 모두 포함). 이 섹션에서는 **브라우저 측**을 다룹니다.

브라우저 측 패키지:

| 패키지 | 역할 | 프레임워크 | 크기 |
| ------ | ---- | ---------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC 전송(HTTP + WebSocket), 미들웨어, 인증, 멀티 백엔드 풀 | **프레임워크 비종속** — 바닐라 JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React 훅, 쿼리/뮤테이션 캐시, 인증 가드, 개발자 도구 | **React 전용** — netron-browser 위의 선택적 레이어 | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | 디자인 시스템: MUI v9 컴포넌트, 블록, 레이아웃, 폼, 훅 | **React 전용** (MUI v9은 React 기반) — 선택 사항 | 선택한 컴포넌트 및 피어 의존성에 따라 다름; 사용하지 않는 모듈은 제거됨 |

`netron-browser`는 어디서나 동작합니다. **React 앱에만** `netron-react` + `prism`을
추가하세요. Vue / Svelte / Solid / Angular / Lit에서는
`netron-browser`를 직접 사용하고, 각 프레임워크의
반응성 프리미티브로 호출을 감싸서 사용하세요.

## 패키지 조합 방식 {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

일반적인 화면 구성:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

세 개의 패키지, 하나의 화면, 코드 생성 없음.

## 엔드투엔드 타입 {#end-to-end-types}

스키마 파일도, 코드 생성 단계도, 수동 동기화도 필요 없습니다.
TypeScript 컴파일러가 곧 단일 진실 공급원(source of truth)입니다:

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

서버에서 메서드 시그니처가 변경되면 동일한 `tsc` 실행 단계에서
모든 호출 측 빌드가 즉시 실패합니다.

## 처음부터 앱 연결하기 {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }   from '@omnitron-dev/netron-react';
import { AuthProvider }                        from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }        from '@omnitron-dev/prism/core';
import { RouterProvider }                      from 'react-router-dom';

const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { config: { storage: 'memory' }, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

라우터는 네트워크, 인증, 테마 프로바이더 내부에서 선택된 페이지를 렌더링합니다. `useService`는 연결된 백엔드가 게시한 서비스를 호출합니다. 인증 API는 `useAuth()`에서 제공하는 `login` / `logout`이며,
`<AuthGuard>` / `<GuestGuard>` / `<RoleGuard>` / `<PermissionGuard>` 라우트 가드와 함께 사용합니다 — 전체 API는
[netron-react / Auth](./netron/auth.md)를 참고하세요.

## 기본 제공 멀티 백엔드 지원 {#multi-backend-out-of-the-box}

여러 Netron 서버와 통신해야 하나요? `NetronProvider`를
`MultiBackendProvider`로 교체하세요:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / 멀티 백엔드](./netron/react.md#multi-backend-support).

## 패키지별 기능 위치 {#what-lives-where}

| 필요한 기능 | 사용할 모듈 |
| ----------- | ----------- |
| 테마, 색상, 타이포그래피 | `@omnitron-dev/prism/theme` |
| 대시보드 / 인증 / 데이터 그리드 셸 | `@omnitron-dev/prism/blocks` |
| 사이드바 + 상단바 레이아웃 | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / 폼 필드 | `@omnitron-dev/prism` 또는 `@omnitron-dev/prism/components` |
| 스키마 인식 폼 | `@omnitron-dev/prism/forms` |
| 영구 UI 상태(사이드바 열림, 다크 모드) | `@omnitron-dev/prism/state` |
| 일반 React 훅 (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| 컴포넌트 내부의 타입 안전 RPC 호출 | `@omnitron-dev/netron-react`의 `useService` |
| WebSocket 기반 실시간 데이터 | `@omnitron-dev/netron-react`의 `useSubscription` |
| 로그인 플로우 + 라우트 가드 | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| 멀티 백엔드 설정 | `@omnitron-dev/netron-react`의 `MultiBackendProvider` |
| 순수 RPC 클라이언트(React 없음) | `@omnitron-dev/netron-browser`의 `createClient` |
| 크로스 탭 인증 동기화 | `@omnitron-dev/netron-browser`의 `AuthenticationClient` |
| 캐시, 재시도, 서킷 브레이커 | `@omnitron-dev/netron-browser/middleware` |

## 번들 전략 {#bundle-strategy}

| 단계 | 번들 목표 |
| ---- | --------- |
| 초기 페인트(인증 화면) | 인증 화면과 해당 프로바이더만 로드 |
| 인증된 셸 | 인증 후 대시보드 레이아웃과 공유 내비게이션 추가 |
| 라우트별 페이지 | `React.lazy()`로 지연 로드하고 생성된 라우트 청크를 측정 |
| 차트 / 에디터 / 지도 | 해당 기능을 사용하는 라우트와 함께 엔진과 스타일 로드 |

루트 및 `@omnitron-dev/prism/components`에서 이름 지정 임포트(named import)를 사용하면 사용하지 않는
모듈이 제거됩니다. `components/card`, `components/chart`,
`components/map`, `components/editor`, `components/emoji-picker` 같은 공개 하위 경로도
명시적 조합과 지연 로딩을 위해 제공됩니다. 선언된 내보내기(export)만
공개되며, 모든 소스 디렉터리에 대한 와일드카드 매핑은 제공되지 않습니다.

필요한 경우 각 컴포넌트의 문서화된 CSS 엔트리를 임포트하세요. CSS는
프로덕션 출력에 그대로 유지됩니다. 패키지 아카이브 검사는 단순한 `Card`
소비자가 선택적 엔진을 포함하지 않으며, 선택한 캘린더, 지도 및
스타일시트 의존성이 유지되는지를 검증합니다. 이는 애플리케이션 전체 크기를 보장하는 기준은 아니므로,
실제 프로덕션 빌드에서 초기 요청, 라우트 청크 및 공유 피어 의존성을 직접
측정하시기 바랍니다.

## 프로덕션 레퍼런스 {#production-reference}

Omnitron Console(`apps/omnitron/webapp/`)은 전적으로
이 세 패키지로 구축되어 있습니다. 약 20개의 페이지, 멀티 백엔드, 전체 RBAC,
실시간 구독, 개발자 도구를 포함하며, 라우트 맵은
[Console](../omnitron/console.md)에서 확인할 수 있습니다.

## 더 읽어보기 {#read-on}

- [Prism](./prism/index.md) — 디자인 시스템 심층 안내
- [netron-browser](./netron/browser.md) — 전송 클라이언트
- [netron-react](./netron/react.md) — React 훅
