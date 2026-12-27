---
id: "ko/omnitron/access"
slug: "/ko/docs/omnitron/access"
title: "Console 접근 권한"
description: "Console과 CLI가 공유하는 사용자 역할, 유효 RPC 권한, 계정 관리 및 세션 폐기 정책을 설명합니다."
locale: "ko"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Console 접근 권한 {#console-access}

**Access** 페이지(`/access`)에서는 현재 계정의 권한을 확인할 수 있습니다. 관리자는 계정을 생성하고, 역할을 변경하며, 세션을 폐기할 수 있습니다. `omnitron access` 명령은 동일한 `OmnitronAccess` 서비스를 호출하며, 이 서비스는 PostgreSQL 및 감사(audit) 서비스가 구성된 마스터에서 실행됩니다.

## 인터페이스 전반의 단일 정책 {#one-policy-across-interfaces}

데몬은 Titan의 `@Public({ auth: … })` 메타데이터와 함께 메서드를 게시합니다. `OmnitronAccess.describe()`는 Netron에 실제로 등록된 서비스에서 해당 메타데이터를 읽어 Titan의 접근 검증기(access validator)와 권한 관리자(authorization manager)로 평가합니다. 브라우저는 `service.method` 기능 카탈로그를 전달받으며, 별도의 역할-작업 매트릭스를 중복으로 유지하지 않습니다.

| 역할 | 사용 목적 | 예시 |
| --- | --- | --- |
| `viewer` | 인프라 관측 | 상태, 로그, 메트릭, 헬스 체크 및 배포 이력 |
| `operator` | 애플리케이션 운영 | viewer의 읽기 권한에 더해 수명 주기 관리, 배포 및 허용된 노드 작업 |
| `admin` | 컨트롤 플레인 관리 | operator 작업에 더해 계정, 설정, 시크릿, SSH 터미널 및 임의 코드 자동화 |

트레이스 조회(`getTrace`, `queryTraces`, `getServiceMap`)는 viewer에게도 허용됩니다. 트레이스 수집(`ingestSpan`, `ingestBatch`)은 모니터링 데이터를 기록하는 작업이므로 `operator` 또는 `admin` 권한이 필요하며, viewer 접근 권한에는 텔레메트리 전송이 포함되지 않습니다. 이러한 RPC 메서드는 머신 ID(machine identity)에 대한 접근 권한을 암묵적으로 부여하지 않습니다.

위는 `@omnitron-dev/access/roles`를 통해 정의된 기존 데몬 역할입니다. 정확한 권한 부여는 이 요약이 아니라 각 RPC 메서드에서 결정됩니다. `service_role`은 별도의 머신 ID이므로 사용자 계정에 할당할 수 없습니다.

Prism의 경량 진입점인 `@omnitron-dev/prism/auth`는 인증 폼이나 레이아웃을 가져오지 않고도 가드(guard)를 제공합니다. Console은 카탈로그를 사용하여 내비게이션, 페이지 진입, 변경 제어 요소 및 대화 상자를 제어합니다. 화면이 보이는 동안 15초마다 카탈로그를 새로 고치며, 새로 고침에 실패하면 검증이 성공할 때까지 유효 권한을 모두 비웁니다. 역할 변경은 이 새로 고침 주기와 무관하게 서버에서 즉시 적용됩니다.

카탈로그 권한은 메서드 수준의 규칙을 설명합니다. 호출 시에는 리소스 소유권, 활성 세션 및 기타 검사도 함께 적용됩니다. 호출 인자가 필요한 동적 정책은 **Conditional**로 표시되며, UI는 이를 추측으로 미리 허용하지 않습니다. UI 요소를 숨기는 것만으로 서버의 인가(authorization)를 대신할 수는 없습니다.

## 계정 관리 {#manage-accounts}

**Access → Console accounts**에서 용도에 맞는 최소 권한 역할로 이름 있는 계정을 생성할 수 있습니다. 생성 시 기본 역할은 viewer입니다. 사용자 이름은 영문자 또는 숫자로 시작하는 1–128자의 영문자, 숫자 및 `. _ @ + -` 기호를 허용합니다. 초기 비밀번호와 이후 비밀번호 변경에는 동일한 검증 규칙(최소 15자 이상의 유니코드 문자, 최대 256 UTF-8 바이트)이 적용됩니다. 시크릿 정보는 계정 목록이나 감사 상세 내역에 절대 포함되지 않습니다.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

터미널에서 `--password-stdin` 옵션은 입력 내용이 숨겨진 프롬프트를 엽니다. 파이프를 사용하는 경우에는 EOF까지 읽습니다. 셸 인자나 저장소에 커밋되는 스크립트에 비밀번호를 직접 넣지 마십시오. 브라우저에서의 계정 생성에는 HTTPS가 필요하며, 로컬 개발을 위한 루프백(loopback) 주소는 예외로 허용됩니다.

계정 목록은 최대 100개의 항목과 연속 커서(continuation cursor)를 포함합니다. 다음 페이지를 조회하려면 `omnitron access users --after <id>`를 사용하십시오. 전역 `--json` 플래그가 지원됩니다.

### 동시 로그인 {#concurrent-sign-ins}

동일한 계정에 대한 비밀번호 확인 실패 횟수는 여러 요청이 동시에 도착하더라도 PostgreSQL에 누적됩니다. 계정이 잠기면 기록된 해제 시각까지 새 로그인 요청을 거부합니다. 로그인에 성공하면 현재 비밀번호 레코드, 잠금 상태 및 역할을 다시 확인한 뒤, 단일 트랜잭션 안에서 세션을 생성하고 실패 카운터를 초기화합니다. 데이터베이스 오류가 발생하면 두 쓰기 작업이 모두 롤백됩니다. Console 요청이 HTTP 또는 WebSocket을 통해 서비스에 도달하는 경우에도 동일한 정책이 적용됩니다.

## 역할 변경 및 세션 폐기 {#change-roles-and-revoke-sessions}

먼저 현재 역할을 확인한 다음, 이를 예상 이전 값(expected previous value)으로 지정해 제출하십시오:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

역할 변경은 PostgreSQL에서 직렬화되며 트랜잭션 내부에서 수행 주체(actor)를 다시 검증합니다. 지정한 예상 역할이 오래된 값이면 다른 관리자의 변경 사항을 덮어쓰는 대신 요청이 실패합니다. 마지막 남은 관리자는 강등할 수 없습니다. 사용자(human) 관리자는 자신의 역할을 직접 변경할 수 없으므로 다른 관리자를 통해 변경해야 합니다. 소유자 전용 로컬 CLI는 OS 인가를 거치는 복구 경로를 그대로 유지합니다.

역할을 변경하면 동일한 트랜잭션 내에서 해당 계정의 세션을 삭제하고 `account.role.change`를 기록합니다. 계정을 생성하면 `account.create`가 기록되며, 명시적 세션 폐기 시에는 `account.sessions.revoke`가 기록됩니다. 감사 로그 삽입에 실패하면 트랜잭션이 롤백됩니다. 관련 이벤트는 **Audit** 페이지나 `omnitron audit --resource account` 명령으로 확인할 수 있습니다.

감사 추적(audit trail)은 사용자 또는 로컬 CLI 호출자(`user`), 컨트롤 플레인 피어(`service`), 그리고 자율 데몬 작업(`system`)을 구분합니다. 서비스는 인증된 주체 ID(subject ID)를 유지하며, ID가 있다고 해서 사용자 계정으로 간주되지는 않습니다. Console과 CLI는 해당 ID 옆에 서비스 종류를 함께 표시합니다. 기존 감사 레코드는 원래의 증적을 그대로 보존하며 소급하여 레이블을 변경하지 않습니다.

커밋 후 데몬은 캐시된 토큰을 무효화하고 이미 승인된 영구 피어(persistent peer)에서 권한을 제거합니다. 폐기 이후에는 이미 진행 중이던 검증 작업이라도 캐시된 권한을 복원할 수 없습니다. SSH는 모든 작업 시점과 2초 주기의 수명 주기 점검 과정에서 활성 세션을 확인합니다. 해당 계정은 새 역할을 부여받기 위해 다시 로그인해야 합니다.

인증된 모든 HTTP, WebSocket 및 TCP 호출 또한 승인된 신원(identity)을 확인합니다. 사용자 JWT에는 활성 마스터 세션(`sid`)이 필요하며, 세션 없이 서명된 역할만으로는 충분하지 않습니다. 역할이 변경되면 메서드 게이트를 통과한 이후에 권한을 바꾸는 대신 기존 피어의 연결을 거부합니다. 만료된 JWT는 소켓 연결이 유지되고 있더라도 반드시 갱신해야 합니다. 세션 저장소 장애 시에는 잘못된 폐기 처리 대신 `503 SESSION_STORE_UNAVAILABLE`을 반환합니다.

이벤트 구독은 각 이벤트를 전달하기 전에 권한을 다시 확인합니다. 각 피어는 진행 중인 전송 1건, 대기 중인 이벤트 최대 256개, 대기 페이로드 최대 1 MiB까지 허용되며, 개별 이벤트 크기는 256 KiB로 제한됩니다. 인가 실패, 전송 시간 초과 또는 오버플로가 발생하면 스트림이 닫히고 Console은 폴링(polling) 모드로 복귀합니다. 이는 재재생 가능한 이벤트 저널이 아니라 실시간 알림 스트림이므로, 다시 연결하면 신뢰할 수 있는 최신 상태가 새로 고쳐집니다.

세션 폐기는 세션을 종료할 뿐 계정을 비활성화하거나 비밀번호를 변경하지 않습니다. 계정 소유자는 다시 로그인할 수 있습니다. 본인의 비밀번호를 변경하면 호출자의 현재 세션은 유지되고 나머지 세션은 모두 폐기됩니다. 로그아웃 역시 해당 세션에 대해 캐시된 권한을 무효화합니다.

## 범위 및 확장 지점 {#scope-and-extension-points}

Console 역할은 인프라 관리를 관장합니다. 애플리케이션 사용자, 조직 멤버십 및 테넌트별 정책은 애플리케이션의 접근 계층에 속하며, 자세한 내용은 [인증 및 인가](../auth/index.md)를 참조하십시오. Console에서 프로젝트를 선택하는 것은 작업 공간을 필터링할 뿐이며 테넌트 보안 경계가 **아닙니다**.

이번 릴리스는 세 가지 고정된 데몬 역할을 관리합니다. 사용자 지정 역할 편집, 프로젝트별 권한 부여, 초대, 계정 정지, SSO, 패스키(passkey) 또는 MFA 등록 기능은 포함되지 않습니다. 데이터베이스에 2단계 인증 필드가 존재하더라도 해당 흐름이 자동으로 활성화되지는 않습니다. 이러한 기능을 추가할 때는 Console에 제어 요소를 노출하기 전에 공유 접근 정책과 서버 인가를 먼저 구현해야 합니다.

## 활성화 {#activation}

마스터 백엔드와 Console은 하나의 릴리스로 함께 업데이트하십시오. 제공되는 프론트엔드를 전환하기 전에, 재시작된 마스터를 대상으로 `omnitron access show` 명령을 실행해 동작을 검증하십시오. `OmnitronAccess`가 없는 구버전 데몬은 권한 카탈로그를 제공할 수 없으므로, 새 UI는 권한을 임의로 생성하는 대신 접근을 거부합니다. 실행 중인 프론트엔드를 교체하지 않고 검증용 에셋을 스테이징하는 방법은 [Console 빌드 워크플로](./console.md#production-build)를 참조하십시오.

## 구현 및 검증 {#implementation-and-validation}

구현은 `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` 및 `webapp/src/auth/access.tsx`에 위치합니다. 새로운 퍼블릭 메서드는 카탈로그에 자동으로 나타나며, 새로운 UI 작업은 타입이 지정된 해당 RPC 권한을 사용해야 합니다.

통합 테스트는 실제 PostgreSQL 트랜잭션과 HTTP 인가를 검증하며, 역할 경계, 오래된 상태 기준의 수정(stale edit), 마지막 관리자 보호, 감사 실패 시 롤백 및 캐시된 토큰 폐기를 다룹니다. 별도의 HTTP 회귀 테스트에서는 viewer가 트레이스를 읽을 수는 있지만 스팬(span)이나 배치(batch)를 수집(ingest)할 수는 없으며, 거부된 호출이 컬렉터에 도달하지 않음을 검증합니다. 브라우저 테스트는 대기 중인 권한, 새로 고침 실패, 계정 변경 및 viewer 격리를 다룹니다. 터미널별 소유권과 제한 사항은 [SSH 작업 공간](./terminal.md)을 참조하십시오.

## 자동화 및 향후 에이전트 {#automation-and-future-agents}

Xec 파이프라인 메서드는 정의 및 실행 이력 조회를 포함하여 모두 `admin` 권한이 필요합니다. 실행 시에는 사용자 세션을 다시 검증하며, 영속적인 감사 의도(durable audit intent) 기록과 검토된 정의 리비전이 필요합니다. operator의 애플리케이션 수명 주기 권한에는 임의의 셸 실행 권한이 포함되지 않습니다. 자세한 내용은 [Xec 자동화](./automation.md)를 참조하십시오.

릴리스 빌드에도 동일한 경계가 적용됩니다. operator는 선언된 설정을 사용해 등록된 프로젝트 코드를 빌드할 수 있습니다. 명시적인 SDK 소스 지정이나 비어 있지 않은 환경 변수 재정의(override)는 둘 다 도구가 실행하는 코드를 변경할 수 있으므로, 실행 전에 재검증된 관리자와 영속적인 감사 의도 기록이 필요합니다. 감사 레코드에는 환경 변수의 값이 아니라 이름만 포함되며, 감사 기록 도중 권한이 폐기되면 빌드가 시작되지 않습니다.

로컬 MCP 서버는 데몬 소유자의 관리용 Unix 소켓을 사용합니다. 에이전트 클라이언트에서 도구를 선택하더라도 그 기저 권한이 축소되지는 않으며, 이는 위임된 신원(delegated identity)이 아닙니다. 임베디드 에이전트에는 브로커, 격리된 워커 및 동일한 접근 계층에서 평가되는 리소스 범위 권한 부여가 필요하며, [에이전트 설계](./agents.md)에서 해당 경계와 인수 테스트를 설명합니다. 이 위임 경로는 아직 활성화되어 있지 않습니다.
