---
id: "ko/reference/compatibility"
slug: "/ko/docs/reference/compatibility"
title: "호환성 및 상태"
description: "런타임 요구 사항, 패키지 경계, 버전 관리, 그리고 구현된 API와 설계 제안 간의 구분을 설명합니다."
locale: "ko"
canonicalId: "reference/compatibility"
canonicalSha256: "0fc9b649dfeaef01"
---

# 호환성 및 상태 {#compatibility-and-status}

[API 인덱스](./api-index.mdx)는 공개 내보내기의 Git 스냅샷을 기록합니다. 거기에 표시된 커밋을 사용 중인 빌드와 대조해 보십시오. 레지스트리를 통해 설치한 경우에는 함께 제공된 타입 선언과 정확한 패키지 버전에 해당하는 태그를 참조하십시오. [릴리스 노트](../community/changelog.md)에는 출시된 기능과 관련 가이드가 연결되어 있습니다.

| 영역 | 요구 사항 또는 경계 |
| --- | --- |
| Titan | Node.js 22 이상(Bun `>=1.2.0` 선택 사항), ESM |
| Lumen, `titan-lumen`, `netron-react` 및 `testing` | Node.js 22.12 이상(`>=22.12.0`) |
| Omnitron CLI 및 데몬 | Node.js 22.x의 경우 22.14+, 23.x의 경우 23.6+, 또는 24+([설치 요구 사항](../getting-started/installation.md#prerequisites)) |
| 소스 워크스페이스 | pnpm 12.16.1; 루트 `packageManager` 필드의 버전을 사용하십시오 |
| TypeScript 애플리케이션 | 레거시 데코레이터 및 데코레이터 메타데이터; [빠른 시작](../getting-started/quickstart.md)을 참조하십시오 |
| 브라우저 RPC | `netron-browser`; UI 프레임워크와 독립적인 HTTP 및 WebSocket |
| React 통합 | `netron-react` 및 Prism; React 및 UI 의존성은 해당 패키지의 `peerDependencies`를 참조하십시오 |
| 기타 런타임 | [크로스 런타임 테스트](../testing/cross-runtime.md)가 일부 패키지를 다루지만 Bun이나 Deno에서의 데몬 지원을 보장하지는 않습니다 |
| 데몬 IPC | Unix 소켓; 데몬을 도입하기 전에 운영체제와 배포 대상을 검증하십시오 |
| 인프라 프로비저닝 | 컨테이너 기반 인프라용 Docker; [베어메탈](../deployment/bare-metal.md)에는 별도의 요구 사항이 있습니다 |
| 문서 사이트 | 자체 매니페스트와 TypeScript 버전을 갖춘 별도의 Lumen 컨슈머; 미공개 소스에는 표준 SDK 브리지를, 릴리스된 패키지에는 레지스트리 잠금을 사용하십시오 |

## 구현된 API와 설계 구분 {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room)와 [이벤트 플로우](../omnitron/flows.md)에는 0.4.15부터 제공된 워크플로우가 포함되어 있습니다(현재 릴리스: `0.4.43`). **Design proposal** 또는 **Design RFC**로 표시된 페이지는 추가적인 보장 사항이나 애플리케이션 수준의 동작을 설명합니다. [권한 부여 섹션](../auth/index.md)에는 이러한 설계가 포함되어 있으며, 완전한 권한 시스템을 즉시 설치해 주는 스위치가 아닙니다.

데몬은 `admin`, `operator`, `viewer` 운영자 역할을 정의합니다. 접근 권한은 각 메서드의 명시적 역할 목록을 기준으로 검사됩니다. 컨트롤 플레인 자격 증명은 별도의 서비스 ID를 사용합니다. 경계에 대한 자세한 내용은 [인증 및 RBAC](../omnitron/auth-rbac.md)를 참조하십시오. 애플리케이션은 자체적인 최종 사용자 역할을 정의합니다.

## 버전 관리 {#versioning}

Omnitron은 아직 1.0 이전 버전입니다. 마이너 릴리스에서 공개 계약이 변경될 수 있습니다. 업그레이드하기 전에 다음 사항을 확인하십시오:

1. [변경 로그](../community/changelog.md)와 관련 마이그레이션 가이드를 읽으십시오.
2. 패키지 잠금 파일을 커밋하고 해당 의존성 그래프 그대로 빌드하십시오.
3. 의도한 계약을 기준으로 서버와 클라이언트를 모두 컴파일하십시오.
4. 실제 RPC 호출, 인증 및 복구 절차를 테스트하십시오.
5. 이전 애플리케이션 아티팩트와 데이터베이스 복구 계획을 보관하십시오.

공유 타입은 컴파일 시 호환되지 않는 코드를 잡아낼 수 있습니다. 하지만 이미 배포된 구버전 클라이언트가 신버전 서버를 호출하는 것까지 막을 수는 없습니다. 이러한 경우에 대비해 하위 호환성이나 조율된 롤아웃을 계획하십시오.

## 호환성 문제 보고 {#reporting-a-compatibility-problem}

패키지 버전, Node.js 버전, 운영체제, 트랜스포트, 컴파일러 설정 및 간단한 재현 예제를 포함하여 [이슈](https://github.com/omnitron-dev/omni/issues)로 등록해 주십시오.
