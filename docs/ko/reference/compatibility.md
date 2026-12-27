---
id: "ko/reference/compatibility"
slug: "/ko/docs/reference/compatibility"
title: "호환성 및 상태"
description: "런타임 요구사항, 패키지 경계, 버전 관리, 그리고 구현된 API와 설계 제안 간의 구분을 설명합니다."
locale: "ko"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# 호환성 및 상태 {#compatibility-and-status}

[API 색인](./api-index.mdx)은 공개 내보내기(export)의 Git 스냅샷을 기록합니다. 거기에 표시된 커밋을 사용 중인 빌드와 대조해 보세요. 레지스트리 설치의 경우, 배포된 타입 선언 파일과 정확한 패키지 버전의 태그를 확인하세요. [릴리스 노트](../community/changelog.md)에서 배포된 기능과 해당 가이드 링크를 확인할 수 있습니다.

| 대상 | 요구사항 또는 경계 |
| --- | --- |
| Titan | Node.js 22 이상, ESM |
| Omnitron CLI 및 데몬 | Node.js 22.x의 경우 22.14+, 23.x의 경우 23.6+, 또는 24+ ([설치 요구사항](../getting-started/installation.md#prerequisites)) |
| 소스 워크스페이스 | pnpm 12.16.1; 루트 `packageManager` 필드에 명시된 버전 사용 |
| TypeScript 애플리케이션 | 레거시 데코레이터 및 데코레이터 메타데이터; [빠른 시작](../getting-started/quickstart.md) 참조 |
| 브라우저 RPC | `netron-browser`; HTTP 및 WebSocket 지원, UI 프레임워크에 독립적 |
| React 통합 | `netron-react` 및 Prism; React 및 UI 의존성은 해당 패키지의 `peerDependencies` 참조 |
| 기타 런타임 | [크로스 런타임 테스트](../testing/cross-runtime.md)는 일부 패키지만 다루며, Bun 또는 Deno에서의 데몬 지원을 보장하지 않음 |
| 데몬 IPC | Unix 소켓; 데몬을 채택하기 전에 운영체제와 배포 대상을 검증할 것 |
| 인프라 프로비저닝 | 컨테이너 기반 인프라의 경우 Docker 필요; [베어메탈](../deployment/bare-metal.md)은 별도 요구사항 존재 |
| 문서 사이트 | 자체 매니페스트와 TypeScript 버전을 가진 별도의 Lumen 소비자; 미배포 소스는 표준 SDK 브리지를, 릴리스된 패키지는 레지스트리 잠금 파일을 사용할 것 |

## 구현된 API와 설계 비교 {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room)와 [Event flows](../omnitron/flows.md)에는 0.4.15에서 사용할 수 있는 워크플로가 포함되어 있습니다. **Design proposal** 또는 **Design RFC**로 표시된 페이지는 추가적인 보장 사항이나 애플리케이션 수준의 동작을 설명합니다.
[권한 부여 섹션](../auth/index.md)에는 이러한 설계가 포함되어 있으며, 이는 완전한 권한 시스템을 한 번에 설치해 주는 스위치가 아닙니다.

데몬은 `admin`, `operator` 및 `viewer` 운영자 역할을 정의합니다. 접근 권한은
각 메서드의 명시적 역할 목록을 기준으로 검사됩니다. 컨트롤 플레인 자격 증명은
별도의 서비스 ID를 사용합니다. 경계에 대해서는 [인증 및 RBAC](../omnitron/auth-rbac.md)을
참조하세요. 애플리케이션은 자체적인 최종 사용자 역할을 정의합니다.

## 버전 관리 {#versioning}

Omnitron은 1.0 이전(pre-1.0) 단계입니다. 마이너 릴리스에서 공개 계약이 변경될 수 있습니다.
업그레이드하기 전에 다음 절차를 따르세요.

1. [변경 로그](../community/changelog.md)와 관련 마이그레이션 가이드를 읽습니다.
2. 패키지 잠금 파일을 커밋하고 해당 정확한 의존성 그래프에서 빌드합니다.
3. 서버와 클라이언트를 모두 의도한 계약에 맞춰 컴파일합니다.
4. 실제 RPC 호출, 인증 및 복구 절차를 테스트합니다.
5. 이전 애플리케이션 아티팩트와 데이터베이스 복구 계획을 유지합니다.

공유 타입은 컴파일 과정에서 호환되지 않는 코드를 잡아냅니다. 하지만 이미 배포된 구버전 클라이언트가
새 버전의 서버를 호출하는 것까지 막지는 못합니다. 이러한 경우에 대비해 하위 호환성 유지 또는
단계적 동시 롤아웃을 계획하세요.

## 호환성 문제 보고하기 {#reporting-a-compatibility-problem}

패키지 버전, Node.js 버전, 운영체제, 전송 계층(transport), 컴파일러 구성 및
작은 재현 예제를 포함하여 [이슈](https://github.com/omnitron-dev/omni/issues)로 제출해 주세요.
