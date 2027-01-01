---
sidebar_position: 1
id: "ko/tutorial/index"
slug: "/ko/docs/tutorial"
title: "개요"
description: "빈 폴더에서 배포된 앱까지 완성하는 6단계 튜토리얼입니다."
locale: "ko"
canonicalId: "tutorial/index"
canonicalSha256: "8aca571c2fc56f12"
---

# 튜토리얼 — 처음부터 배포까지 {#tutorial-from-zero-to-deployed}

[첫 번째 HTTP 호출](../getting-started/quickstart.md#inside-the-call)을 바탕으로 단계를 진행합니다. 각 단계는 하나의 계층을 추가하며 다음으로 넘어가기 전에 확인할 수 있는 검증 과정을 포함합니다. 워크스페이스 전체에서 동일한 Omnitron SDK 릴리스를 사용하세요. 이 예제들은 0.4.46 버전을 기준으로 합니다.

튜토리얼을 마치면 다음 구성을 갖추게 됩니다.
- 인증 및 데이터베이스를 포함한 Titan 백엔드
- React + Prism + netron-react 프론트엔드
- 단위 / 통합 / E2E 테스트
- 단일 호스트 Docker Compose 배포

## 단계별 구성 {#the-steps}

| 단계 | 구현 내용 | 소요 시간 |
| ---- | -------------- | ---- |
| [1. 스캐폴딩](./01-scaffold.md) | 빈 모노레포 → 인사말을 출력하는 첫 번째 Titan 앱 | 10분 |
| [2. 서비스](./02-service.md) | 실제 데이터베이스가 연결된 타입 기반 RPC 서비스 | 20분 |
| [3. 인증](./03-auth.md) | JWT 로그인, 세션, 역할 기반 접근 제어 메서드 | 25분 |
| [4. 프론트엔드](./04-frontend.md) | 서비스를 호출하는 React + Prism + netron-react UI | 30분 |
| [5. 테스트](./05-tests.md) | 단위 / 모듈 / 통합 / E2E 테스트 커버리지 | 25분 |
| [6. 배포](./06-deploy.md) | 서버에 배포하는 Docker Compose 스택 | 30분 |

총 소요 시간: 처음부터 시작 시 약 2.5시간.

## 표기 규칙 {#conventions}

- 각 단계는 워크스페이스 루트에서 시작합니다. 표시된 파일의 상위 디렉터리를 생성하고 `<like this>`처럼 표시된 플레이스홀더를 적절한 값으로 치환합니다.
- 각 단계는 이전 단계가 끝난 지점에서 이어서 진행합니다.
- 최종 코드는 모노레포의 `apps/api/`와 `apps/web/`에 위치합니다.

## 사전 요구 사항 {#prerequisites}

- [서비스 및 슈퍼바이저용 Node.js](../getting-started/installation.md#prerequisites)
- [프로젝트 레지스트리 라우팅](../getting-started/package-registry.md#pnpm)이 설정된 pnpm 12
- 로컬 PostgreSQL 및 배포 단계를 위한 Docker
- 2단계와 3단계의 SQL 파일 실행을 위한 `psql` 클라이언트
- 코드 편집기(TypeScript 지원을 위해 VS Code 권장)

## 이 튜토리얼에서 전제하는 지식 {#what-this-tutorial-assumes-you-know}

- 실제 앱을 배포해 본 수준의 TypeScript 지식
- `useState + useEffect` 수준의 React 지식
- 기초적인 SQL 지식
- 기본적인 Git 사용법

**필요하지 않은** 지식은 다음과 같습니다.

- DI 경험(필요할 때 설명합니다.)
- RPC 프레임워크(Netron이 자체적으로 설명됩니다.)
- 데코레이터(TypeScript 수준에서 예제를 통해 자연스럽게 익힐 수 있습니다.)

## 튜토리얼 완료 후 {#when-youre-done}

다음 내용을 익히게 됩니다.
- Titan 서비스를 정의하고 Netron을 통해 노출하는 방법
- DI 컨테이너를 효과적으로 사용하는 방법
- 인증과 RLS를 연결하는 방법
- 엔드 투 엔드 타입을 지원하는 React UI를 구축하는 방법
- 모든 계층에서 테스트를 작성하는 방법
- 프로덕션 환경에 배포하는 방법

이후 모든 모듈, API, 레시피를 다룬 [레퍼런스 문서](../intro.md)를 통해 지식을 더욱 심화할 수 있습니다.
