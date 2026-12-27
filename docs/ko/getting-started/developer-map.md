---
id: "ko/getting-started/developer-map"
slug: "/ko/docs/getting-started/developer-map"
title: "개발자 맵"
description: "개발 작업에서 가이드, API 레퍼런스, 검증 단계로 바로 연결되는 경로를 제공합니다."
locale: "ko"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# 개발자 맵 {#developer-map}

현재 진행 중인 작업을 선택하세요. 각 경로는 실무 가이드와 애플리케이션이 복잡해질 때 필요한 레퍼런스를 연결해 줍니다.

## 백엔드 구축하기 {#build-a-backend}

| 작업 | 가이드 | 검증 |
| --- | --- | --- |
| 패키지 액세스 구성 | [레지스트리 설정](./package-registry.md) | 패키지 메타데이터 읽기 및 아카이브 호스트 확인 |
| 서비스 시작 | [빠른 시작](./quickstart.md) · [수명 주기](../titan/application/lifecycle.md) | 컴파일, RPC 호출 1회 실행, 정상 중지 |
| 의존성 구성 | [모듈 시스템](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | 그래프 해석 및 재정의(override) 테스트 |
| 데이터 저장 | [데이터베이스](../titan/modules/database.mdx) | 마이그레이션 실행 및 트랜잭션 롤백 테스트 |
| 호출 인증 | [토큰 발급](../auth/token-issuance.md) · [RPC 인증](../titan/netron/authentication.md) | 누락, 만료 및 권한 부족 자격 증명 테스트 |
| 테넌트 격리 | [컨텍스트 가드](../titan/modules/rls.md) · [데이터베이스](../titan/modules/database.mdx) | 테넌트 간 읽기 및 쓰기 시도 |
| 작업 조율 | [잠금](../titan/modules/lock.mdx) · [스케줄러](../titan/modules/scheduler.mdx) | 잠금 유실, 작업 중복 및 종료 테스트 |
| 의존성 장애 복구 | [복원력](../titan/resilience/overview.md) | 타임아웃, 리소스 고갈 및 복구 테스트 |

## 인터페이스 구축하기 {#build-an-interface}

| 작업 | 가이드 | 검증 |
| --- | --- | --- |
| 모든 UI에서 RPC 호출 | [브라우저 클라이언트](../frontend/netron/browser.md) | 연결, 호출, 타입 지정 오류 처리, 연결 해제 |
| React에서 쿼리 | [React 바인딩](../frontend/netron/react.md) · [캐싱](../frontend/netron/caching.md) | 로딩, 빈 상태, 오류, 변이(mutation) 및 무효화 |
| 화면 구성 | [Prism 컴포넌트](../frontend/prism/components.md) · [레이아웃](../frontend/prism/layouts.md) | 키보드 탐색 및 좁은 뷰포트 |
| 입력 수집 | [폼](../frontend/prism/forms.md) | 클라이언트 유효성 검사 및 서버 거부 |
| 기본 설정 유지 | [상태](../frontend/prism/state.md) · [테마](../frontend/prism/theme.md) | 하이드레이션 및 영속 상태 마이그레이션 |
| REST 엔드포인트 호출 | [HTTP 클라이언트](../frontend/prism/http.md) | 요청 취소 및 명시적 재시도 정책 |
| 컴포넌트 소스 적용 | [Prism CLI](../frontend/prism/cli.md) | 복사된 코드 및 레지스트리 차이(diff) 검토 |
| 접근성 검증 | [접근성](../frontend/prism/accessibility.md) | 포커스, 레이블, 두 가지 테마 및 확대/축소 |

## 테스트 및 운영하기 {#test-and-operate}

| 작업 | 가이드 | 검증 |
| --- | --- | --- |
| 모듈 테스트 | [테스팅](../testing/index.md) · [테스트 헬퍼](../testing/testing-package.md) | 정리(cleanup) 대기, 상태 및 스토리지 격리 |
| 애플리케이션 감독 | [운영](../omnitron/overview.md) · [구성](../omnitron/configuration.md) | 상태 확인(health), 재시작 및 종료 동작 |
| 릴리스 배포 | [릴리스 수명 주기](../omnitron/releases.md) | 빌드, 게이트 검증, 배포, 증명(attest) 및 롤백 리허설 |
| 배포 진단 | [CLI](../omnitron/cli.md) · [관찰 가능성](../omnitron/observability.md) | 실제 런타임 및 진단 결과 검사 |
| 프로덕션 준비 | [프로덕션 준비 상태](../deployment/production-readiness.md) | 장애 및 복구 절차 테스트 |

## 프로젝트 생성 및 작업 자동화 {#projects-and-automation}

| 작업 | 가이드 | 검증 |
| --- | --- | --- |
| 스타터 선택 | [프로젝트 및 스택](../omnitron/projects.md#choose-a-project) | 생성된 서비스, 데이터베이스 작업 또는 Xec 태스크 실행 |
| 에이전트 팀 연결 | [Agent Studio](../omnitron/studio.md#team-room) | 범위가 지정된 작업을 할당하고 프로젝트 룸에서 결과 확인 |
| 호스트 이벤트에 응답 | [이벤트 플로우](../omnitron/flows.md#disk-space) | 활성화 전 정상, 공간 부족 및 복구 수치 미리보기 |
| 중단된 실행 검사 | [파이프라인](../omnitron/automation.md) | 재개하기 전에 단계별 결과와 원격 영수증 비교 |

## 정확한 API 찾기 {#find-the-exact-api}

의존성을 선택하려면 [패키지 인덱스](../reference/packages.md)를 사용하고, 내보내기(export) 또는 가져오기(import) 경로를 찾으려면 [API 인덱스](../reference/api-index.mdx)를 사용하세요. 구성 방식은 [모듈 맵](../titan/modules/module-map.mdx)에서 설명합니다. 용어 정의는 [용어집](../reference/glossary.md)에서 확인할 수 있습니다.

**Design RFC**로 표시된 페이지는 추가 구현이 필요한 애플리케이션 아키텍처를 설명합니다. RFC의 코드 형태를 채택하기 전에 배포된 모듈 레퍼런스를 먼저 읽어보세요.
