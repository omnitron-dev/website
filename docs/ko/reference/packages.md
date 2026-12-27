---
sidebar_position: 1
id: "ko/reference/packages"
slug: "/ko/docs/reference/packages"
title: "패키지 인덱스"
description: "모노레포에서 배포되는 모든 패키지를 역할별로 정리했습니다."
locale: "ko"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# 패키지 인덱스 {#package-index}

이 패키지들은 [프라이빗 Omnitron 레지스트리](../getting-started/package-registry.md)에서 제공됩니다. 설치 명령을 실행하기 전에 프로젝트를 설정하고 읽기 권한을 확인하세요.

구축하려는 시스템 영역에 맞는 패키지를 선택하세요. [API 인덱스](./api-index.mdx)에서는 인덱싱된 커밋 기준의 공개 진입점과 심볼 선언을 확인할 수 있습니다. 소스 SDK 또는 혼합 버전 애플리케이션의 경우 [호환성 가이드](./compatibility.md)와 [구성 경계](../foundations/composition.md)를 참고하세요.

## 서버 측 / 백엔드 {#server-side--backend}

### 코어 프레임워크 {#core-framework}

| 패키지 | 설명 | 필수 여부 |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | 백엔드 프레임워크 — DI, 모듈, 생명주기, **4가지 전송 계층(HTTP/WS/TCP/Unix)이 모두 내장된 서버 측 Netron**, 유효성 검사, 오류 처리 | ✓ |

`@omnitron-dev/titan`은 **독립적으로 완결된(self-sufficient)** 패키지입니다. 모든 전송 계층을 포함한 서버 측 Netron이 하위 경로 내보내기(`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`)로 함께 제공됩니다. 서버 구성에 추가 패키지는 필요하지 않습니다.

### 백엔드 모듈 (선택 사항) {#backend-modules-opt-in}

동일한 워크스페이스 릴리스에서 별도로 설치할 수 있는 패키지들입니다. 선택한 백엔드에 맞게 선언된 peer 의존성과 선택적 드라이버를 설치하세요. 패키지 경계만으로 독립적인 버전 호환성을 추론해서는 안 됩니다.

| 패키지 | 용도 |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT 인증(HS256 / RS256 / ES256, JWKS, 토큰 캐시) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU 및 선택적 호출자 제공 L2 어댑터 |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + 마이그레이션 + RLS 플러그인 |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis 기반 서비스 디스커버리 + 하트비트 |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 이력(history) 기능을 갖춘 인프로세스 이벤트 버스 |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | 헬스 및 준비 상태(readiness) 프로브(Kubernetes 형식) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 분산 Redis 락(Lua 스크립트, UUID 소유권) |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Titan 호스팅 문서 서비스, 접근 필터링, 실시간 편집 및 MCP 어댑터 |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP 서비스, 템플릿 및 선택적 영속적 SQL 아웃박스 워커 |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | 네이티브 카운터 / 게이지 / 히스토그램 및 시계열 저장소, 선택적 텍스트 내보내기 |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | 멀티 채널 전송 + DLQ + rotif 메시징 |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | 프로세스 관리자 / 워커 풀 / 오토스케일링 |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | 토큰 버킷 / 슬라이딩 윈도우 / 고정 윈도우 |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis 클라이언트(클러스터, 센티넬, 이름 지정 인스턴스) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | 로컬 및 S3 오브젝트 어댑터 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 영속성을 지원하는 Cron / 인터벌 / 타임아웃 스케줄러 |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | 저장 후 전달(store-and-forward) 방식 텔레메트리(WAL 기반) |

## 브라우저 측 / 프론트엔드 {#browser-side--frontend}

| 패키지 | 프레임워크 | 필요한 경우 |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **프레임워크 비의존적** — 바닐라 JS, Vue, Svelte, Solid, Angular, Lit, React, Web Worker | Titan 백엔드를 호출하는 브라우저 클라이언트를 구축할 때 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **React 전용** — netron-browser 위에 제공되는 선택적 계층 | 프론트엔드에서 React를 사용할 때 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **React 전용** — MUI v9 디자인 시스템 | 프론트엔드에서 React를 사용하고 사전 구축된 컴포넌트가 필요할 때 |

**사용 매트릭스:**

| 프론트엔드 스택 | 설치 항목 |
| -------------- | ------- |
| 바닐라 JS / TypeScript | `netron-browser`만 설치 |
| Vue 3 | `netron-browser`만 설치 (`reactive`/`ref`로 감싸서 사용) |
| Svelte | `netron-browser`만 설치 (스토어로 감싸서 사용) |
| Solid | `netron-browser`만 설치 (시그널로 감싸서 사용) |
| Angular | `netron-browser`만 설치 (서비스 / RxJS로 감싸서 사용) |
| Lit | `netron-browser`만 설치 |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ 선택 사항 `prism`) |
| Web Worker | `netron-browser`만 설치 |

## 슈퍼바이저 (선택 사항) {#supervisor-opt-in}

| 패키지 | 설명 |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | 애플리케이션 슈퍼바이저 + CLI + 웹 콘솔 + MCP 서버. 선택 사항입니다. [Titan vs Omnitron](../foundations/titan-vs-omnitron.md)을 참고하세요. |

## 공유 유틸리티 (프레임워크 비의존적) {#shared-utilities-framework-agnostic}

목적에 집중된 패키지들입니다. 위 패키지들의 내부에서 공통으로 사용되며, Omnitron 외의 프로젝트에서도 재사용할 수 있습니다.

| 패키지 | 용도 |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 외부 의존성이 없는 역할, 권한 카탈로그 및 컴파일된 검사 로직 |
| [`@omnitron-dev/common`](../utilities/common.md) | 타입 서술어(type predicates), 프로미스 헬퍼, 객체 도구, 자료구조 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 충돌 방지 및 URL 안전한 고유 ID |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 병렬/직렬/리듀스 실행을 지원하는 비동기 이벤트 이미터 |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | 네이티브 JS 타입(Date, Map, Set, BigInt, Error)을 지원하는 확장 가능한 MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | 지식 기반(knowledge-base) 프레임워크 (`omnitron kb mcp`의 기반) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | 크로스 런타임 테스팅 유틸리티 (Node + Bun + Deno) |

### 공유 내부 패키지 {#shared-internals}

두 개의 패키지가 추가로 배포되어 있지만, 직접 설치할 필요는 없습니다. `titan`과 `netron-browser` 모두 이 패키지들에 의존하며, 바로 그것이 목적입니다. 과거에는 와이어(wire) 양쪽에서 각각 복사본으로 관리되어 서로 어긋나던 정의를 단일 정의로 통합한 패키지입니다.

| 패키지 | 용도 |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | 와이어 패킷, 서비스 정의, 식별자 및 공유 오류 계층 구조. 의존성 없음 |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 환경 중립적 HTTP 기본 요소 — 캐시 관리자, 재시도 관리자, 쿼리 빌더, 구성 가능한 요청 프록시 |

이 패키지들의 버전은 이를 사용하는 상위 패키지와 함께 움직이므로, 이 내부 패키지가 아닌 상위 패키지의 버전을 고정하세요.

이 패키지들에 대해서는 [프로토콜 및 HTTP 기본 요소](./protocol.md)를, 선언된 모든 진입점에 대해서는 [API 인덱스](./api-index.mdx)를 참고하세요.

## 라이선스 {#license}

모든 패키지에 MIT 라이선스가 적용됩니다.

## 설치 매트릭스 {#install-matrices}

### 백엔드 서비스 전용 {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### 백엔드 + 브라우저 클라이언트 (모든 프레임워크) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### 백엔드 + React 프론트엔드 {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### 전체 Omnitron 슈퍼바이저 플랫폼 {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## 참고 항목 {#see-also}

- [설치](../getting-started/installation.md) — 상세한 설치 경로 + 하위 경로(subpath) 임포트
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — Omnitron 없이 실행할 수 있는 구성 요소
- [아키텍처](../foundations/architecture.md) — 계층이 구성되는 방식
- [비교](../comparison.md) — 대안 스택과의 비교
