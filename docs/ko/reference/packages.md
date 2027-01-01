---
sidebar_position: 1
id: "ko/reference/packages"
slug: "/ko/docs/reference/packages"
title: "패키지 색인"
description: "모노레포에서 배포되는 모든 패키지를 역할별로 정리했습니다."
locale: "ko"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# 패키지 색인 {#package-index}

이 패키지들은 [비공개 Omnitron 레지스트리](../getting-started/package-registry.md)에서 제공됩니다. 설치 명령을 실행하기 전에 프로젝트를 설정하고 읽기 권한을 확인하세요.

구축하려는 시스템 영역에 맞는 패키지를 선택하세요. [API 색인](./api-index.mdx)에서는 인덱싱된 커밋 기준의 공개 진입점과 심볼 선언을 확인할 수 있습니다. 소스 SDK 또는 혼합 버전 애플리케이션을 다루는 경우 [호환성 가이드](./compatibility.md)와 [조합 경계](../foundations/composition.md)를 확인하세요.

## 서버 측 / 백엔드 {#server-side--backend}

### 코어 프레임워크 {#core-framework}

| 패키지 | 설명 | 필수 여부 |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | 백엔드 프레임워크 — DI, 모듈, 생명주기, **4가지 트랜스포트(HTTP/WS/TCP/Unix)가 모두 내장된 서버 측 Netron**, 유효성 검증, 오류 처리 | ✓ |

`@omnitron-dev/titan`은 **자체 완결형** 패키지입니다. 모든 트랜스포트를 포함한 서버 측 Netron이 서브패스 내보내기(`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`)로 함께 제공됩니다. 서버 구성을 위해 별도의 패키지를 추가할 필요가 없습니다.

### 백엔드 모듈 (선택 설치) {#backend-modules-opt-in}

동일한 워크스페이스 릴리스에서 개별적으로 설치할 수 있는 패키지들입니다. 선택한 백엔드에 맞게 선언된 피어(peer) 의존성과 선택적 드라이버를 함께 설치하세요. 패키지 경계만으로 독립적인 버전 호환성이 보장된다고 가정해서는 안 됩니다.

| 패키지 | 용도 |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS 인증(HS256 / RS256 / ES256), 공유 세션·세션 권한 기관·`service-token` 프리셋, 쿠키/베어러 토큰 트랜스포트 및 소유자 복구 |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU 및 선택적 호출자 제공 L2 어댑터 |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + 마이그레이션 + RLS 플러그인 |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis 기반 서비스 디스커버리 + 하트비트 |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 이력(history) 기능을 갖춘 인프로세스 이벤트 버스 |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | 상태(health) 및 준비(readiness) 프로브 (k8s 형식) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 분산 Redis 잠금 (Lua 스크립트, UUID 소유권) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 호스팅 문서 서비스, 접근 필터링, 실시간 편집 및 MCP 어댑터 |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP 서비스, 템플릿 및 선택적 내구성 SQL 아웃박스 워커 |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | 네이티브 카운터 / 게이지 / 히스토그램 및 시계열 저장소; 선택적 텍스트 내보내기 |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | 다중 채널 전송 + DLQ + rotif 메시징 |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | 프로세스 매니저 / 워커 풀 / 오토스케일링 |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | 토큰 버킷 / 슬라이딩 윈도우 / 고정 윈도우 |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis 클라이언트 (클러스터, 센티넬, 명명된 인스턴스) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | 로컬 및 S3 객체 어댑터 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 영속성을 지원하는 Cron / 인터벌 / 타임아웃 |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | 저장 후 전달(store-and-forward) 방식의 텔레메트리 (WAL 기반) |

## 브라우저 측 / 프론트엔드 {#browser-side--frontend}

| 패키지 | 프레임워크 | 필요한 경우 |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **프레임워크 비종속** — 바닐라 JS, Vue, Svelte, Solid, Angular, Lit, React, Web Worker | Titan 백엔드를 호출하는 브라우저 클라이언트를 구축할 때 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **React 전용** — `netron-browser` 위에 얹는 선택적 계층 | 프론트엔드에서 React를 사용할 때 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **React 전용** — MUI v9 디자인 시스템 | 프론트엔드에서 React를 사용하며 사전 구축된 컴포넌트가 필요할 때 |

**사용 조합표:**

| 프론트엔드 스택 | 설치 패키지 |
| -------------- | ------- |
| 바닐라 JS / TypeScript | `netron-browser`만 설치 |
| Vue 3 | `netron-browser`만 설치 (`reactive`/`ref`로 래핑) |
| Svelte | `netron-browser`만 설치 (스토어로 래핑) |
| Solid | `netron-browser`만 설치 (시그널로 래핑) |
| Angular | `netron-browser`만 설치 (서비스 / RxJS로 래핑) |
| Lit | `netron-browser`만 설치 |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ 선택 사항 `prism`) |
| Web Worker | `netron-browser`만 설치 |

## 문서화 및 퍼블리싱 (Lumen) {#documentation-and-publishing-lumen}

| 패키지 | 역할 |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | 정적 문서 컴파일러, 코퍼스 그래프, 검증 게이트, Pagefind 검색 및 CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX 파서, 타입 지정 AST, HTML/Markdown/Typst 변환, 구문 강조, 다이어그램 및 MCP 규약 |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | 문서 레이아웃, 다국어 검색 대화상자 및 선택적 아일랜드 하이드레이션 런타임 |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus 콘텐츠 마이그레이션 및 라우트/앵커 규약 비교 |

## 슈퍼바이저 (선택 설치) {#supervisor-opt-in}

| 패키지 | 설명 |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | 애플리케이션 슈퍼바이저 + CLI + 웹 콘솔 + MCP 서버. 선택 사항입니다. [Titan vs Omnitron](../foundations/titan-vs-omnitron.md)을 참고하세요. |

## 공용 유틸리티 (프레임워크 비종속) {#shared-utilities-framework-agnostic}

특정 기능에 집중한 패키지들입니다. 위의 모든 패키지에서 내부적으로 사용되며, Omnitron 외의 프로젝트에서도 재사용할 수 있습니다.

| 패키지 | 용도 |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 의존성 없는 역할(role), 권한 카탈로그 및 컴파일된 검사 로직 |
| [`@omnitron-dev/common`](../utilities/common.md) | 타입 서술자(predicate), Promise 헬퍼, 객체 도구, 자료구조 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 충돌 저항성이 있는 URL 안전 고유 ID |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 병렬/직렬/리듀스(reduce)를 지원하는 비동기 이벤트 이미터 |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | 네이티브 JS 타입(Date, Map, Set, BigInt, Error)을 지원하는 확장 가능한 MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | 지식 베이스 프레임워크 (`omnitron kb mcp`의 기반) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | 크로스 런타임 테스트 유틸리티 (Node + Bun + Deno) |

### 공용 내부 패키지 {#shared-internals}

별도로 존재하며 배포되는 패키지가 두 개 더 있지만, 직접 설치할 필요는 없습니다. `titan`과 `netron-browser`가 모두 이 패키지들에 의존하며, 통신 양쪽에서 각각 복제되어 어긋나던 정의를 단일 정의로 통합하는 것이 그 목적입니다.

| 패키지 | 용도 |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | 와이어 패킷, 서비스 정의, 식별자 및 공용 오류 계층. 의존성 없음 |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 환경 비종속 HTTP 프리미티브 — 캐시 매니저, 재시도 매니저, 쿼리 빌더, 구성 가능한 요청 프록시 |

이 패키지들의 버전은 이를 소비하는 패키지와 함께 이동하므로, 이 패키지들이 아니라 소비하는 패키지의 버전을 고정하세요.

이 패키지들에 대해서는 [프로토콜 및 HTTP 프리미티브](./protocol.md)를, 선언된 모든 진입점에 대해서는 [API 색인](./api-index.mdx)을 참고하세요.

## 라이선스 {#license}

모든 패키지에 MIT 라이선스가 적용됩니다.

## 설치 조합표 {#install-matrices}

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

## 참고 문서 {#see-also}

- [설치](../getting-started/installation.md) — 상세 설치 경로 및 서브패스 임포트
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — Omnitron 없이 실행되는 구성 요소
- [아키텍처](../foundations/architecture.md) — 계층이 조합되는 방식
- [비교](../comparison.md) — 대안 스택과의 비교
