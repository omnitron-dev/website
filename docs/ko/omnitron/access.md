---
id: "ko/omnitron/access"
slug: "/ko/docs/omnitron/access"
title: "Console 액세스"
description: "Console과 CLI가 공유하는 사용자 역할, 유효 RPC 권한, 계정 관리 및 세션 폐기 정책입니다."
locale: "ko"
canonicalId: "omnitron/access"
canonicalSha256: "16b40722e8bba52c"
---

# Console 액세스 {#console-access}

**Access** 페이지(`/access`)에는 현재 계정의 권한이 표시됩니다. 관리자는 계정을 생성하고, 역할을 변경하며, 세션을 폐기할 수 있습니다. `omnitron access` 명령도 동일한 `OmnitronAccess` 서비스를 호출합니다. 이 서비스는 PostgreSQL 및 감사 서비스(audit service)와 함께 마스터(master)에서 실행됩니다.

## 인터페이스 전반에 걸친 단일 정책 {#one-policy-across-interfaces}

데몬은 Titan의 `@Public({ auth: … })` 메타데이터와 함께 메서드를 게시합니다. `OmnitronAccess.describe()`는 실제로 Netron에 등록된 서비스에서 해당 메타데이터를 읽어 Titan의 액세스 검증기(access validator) 및 권한 부여 관리자(authorization manager)로 평가합니다. 브라우저는 `service.method` 기능 카탈로그를 전달받으며, 별도의 역할-작업 매트릭스를 중복 유지하지 않습니다.

| 역할 | 사용 목적 | 예시 |
| --- | --- | --- |
| `viewer` | 인프라 관찰 | 상태, 로그, 메트릭, 헬스 및 배포 이력 |
| `operator` | 애플리케이션 운영 | `viewer`의 읽기 권한에 더해 수명 주기, 배포 및 허용된 노드 작업 |
| `admin` | 컨트롤 플레인 관리 | `operator` 작업에 더해 계정, 구성, 시크릿, SSH 터미널 및 임의 코드 자동화 |

트레이스 읽기(`getTrace`, `queryTraces`, `getServiceMap`)는 `viewer`에게 허용됩니다.
트레이스 수집(`ingestSpan`, `ingestBatch`)은 모니터링 데이터를 기록하므로
`operator` 또는 `admin` 권한이 필요하며, `viewer` 액세스에는 텔레메트리 전송 권한이 포함되지 않습니다.
이러한 RPC 메서드는 머신 ID(machine identity)에 대한 액세스를 암묵적으로 부여하지 않습니다.

위는 `@omnitron-dev/access/roles`를 통해 정의된 기존 데몬 역할입니다. 정확한 권한 부여는 이 요약이 아니라 각 RPC 메서드에서 결정됩니다. `service_role`은 별도의 머신 ID이며 사용자 계정에 할당할 수 없습니다.

Prism의 경량 엔트리포인트인 `@omnitron-dev/prism/auth`는 인증 폼이나 레이아웃을 가져오지 않고도 가드(guard)를 제공합니다. Console은 이 카탈로그를 사용하여 내비게이션, 페이지 진입, 변경(mutation) 컨트롤 및 대화 상자를 제어합니다. 페이지가 표시되어 있는 동안 카탈로그는 15초마다 새로고침되며, 새로고침에 실패하면 검증이 성공할 때까지 유효 권한이 초기화됩니다. 역할 변경은 이 새로고침 주기와 무관하게 서버에서 즉시 적용됩니다.

카탈로그 권한은 메서드 수준의 규칙을 설명합니다. 호출 시에는 리소스 소유권, 활성 세션 및 기타 검사도 여전히 적용됩니다. 호출 인수가 필요한 동적 정책은 **Conditional**로 표시되며, UI는 이를 추측하여 미리 허용하지 않습니다. 숨겨진 컨트롤이 서버 권한 부여를 대체하는 일은 결코 없습니다.

## 계정 관리 {#manage-accounts}

**Access → Console accounts**에서 작업에 적합한 최소 권한 역할을 지정하여 명명된 계정을 생성합니다. 생성 시 기본 역할은 viewer입니다. 사용자 이름은 영문자 또는 숫자로 시작해야 하며, 1~128자의 영문자, 숫자 및 `. _ @ + -`를 허용합니다. 초기 비밀번호와 이후 비밀번호 변경에는 동일한 검증 규칙이 적용됩니다: 최소 15자의 유니코드 문자와 최대 256바이트(UTF-8 기준) 이하여야 합니다. 시크릿 정보는 계정 목록이나 감사 세부 정보에 절대 포함되지 않습니다.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

터미널에서 `--password-stdin` 옵션은 입력 내용이 보이지 않는 프롬프트를 엽니다. 파이프 입력은 EOF까지 읽습니다. 셸 인수나 저장소에 커밋되는 스크립트에 비밀번호를 넣지 마세요. 브라우저에서 계정을 생성하려면 HTTPS가 필요하며, 로컬 개발을 위한 루프백(loopback) 환경만 예외로 허용됩니다.

계정 목록에는 최대 100개의 항목과 연속 커서(continuation cursor)가 포함됩니다. 다음 페이지를 조회하려면 `omnitron access users --after <id>`를 사용하세요. 전역 `--json` 옵션이 지원됩니다.

### 동시 로그인 {#concurrent-sign-ins}

동일한 계정에 대한 비밀번호 검증 실패 횟수는 여러 요청이 동시에 도착하더라도 PostgreSQL에 누적됩니다. 한 번 잠금(lockout) 상태가 되면 계정은 기록된 만료 기한까지 새로운 로그인을 거부합니다. 로그인에 성공하면 현재 비밀번호 레코드, 잠금 상태 및 역할을 다시 확인한 다음 단일 트랜잭션 내에서 세션을 생성하고 실패 카운터를 초기화합니다. 데이터베이스 오류가 발생하면 두 쓰기 작업이 모두 롤백됩니다. Console 요청이 HTTP 또는 WebSocket을 통해 서비스에 도달할 때도 동일한 정책이 적용됩니다.

## 역할 변경 및 세션 폐기 {#change-roles-and-revoke-sessions}

먼저 현재 역할을 확인한 다음, 이를 예상 이전 값(expected previous value)으로 제출합니다:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

역할 변경은 PostgreSQL에서 직렬화되며 트랜잭션 내부에서 수행 주체(actor)를 다시 검증합니다. 예상 역할 값이 최신이 아닌 경우 다른 관리자의 변경 사항을 덮어쓰는 대신 실패합니다. 마지막 남은 관리자는 강등할 수 없습니다. 사용자(인간) 관리자는 자신의 역할을 직접 변경할 수 없으므로 다른 관리자를 통해 변경해야 합니다. 소유자 전용 로컬 CLI는 OS 인가를 거친 복구 경로를 그대로 유지합니다.

역할을 변경하면 동일한 트랜잭션 내에서 해당 계정의 세션을 삭제하고 `account.role.change` 이벤트를 기록합니다. 계정을 생성하면 `account.create`가 기록되고, 명시적으로 세션을 폐기하면 `account.sessions.revoke`가 기록됩니다. 감사(audit) 로그 삽입에 실패하면 트랜잭션이 롤백됩니다. 해당 이벤트는 **Audit** 메뉴에서 확인하거나 `omnitron audit --resource account` 명령으로 조회할 수 있습니다.

감사 추적(audit trail)은 사용자 또는 로컬 CLI 호출자(`user`), 컨트롤 플레인 피어(`service`), 그리고 자율 데몬 작업(`system`)을 구분합니다. 서비스는 인증된 주체 ID(subject ID)를 유지하지만, ID를 갖는다고 해서 사용자 계정으로 취급되지는 않습니다. Console과 CLI는 해당 ID 옆에 서비스 종류를 함께 표시합니다. 기존 감사 레코드 행은 원래의 증적을 유지하며 소급하여 레이블이 변경되지 않습니다.

커밋 후 데몬은 캐시된 토큰을 무효화하고 이미 인가된 지속 연결 피어(persistent peer)에서 권한을 제거합니다. 폐기 이후에는 이미 진행 중이던 검증 요청이 캐시된 권한을 복원할 수 없습니다. SSH는 모든 작업 시점과 2초 주기의 수명 주기 검사(lifecycle sweep) 중에 활성 세션을 확인합니다. 해당 계정은 새로운 역할을 부여받기 위해 다시 로그인해야 합니다.

인증된 모든 HTTP, WebSocket 및 TCP 호출 역시 인가된 ID를 검사합니다. 사용자 JWT에는 활성 마스터 세션(`sid`)이 필요하며, 세션 없이 서명된 역할만으로는 충분하지 않습니다. 역할이 변경되면 메서드 게이트를 통과한 후 기존 피어의 권한을 바꾸는 대신 해당 피어를 거부합니다. 소켓 연결이 유지되고 있더라도 만료된 JWT는 반드시 갱신해야 합니다. 세션 저장소 장애 시에는 잘못된 폐기 응답이 아니라 `503 SESSION_STORE_UNAVAILABLE`을 반환합니다.

이벤트 구독은 각 이벤트를 전달하기 전에 권한을 다시 확인합니다. 각 피어는 진행 중인 전송 1개, 최대 256개의 대기 이벤트 및 최대 1 MiB의 대기 페이로드를 가질 수 있으며, 개별 이벤트 크기는 256 KiB로 제한됩니다. 권한 부여 실패, 전송 타임아웃 또는 오버플로가 발생하면 스트림이 닫히고 Console은 폴링(polling)을 재개합니다. 이는 재생 가능한 이벤트 저널이 아니라 실시간 알림 스트림이므로, 다시 연결하면 권위 있는 최신 상태가 새로고침됩니다.

세션 폐기는 세션을 종료할 뿐 계정을 비활성화하거나 비밀번호를 변경하지는 않습니다. 계정 소유자는 다시 로그인할 수 있습니다. 비밀번호를 변경하면 호출자 본인의 세션은 유지되고 나머지 세션은 모두 폐기됩니다. 로그아웃 또한 해당 세션에 대해 캐시된 권한을 무효화합니다.

## 범위 및 확장 지점 {#scope-and-extension-points}

Console 역할은 인프라 관리를 관장합니다. 애플리케이션 사용자, 조직 멤버십 및 테넌트별 정책은 애플리케이션의 액세스 계층에 속합니다. 자세한 내용은 [인증 및 권한 부여](../auth/index.md)를 참조하세요. Console에서 프로젝트를 선택하는 것은 작업 공간을 필터링할 뿐이며 테넌트 보안 경계가 **아닙니다**.

이번 릴리스에서는 세 가지 고정된 데몬 역할을 관리합니다. 사용자 정의 역할 편집, 프로젝트별 권한 부여, 초대, 계정 정지, SSO, 일반 Console 사용자 로그인 패스키(passkey) 또는 MFA 등록 기능은 포함되지 않습니다(설치 소유자 복구는 `/auth/owner-recovery/enroll` 경로 아래의 별도 위임 패스키 등록 절차를 사용하며, 자세한 내용은 [설치 소유자 복구](./auth-rbac.md#installation-owner-recovery)를 참조하세요). 데이터베이스의 2차 인증(second-factor) 필드만으로는 이러한 흐름이 활성화되지 않습니다. Console에 관련 컨트롤을 노출하기 전에 공유 액세스 정책과 서버 권한 부여를 통해 해당 기능을 먼저 추가해야 합니다.

## 활성화 {#activation}

마스터 백엔드와 Console은 하나의 릴리스로 함께 업데이트하세요. 제공되는 프론트엔드를 전환하기 전에, 재시작된 마스터를 대상으로 `omnitron access show`를 실행하여 확인하세요. `OmnitronAccess`가 없는 이전 버전의 데몬은 권한 카탈로그를 제공할 수 없으며, 이 경우 새 UI는 권한을 임의로 생성하는 대신 액세스를 거부합니다. 실행 중인 프론트엔드를 교체하지 않고 검증 자산을 스테이징하는 방법은 [Console 빌드 워크플로](./console.md#production-build)를 참조하세요.

## 구현 및 검증 {#implementation-and-validation}

구현 코드는 `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` 및 `webapp/src/auth/access.tsx`에 있습니다. 새로운 공개 메서드는 카탈로그에 자동으로 표시되며, 새로운 UI 작업은 타입이 지정된 해당 RPC 권한을 사용해야 합니다.

통합 테스트는 실제 PostgreSQL 트랜잭션과 HTTP 권한 부여를 검증하며, 여기에는 역할 경계, 오래된(stale) 수정 요청, 마지막 관리자 보호, 감사 실패 시 롤백 및 캐시된 토큰 폐기가 포함됩니다. 별도의 HTTP 회귀 테스트는 viewer가 트레이스를 읽을 수는 있지만 스팬(span)이나 배치를 수집(ingest)할 수는 없으며, 거부된 호출이 수집기(collector)에 절대 도달하지 않음을 검증합니다. 브라우저 테스트는 대기 중인 권한 부여, 새로고침 실패, 계정 변경 및 viewer 격리를 다룹니다. 터미널별 소유권 및 제한 사항은 [SSH 작업 공간](./terminal.md)을 참조하세요.

## 자동화 및 향후 에이전트 {#automation-and-future-agents}

Xec 파이프라인 메서드는 정의(definition) 및 실행 이력 읽기를 포함하여 `admin` 권한이 필요합니다. 실행 시에는 사용자 세션을 다시 검증하며, 지속성 있는(durable) 감사 인텐트(audit intent)와 검토된 정의 리비전(revision)이 필요합니다. operator의 애플리케이션 수명 주기 권한은 임의의 셸 실행 권한을 부여하지 않습니다. 자세한 내용은 [Xec 자동화](./automation.md)를 참조하세요.

릴리스 빌드에도 동일한 경계가 적용됩니다. operator는 선언된 설정을 사용하여 등록된 프로젝트 코드를 빌드합니다. 명시적인 SDK 소스 지정이나 비어 있지 않은 환경 변수 재정의(override)는 실행 전에 재검증된 관리자와 지속성 있는 감사 인텐트를 필요로 합니다. 이 두 가지 모두 어떤 코드 도구가 실행되는지를 변경할 수 있기 때문입니다. 감사 레코드에는 환경 변수의 값이 아니라 이름만 포함되며, 감사 기록 도중 권한이 폐기되면 빌드가 시작되지 않습니다.

로컬 MCP 서버는 데몬 소유자의 관리자용 Unix 소켓을 사용합니다. 에이전트 클라이언트에서 도구를 선택한다고 해서 이 기반 권한이 축소되지는 않으며, 이는 위임된 ID가 아닙니다. 임베디드 에이전트에는 브로커, 격리된 워커, 그리고 이 동일한 액세스 계층에서 평가되는 리소스 범위 권한 부여가 필요합니다. 이러한 경계와 인수 테스트에 대해서는 [에이전트 설계](./agents.md)에서 설명하며, 해당 위임 경로는 아직 활성화되어 있지 않습니다.
