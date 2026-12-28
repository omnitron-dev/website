---
sidebar_position: 3
id: "ko/foundations/monorepo"
slug: "/ko/docs/foundations/monorepo"
title: "모노레포 구조"
description: "Omnitron 소스 저장소에서 슈퍼바이저, 공개 패키지, 빌드 태스크 및 테스트의 위치를 확인합니다."
locale: "ko"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# 모노레포 구조 {#monorepo-layout}

<https://github.com/omnitron-dev/omni>에 위치한 Omnitron 소스 트리입니다.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — 슈퍼바이저, CLI 및 컨트롤 플레인
    - `webapp/` — 자체 워크스페이스로 등록된 Console
- `packages/`
  - `titan/` — 애플리케이션 수명 주기, 의존성 주입 및 Netron 코어
  - `titan-auth/` — 인증
  - `titan-cache/` — 캐싱
  - `titan-database/` — Kysely 통합 및 마이그레이션
  - `titan-discovery/` — 서비스 디스커버리
  - `titan-events/` — 이벤트 버스
  - `titan-health/` — 헬스 인디케이터
  - `titan-lock/` — 분산 락
  - `titan-lumen/` — 권한 기반 문서 서비스 및 영구 작성(durable authoring)
  - `titan-mailer/` — 이메일 전송
  - `titan-metrics/` — 메트릭 수집 및 영속화
  - `titan-notifications/` — 알림 채널
  - `titan-pm/` — 프로세스 관리
  - `titan-ratelimit/` — 속도 제한(Rate limiting)
  - `titan-redis/` — Redis 통합
  - `titan-scheduler/` — 예약 작업
  - `titan-storage/` — 스토리지 계약 및 어댑터
  - `titan-telemetry-relay/` — 영구 텔레메트리 전송
  - `prism/` — 공유 React 컴포넌트 및 디자인 시스템
  - `lumen/` — 문서 빌드, CLI 및 정적 사이트 생성
  - `lumen-ast/` — 문서 컴파일러 및 HTML, Markdown, Typst 출력
  - `lumen-ui/` — 문서 내비게이션 및 대화형 컴포넌트
  - `lumen-migrate/` — 문서 마이그레이션 도구
  - `netron-browser/` — 브라우저 RPC 클라이언트
  - `netron-http-core/` — 공유 HTTP 전송 계약
  - `netron-protocol/` — 공유 와이어 프로토콜
  - `netron-react/` — React RPC 통합
  - `access/` — 공유 접근 제어 기본 요소
  - `common/` — 공유 유틸리티
  - `cuid/` — 고유 식별자
  - `eventemitter/` — 동기 및 비동기 이벤트
  - `msgpack/` — MessagePack 직렬화
  - `testing/` — 테스트 헬퍼 및 런타임 어댑터
  - `kb/` — 지식 베이스 도구
- `tools/` — 내부 저장소 도구(예: `tools/lint`)
- `.xec/` — 저장소 및 릴리스 명령
- `pnpm-workspace.yaml` — 워크스페이스 및 의존성 정책
- `turbo.json` — 태스크 그래프 및 캐시 설정
- `package.json` — 저장소 진입점
:::

## 워크스페이스 경계 {#workspace-boundaries}

`pnpm-workspace.yaml`은 네 개의 워크스페이스 glob을 선언합니다:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

웹 콘솔은 `omnitron` 앱 트리 내부에 위치하지만
별도의 독립 워크스페이스이므로 명시적으로 등록됩니다.

## 빌드 오케스트레이션 {#build-orchestration}

Xec은 저장소 검증 및 릴리스를 오케스트레이션합니다. Turbo는
`turbo.json`에 선언된 패키지 태스크 그래프와 빌드 캐시를 제공합니다.
특정 영역에 집중해 개발할 때는 패키지 스크립트도 계속 사용할 수 있습니다:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## 패키지 독립성 {#package-independence}

`packages/` 아래의 모든 패키지는 독립적으로 배포됩니다.
사용자는 필요한 패키지만 가져다 쓰면 되며, `@omnitron-dev/titan` 내부의 어떤 코드도
`@omnitron-dev/prism`을 임포트하지 않고, 그 반대도 마찬가지입니다.

Titan 모듈은 각자의 의존성과 피어(peer) 요구 사항을 선언합니다.
애플리케이션에 필요한 통합 기능만 선택하여 사용할 수 있으며, 예를 들어 `titan-cache`는
`titan-database`를 필요로 하지 않습니다. 정확한 계약 사항은 각 패키지 매니페스트를 참조하시기 바랍니다.
