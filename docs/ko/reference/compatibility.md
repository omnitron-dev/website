---
id: "ko/reference/compatibility"
slug: "/ko/docs/reference/compatibility"
title: "호환성 및 상태"
description: "런타임 요구 사항, 패키지 경계, 버전 관리 및 구현된 API와 설계 제안 간의 구분을 설명합니다."
locale: "ko"
canonicalId: "reference/compatibility"
canonicalSha256: "197194b997575c7c"
---

# 호환성 및 상태 {#compatibility-and-status}

[API 인덱스](./api-index.mdx)에는 공개 내보내기(public exports)의 Git 스냅샷이 기록되어 있습니다. 사용 중인 빌드와 해당 페이지에 표시된 커밋을 대조해 확인하십시오. 레지스트리에서 설치한 경우에는 배포된 선언 파일과 정확한 패키지 버전에 해당하는 태그를 참고하시기 바랍니다. [릴리스 노트](../community/changelog.md)에는 배포된 기능과 관련 가이드가 연결되어 있습니다.

| 영역 | 요구 사항 또는 경계 |
| --- | --- |
| Titan | Node.js 22 이상(Bun `>=1.2.0` 선택 사항), ESM |
| Lumen, `titan-lumen`, `netron-react` 및 `testing` | Node.js 22.12 이상(`>=22.12.0`) |
| Omnitron CLI 및 데몬 | 22.x에서는 Node.js 22.14+, 23.x에서는 23.6+, 또는 24+([설치 요구 사항](../getting-started/installation.md#prerequisites)) |
| 스토리지 작업 저널(`openStorageJournal`) | POSIX 호스트 및 `enableDefensive`와 `StatementSync.prototype.iterate`를 지원하는 Node.js `node:sqlite`(테스트 기준 버전: Node.js 24.13.0) |
| 소스 워크스페이스 | pnpm 12.31.0; 루트 `packageManager` 필드에 명시된 버전을 사용하십시오 |
| TypeScript 애플리케이션 | 레거시 데코레이터 및 데코레이터 메타데이터; [빠른 시작](../getting-started/quickstart.md)을 참고하십시오 |
| 브라우저 RPC | `netron-browser`; HTTP 및 WebSocket 지원, UI 프레임워크와 무관함 |
| React 통합 | `netron-react` 및 Prism; React 및 UI 의존성은 각 패키지의 `peerDependencies`를 확인하십시오 |
| 기타 런타임 | [크로스 런타임 테스트](../testing/cross-runtime.md)는 일부 패키지를 대상으로 하며, Bun이나 Deno에서의 데몬 지원을 보장하지 않습니다 |
| 데몬 IPC | Unix 소켓; 데몬을 도입하기 전에 운영체제와 배포 대상을 검증하십시오 |
| 인프라 프로비저닝 | 컨테이너 기반 인프라는 Docker 사용; [베어메탈](../deployment/bare-metal.md)에는 별도의 요구 사항이 있습니다 |
| 문서 사이트 | 자체 매니페스트와 TypeScript 버전을 가진 별도의 Lumen 소비자; 미배포 소스의 경우 표준 SDK 브리지를 사용하고 배포된 패키지의 경우 레지스트리 잠금 파일을 사용하십시오 |

## 구현된 API와 설계 비교 {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room)와 [이벤트 플로우](../omnitron/flows.md)에는 0.4.15부터 제공되는 워크플로가 포함되어 있습니다(현재 릴리스: `0.4.49`). **Design proposal** 또는 **Design RFC**로 표시된 페이지는 추가적인 보장 사항이나 애플리케이션 수준의 동작을 설명합니다. [권한 부여 섹션](../auth/index.md)에는 이러한 설계가 포함되어 있으며, 완전한 권한 시스템을 한 번에 설치해 주는 스위치는 아닙니다.

데몬은 `admin`, `operator`, `viewer` 운영자 역할을 정의합니다. 접근 권한은 각 메서드의 명시적 역할 목록을 기준으로 검사됩니다. 컨트롤 플레인 자격 증명에는 별도의 서비스 ID가 사용됩니다. 경계에 대한 자세한 내용은 [인증 및 RBAC](../omnitron/auth-rbac.md)를 참고하십시오. 애플리케이션은 자체 최종 사용자 역할을 정의합니다.

## 버전 관리 {#versioning}

Omnitron은 아직 1.0 이전 버전입니다. 마이너 릴리스에서도 공개 계약(public contract)이 변경될 수 있습니다. 업그레이드하기 전에 다음 절차를 따르십시오:

1. [변경 로그](../community/changelog.md)와 관련 마이그레이션 가이드를 읽으십시오.
2. 패키지 잠금 파일을 커밋하고 해당 의존성 그래프에서 정확히 빌드하십시오.
3. 의도한 계약에 맞춰 서버와 클라이언트를 모두 컴파일하십시오.
4. 실제 RPC 호출, 인증 및 복구 절차를 검증하십시오.
5. 이전 애플리케이션 아티팩트와 데이터베이스 복구 계획을 보관하십시오.

공유 타입은 컴파일 시점에 호환되지 않는 코드를 감지합니다. 하지만 이미 배포된 구버전 클라이언트가 신버전 서버를 호출하는 것까지 막을 수는 없습니다. 이러한 경우에 대비해 하위 호환성이나 조율된 롤아웃 계획을 수립하십시오.

## 호환성 문제 보고 {#reporting-a-compatibility-problem}

패키지 버전, Node.js 버전, 운영체제, 트랜스포트, 컴파일러 설정 및 간단한 재현 예제를 포함하여 [이슈](https://github.com/omnitron-dev/omni/issues)로 보고해 주십시오.
