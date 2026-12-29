---
sidebar_position: 1
id: "ko/reference/packages"
slug: "/ko/docs/reference/packages"
title: "패키지 인덱스"
description: "모노레포에서 배포되는 모든 패키지를 역할별로 정리했습니다."
locale: "ko"
canonicalId: "reference/packages"
canonicalSha256: "22718acbe47e3425"
---

# 패키지 인덱스 {#package-index}

이 패키지들은 [프라이빗 Omnitron 레지스트리](../getting-started/package-registry.md)에서 제공됩니다. 설치 명령어를 실행하기 전에 프로젝트를 설정하고 읽기 권한을 확인하시기 바랍니다.

구축하려는 시스템 영역에 따라 패키지를 선택합니다. [API 인덱스](./api-index.mdx)에는 인덱싱된 커밋 기준의 공개 진입점과 심볼 선언이 나열되어 있습니다. 소스 SDK나 버전이 혼합된 애플리케이션의 경우 [호환성 가이드](./compatibility.md)와 [구성 경계](../foundations/composition.md)를 확인하시기 바랍니다.

## 서버 사이드 / 백엔드 {#server-side--backend}

### 코어 프레임워크 {#core-framework}

| 패키지 | 설명 | 필수 여부 |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | 백엔드 프레임워크 — DI, 모듈, 생명주기, **4가지 전송 계층(HTTP/WS/TCP/Unix)이 모두 내장된 서버 사이드 Netron**, 유효성 검증, 오류 처리 | ✓ |

`@omnitron-dev/titan`은 **자체 완결적(self-sufficient)**입니다. 모든 전송 계층을 포함한 서버 사이드 Netron이 하위 경로 내보내기(`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`)로 내부에 함께 제공됩니다. 서버 측에는 별도의 추가 패키지가 필요하지 않습니다.

### 백엔드 모듈 (선택 사항) {#backend-modules-opt-in}

동일한 워크스페이스 릴리스에서 개별적으로 설치할 수 있는 패키지들입니다. 선택한 백엔드에 선언된 피어 의존성(peer dependencies)과 선택적 드라이버를 함께 설치하시기 바랍니다. 패키지 경계만으로 독립적인 버전 호환성을 유추해서는 안 됩니다.

| 패키지 | 용도 |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS 인증(HS256 / RS256 / ES256), 공유 세션 및 세션 권한(session-authority) 프리셋, 쿠키/Bearer 토큰 전송, 소유자 복구 |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU 및 선택적 호출자 제공 L2 어댑터 |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + 마이그레이션 + RLS 플러그인 |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis 기반 서비스 디스커버리 + 하트비트 |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 이력 기능을 갖춘 인프로세스 이벤트 버스 |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | 상태(health) 및 준비(readiness) 프로브(k8s 형태) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 분산 Redis 락(Lua 스크립트, UUID 소유권) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 호스팅 문서 서비스, 접근 필터링, 실시간 편집 및 MCP 어댑터 |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP 서비스, 템플릿 및 선택적 영구 SQL 아웃박스 워커 |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | 네이티브 카운터 / 게이지 / 히스토그램 및 시계열 저장소, 선택적 텍스트 내보내기 |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | 다중 채널 전송 + DLQ + rotif 메시징 |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | 프로세스 관리자 / 워커 풀 / 오토스케일링 |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | 토큰 버킷(Token-bucket) / 슬라이딩 윈도우(sliding-window) / 고정 윈도우(fixed-window) |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis 클라이언트(클러스터, Sentinel, 이름 지정 인스턴스) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | 로컬 및 S3 객체 어댑터 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 영속성을 지원하는 Cron / 인터벌 / 타임아웃 스케줄러 |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | 저장 후 전달(Store-and-forward) 텔레메트리(WAL 기반) |

## 브라우저 사이드 / 프론트엔드 {#browser-side--frontend}

| 패키지 | 프레임워크 | 필요한 경우 |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **프레임워크 비의존적** — 바닐라 JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Titan 백엔드를 호출하는 브라우저 클라이언트를 구축하는 경우 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **React 전용** — netron-browser 기반의 선택적 계층 | 프론트엔드에서 React를 사용하는 경우 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **React 전용** — MUI v9 디자인 시스템 | 프론트엔드에서 React를 사용하며 사전 구축된 컴포넌트가 필요한 경우 |

**사용 매트릭스:**

| 프론트엔드 스택 | 설치 항목 |
| -------------- | ------- |
| 바닐라 JS / TypeScript | `netron-browser`만 설치 |
| Vue 3 | `netron-browser`만 설치 (`reactive`/`ref`로 래핑) |
| Svelte | `netron-browser`만 설치 (스토어로 래핑) |
| Solid | `netron-browser`만 설치 (시그널로 래핑) |
| Angular | `netron-browser`만 설치 (서비스 / RxJS로 래핑) |
| Lit | `netron-browser`만 설치 |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ 선택적 `prism`) |
| Web Worker | `netron-browser`만 설치 |

## 문서화 및 퍼블리싱 (Lumen) {#documentation-and-publishing-lumen}

| 패키지 | 역할 |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | 정적 문서 컴파일러, 코퍼스 그래프, 검증 게이트, Pagefind 검색 및 CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX 파서, 타입 지정 AST, HTML/Markdown/Typst 변환, 구문 강조, 다이어그램 및 MCP 계약 |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | 문서 레이아웃, 다국어 검색 대화상자 및 선택적 아일랜드 하이드레이션(selective island hydration) 런타임 |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus 콘텐츠 마이그레이션 및 라우트/앵커 계약 비교 |

## 슈퍼바이저 (선택 사항) {#supervisor-opt-in}

| 패키지 | 설명 |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | 애플리케이션 슈퍼바이저 + CLI + 웹 콘솔 + MCP 서버. 선택 사항입니다. [Titan vs Omnitron](../foundations/titan-vs-omnitron.md)을 참조하시기 바랍니다. |

## 공유 유틸리티 (프레임워크 비의존적) {#shared-utilities-framework-agnostic}

특정 기능에 집중된 패키지들입니다. 위의 모든 패키지에서 내부적으로 사용되며, Omnitron 외 프로젝트에서도 재사용할 수 있습니다.

| 패키지 | 용도 |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 의존성 없는 역할, 권한 카탈로그 및 컴파일된 검사 기능 |
| [`@omnitron-dev/common`](../utilities/common.md) | 타입 서술어(type predicates), 프로미스 헬퍼, 객체 도구, 자료구조 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 충돌 방지 URL 안전 고유 ID |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 병렬/직렬/리듀스(parallel/serial/reduce)를 지원하는 비동기 이벤트 이미터 |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | 네이티브 JS 타입(Date, Map, Set, BigInt, Error)을 지원하는 확장 가능한 MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | 지식 베이스 프레임워크(`omnitron kb mcp`의 기반) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | 크로스 런타임 테스트 유틸리티(Node + Bun + Deno) |

### 공유 내부 패키지 {#shared-internals}

배포되는 패키지가 두 개 더 있지만, 사용자가 직접 설치할 필요는 없습니다. `titan`과 `netron-browser`가 모두 이 패키지들에 의존하며, 바로 그것이 핵심입니다. 과거에는 네트워크 양단에서 따로 복제되어 서로 어긋나곤 했던 정의들을 단일 정의로 통합한 패키지입니다.

| 패키지 | 용도 |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | 와이어 패킷, 서비스 정의, 식별자 및 공유 오류 계층 구조. 의존성 없음 |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 환경 중립적인 HTTP 프리미티브 — 캐시 관리자, 재시도 관리자, 쿼리 빌더, 구성 가능한 요청 프록시 |

이 패키지들의 버전은 이를 사용하는 상위 패키지에 맞춰 함께 이동하므로, 이 패키지들이 아닌 상위 패키지의 버전을 고정하시기 바랍니다.

이 패키지들에 대한 자세한 내용은 [프로토콜 및 HTTP 프리미티브](./protocol.md)를, 선언된 모든 진입점은 [API 인덱스](./api-index.mdx)를 참조하시기 바랍니다.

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

### 전체 Omnitron 슈퍼바이저 기반 플랫폼 {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## 참고 항목 {#see-also}

- [설치](../getting-started/installation.md) — 상세 설치 경로 및 하위 경로 임포트
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — Omnitron 없이 실행할 수 있는 구성
- [아키텍처](../foundations/architecture.md) — 계층 구성 방식
- [비교](../comparison.md) — 대안 스택과의 비교
