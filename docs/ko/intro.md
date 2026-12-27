---
sidebar_position: 1
id: "ko/intro"
slug: "/ko/docs/intro"
title: "소개"
description: "튜토리얼을 선택하거나, 실행 중인 노드를 검사하고, 배포를 추적하거나, 공개 API를 찾아보세요."
locale: "ko"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Omnitron 시작하기 {#get-started-with-omnitron}

TypeScript 서비스를 빌드하고, 클라이언트를 연결하거나, 자체 머신에서 서비스를 실행해 보세요.
[빠른 시작](./getting-started/quickstart.md)에서 클라이언트가 HTTP를 통해
`signals.read()`를 호출하는 예제를 바로 확인할 수 있습니다. Node.js와 npm만 있으면
자체 머신에서 예제를 실행할 수 있으며, 계정, 데이터베이스, Docker 또는 데몬이 필요하지 않습니다.

## 시작 지점 선택하기 {#choose-a-starting-point}

| 원하는 작업 | 시작 위치 | 결과 확인 |
| --- | --- | --- |
| 패키지 설치 | [패키지 레지스트리](./getting-started/package-registry.md) | 로그인 없이 특정 Titan 버전 확인 |
| 직접 만들며 학습 | [애플리케이션 튜토리얼](./tutorial/index.md) | React 클라이언트에서 서비스 호출 |
| 실행 중인 노드 확인 | [CLI 상태 확인](./omnitron/cli.md#check-a-running-node) | 소유자, 빌드 및 하위 프로세스 대조 |
| 단일 스택 조사 | [읽기 전용 명령 빌드](./omnitron/cli.md#inspect-one-stack) | 애플리케이션 상태와 인프라 준비 상태 비교 |
| 릴리스 추적 | [배포 점검](./omnitron/cli.md#trace-a-deployment) | 선택된 릴리스와 실행 중인 각 세대(generation) 검증 |
| 패키지 또는 심볼 찾기 | [API 색인](./reference/api-index.mdx) | 임포트 경로 및 소스를 현재 빌드와 비교 |
| 시스템 실행 위치 결정 | [개인정보 보호 및 소유권](./foundations/privacy.md) | 각 데이터 저장소 및 외부 연결 식별 |

## 스택 구성 {#the-stack}

[Titan](./titan/overview.md)은 서비스를 실행합니다. [Netron](./titan/netron.md)은
HTTP 또는 WebSocket을 통해 서비스를 브라우저 클라이언트에 연결합니다.
[Prism](./frontend/prism/index.md)은 React 컴포넌트를 제공합니다.
[Lumen](./lumen/overview.md)은 문서를 게시합니다.

[Omnitron 슈퍼바이저](./omnitron/overview.md)는 선택 사항입니다. CLI와 Console을 통해
프로세스와 인프라를 관리합니다.
[노드 살펴보기](./omnitron/architecture.md)에서 백엔드, 소유자 및 가디언을 거쳐
명령이 전달되는 과정을 추적할 수 있습니다.

## 네트워크 경계를 넘는 계약 {#contracts-across-the-wire}

TypeScript 타입을 공유하면 양쪽이 동일한 계약에 맞춰 컴파일될 때 실수를 잡아낼 수 있습니다.
런타임에서는 독립적으로 배포되는 서비스에 대해 [입력 검증](./titan/validation/overview.md),
[호출자 인증](./titan/netron/authentication.md) 및
[서비스 버전 관리](./titan/netron/services.md)를 적용하세요.

## 의도적으로 기능 추가하기 {#add-capabilities-deliberately}

[개발자 맵](./getting-started/developer-map.md)에서 다음 작업을 선택하세요.
각 가이드와 구체적인 확인 절차가 짝을 이루고 있습니다. 개별 패키지의
수명 주기 요구사항 및 구성은 [Titan 모듈 맵](./titan/modules/module-map.mdx)을 활용하세요.

## 설계를 채택하기 전에 구현 상태 확인하기 {#read-implementation-status-before-adopting-a-design}

**Design RFC**는 제안 사항을 설명합니다. 예를 들어
[권한 부여 설계](./auth/index.md)는 슈퍼바이저의
[운영자 역할](./omnitron/auth-rbac.md)보다 더 넓은 범위를 다룹니다.
실행 중인 버전에 대한 [호환성](./reference/compatibility.md)과
[릴리스 노트](./community/changelog.md)를 확인하세요.

## 소스에서 작업하기 {#work-from-source}

[플랫폼](https://github.com/omnitron-dev/omni)과
[문서](https://github.com/omnitron-dev/website)는 별도의 리포지토리로 관리됩니다.
[기여 가이드](./community/contributing.md)에서 두 리포지토리를 모두 검증하는 방법을 설명합니다.
