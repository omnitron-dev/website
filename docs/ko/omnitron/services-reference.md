---
sidebar_position: 6
id: "ko/omnitron/services-reference"
slug: "/ko/docs/omnitron/services-reference"
title: "서비스 레퍼런스"
description: "데몬이 노출하는 모든 RPC 서비스 — 이름, 메서드, 역할."
locale: "ko"
canonicalId: "omnitron/services-reference"
canonicalSha256: "6779cee7f73337f9"
---

# 서비스 레퍼런스 {#services-reference}

아래의 [인덱싱된 소스](../reference/api-index.mdx)에서 서비스 ID와 공개 메서드 수를 확인하세요. 역할, 전송 제한 및 활성화된 모듈에 따라 클라이언트가 호출할 수 있는 항목이 결정됩니다. 로컬 관리자와 등록된 피어는 플로우 전송을 검토할 때 서로 다른 서비스를 사용합니다. [데몬 인증](./daemon.md#auth-flow)

웹사이트 저장소 루트에서 샘플 경로를 별도로 확보한 Omni 소스 체크아웃 경로로 바꾸어 이 페이지를 다시 확인하세요:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

이 검사는 데몬과 가져온 Titan 헬스 서비스에서 각 서비스 클래스와 해당 클래스 자체의 `@Public` 메서드를 읽은 다음 테이블과 비교합니다.
[소스 체크아웃 안내](../community/contributing.md#work-on-the-documentation)를 참조하세요.

## 빠른 인덱스 {#quick-index}

| 파일 | 서비스 ID (Netron) | 메서드 수 | 역할 게이트 (일반적) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 컨트롤 플레인 읽기(상태); 로컬 Unix 관리자(컨트롤 주소 및 Console 게시) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer(유효 권한) + admin(계정) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 활성 사용자 세션 / 신뢰할 수 있는 로컬 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer(읽기 + 본인 읽음 확인) + operator(변경) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 혼합(5개 allowAnonymous; 2개 인증 필요) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer(읽기) + admin(변경) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer(이력) + operator(배포/롤백) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer(구독, 구독 취소, 통계) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewer 읽기 및 operator 인벤토리 변경 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator는 그래프를 미리 보고 룸 제안을 제출합니다. admin은 활성화, 전달 및 읽음 확인을 관리합니다. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | admin이 준비, 초대, 철회, 전달 및 수신 컨트롤러의 확인(receipt) 검증을 수행합니다. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 피어 프로브 및 확인(receipt)을 위한 등록된 서비스 ID 및 전송 승인. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewer 인벤토리, operator 컨테이너 제어, 제한된 호스트 및 게이트웨이 작업 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 로그 조회 및 통계는 viewer, `readLocalLaunchLogs`는 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewer 인벤토리, operator 번들 작업, admin 복구, 훈련 및 시스템 전환 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 각 작업은 등록된 ID, 서명 또는 의식별 증명을 확인합니다. [소유자 복구](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 활성 사용자 세션 / 신뢰할 수 있는 로컬 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | viewer 읽기 및 검토, operator 시작/중지, admin은 등록, 로컬 게이트웨이 리로드, 검토된 추가적 PostgreSQL 마이그레이션 및 머신 자격 증명 수신자 프로토콜 관리 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer 인벤토리, operator 테스트 미리보기, 로그, 빌드 및 증명(attestation), admin 정리 및 재정의 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 프라이빗 로컬 Unix 소켓을 통한 인스턴스 관리자. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator 룸 작업, 턴 범위 도구 및 로컬에 연결된 어댑터. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 컨트롤 플레인 읽기, 제한된 복구 및 머신 전용 훈련 작업 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer(읽기); operator/admin(수집) |

클러스터 참여는 컨트롤러, 워커 및 독립형 데몬에서 노출됩니다:

| 파일 | 서비스 ID (Netron) | 메서드 수 | 역할 게이트 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 인증된 읽기 및 관리자 step-down |

여기에 코어 슈퍼바이저가 포함됩니다:

| 파일 | 서비스 ID | 메서드 수 | 역할 게이트 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 혼합 — [데몬](./daemon.md#rpc-surface--omnitrondaemon-service) 참조 |

데몬은 역할로 보호되는 메트릭 파사드를 노출하며 Titan 헬스 서비스를 가져옵니다:

| 파일 | 서비스 ID | 메서드 수 | 역할 게이트 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/컨트롤 플레인 읽기(`getStorageStatus` 포함); operator/컨트롤 플레인 `flush`; admin `cleanup` 및 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 공개 `live` 및 `ready`, 5개의 상세 메서드는 컨트롤 플레인 읽기 접근 권한 필요 |

`OmnitronMetrics`는 모든 메서드에 인증이 필요합니다. 특정 데몬이 인증되지 않은 연결에 어떤 진단 메서드를 노출하는지 확인하려면 `omnitron doctor`를 사용하세요. 관찰된 노출은 `auth.anonymous-surface`로 보고됩니다.

## 명명 규칙 {#naming-convention}

대부분의 서비스 ID는 버전 접미사 없이 `Omnitron<Subsystem>` PascalCase 형태를 사용합니다. `Health@1.0.0`은 예외이며, 이름이 변경되지 않을 예정입니다. 이 ID는 해당 모듈을 가져오는 모든 애플리케이션을 위해 `@omnitron-dev/titan-health`가 선언하는 Netron 자체의 버전 지정 형식이므로, omnitron이 변경할 수 있는 대상이 아닙니다. 접미사를 포함하여 조회하세요.

## `availableServices` 목록의 내용 {#what-availableservices-lists}

`query_interface`가 실패하면 데몬은 자신이 보유한 ID들을 로그에 기록합니다.
해당 목록은 이 페이지의 **상위 집합(superset)**입니다. 관리되는 애플리케이션은
자체 서비스를 동일한 Netron 레지스트리에 등록합니다. 애플리케이션은 데몬의
자체 서비스와 함께 `TransformWorker`를 등록할 수 있습니다.
해당 목록에 이름이 있다고 해서 데몬 서비스라는 증거는 아니며,
이 페이지에 없다고 해서 누락되었다는 증거도 아닙니다.

Netron의 표준 인터페이스 메커니즘을 통해 서비스를 조회합니다:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI와 웹 앱도 내부적으로 정확히 이 방식을 사용합니다. 타입이 지정된 클라이언트
인터페이스는 `@omnitron-dev/omnitron/dto/services` 하위 경로에서
게시됩니다(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`). 다른 서비스들은
`queryInterface(serviceId)`를 통해 비타입(untyped) 방식으로 조회할 수 있습니다.

## 서비스별 요약 {#per-service-summary}

각 하위 섹션에는 직접 호출할 수 있는 메서드가 나열되어 있습니다. 전체 매개변수와
반환 타입은 `src/services/<name>.rpc-service.ts` 및 해당 파일이 가져오는
`src/shared/dto/` 타입을 참조하세요.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

운영자가 정의한 임계값(메트릭이 값을 초과하거나, 앱이 N회 크래시하는 등)에 대한 알림 규칙과 전달을 담당합니다.

| 메서드 | 효과 |
| ------ | ------ |
| `getRules()` | 모든 알림 규칙 |
| `createRule(...)` | 새 규칙 정의 |
| `updateRule({id, expectedRevision?, ...})` | 규칙 패치(선택적 `expectedRevision`으로 동시 편집 방지) |
| `deleteRule({id, expectedRevision?})` | 규칙 제거(선택적 `expectedRevision`을 포함한 `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | 발생한 알림 이벤트 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 확인됨(acknowledged)으로 표시 |
| `getActiveAlerts({limit?, inboxFor?})` | 현재 발생 중이며 미해결된 알림(사용자별 읽음 상태를 투영하려면 `inboxFor` 전달) |
| `markNotificationsRead({inboxFor, ids})` | 사용자별 알림 받은편지함 읽음 확인 영구 저장(`viewer`+) |
| `getSummary()` | 집계 수(열림 / 확인됨 / 해결됨) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

사용자 인증, 세션 관리, JWT 발급을 담당합니다.

| 메서드 | 효과 |
| ------ | ------ |
| `signIn(credentials)` | 세션 시작; JWT + 세션 ID 반환 |
| `validateToken({token})` | JWT 검증; 클레임 반환 |
| `validateSession({sessionId})` | 세션 ID 검증 |
| `refreshSession({sessionId})` | 세션 만료 시간 갱신 |
| `signOut({sessionId})` | 세션 종료 |
| `getActiveSessions()` | 호출자 본인의 활성 세션 목록 조회 |
| `changePassword({oldPassword, newPassword})` | 셀프 서비스 비밀번호 변경 |

`signIn`, `validateToken`, `validateSession`, `refreshSession` 및
`signOut`은 모두 `allowAnonymous`입니다(세션 ID / 토큰이 자격 증명 역할을 합니다).
`getActiveSessions`와 `changePassword`는 `@Public({ auth: true })`입니다.
즉, 인증된 모든 호출자가 자신의 ID에 대해 수행하는 작업입니다(관리자 전용 게이트가 아님).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

데이터베이스 백업, 복원, 스케줄링을 담당합니다.

| 메서드 | 효과 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 단일 데이터베이스의 일회성 백업 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 단일 스택의 `storage-objects`(명시적 버킷) 또는 `tor-keys` 캡처 |
| `createAllBackups(...)` | 등록된 모든 데이터베이스 백업 |
| `createFullBackup(...)` | 데이터베이스 외 상태를 포함한 전체 백업 |
| `listBackups({database?})` | 사용 가능한 백업 목록 조회 |
| `restoreBackup({backupId, operationId?})` | 백업에서 복원 |
| `deleteBackup({backupId})` | 백업 파일 삭제 |
| `setSchedule({database, cron})` | 반복 백업 구성 |
| `getSchedule({database})` | 현재 스케줄 조회 |
| `listSchedules()` | 구성된 모든 스케줄 |
| `getBackupStatus()` | 유효 데이터베이스 전송 예산, 스케줄 결과, 다음 실행 및 스택 범위 |
| `removeSchedule({database})` | 스케줄 삭제 |
| `listOperations()` | 검토된 알 수 없는(unknown) 백업을 포함한 대기 중인 백업 및 복원 확인(receipt) 목록 |
| `getOperation({id})` | 보존된 작업 확인(receipt) 조회, 없으면 `null` 반환 |
| `cancelOperation({id, revision})` | 검토된 정확한 작업 리비전의 취소 요청 |
| `reconcileOperation({id, revision})` | 백엔드 소유권이 손실된 후 보존된 실행 증거 검사; 효과를 절대 재실행하지 않음 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 알 수 없는(unknown) 결과와 복원 제한을 유지하면서 새 백업을 허용하기로 한 관리자의 결정 기록; 0.4.13부터 사용 가능 |

`omnitron backup` 명령으로 구동됩니다. 읽기(`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`)는
`viewer` 권한을 요구하며, 모든 변경 작업은 `admin` 권한이 필요합니다.

작업 ID는 하나의 시도를 식별하므로, 이를 재사용해도 백업이나 복원이 다시 실행되지
않습니다. 취소 또는 조정(reconciliation) 전에 최신 확인(receipt)을 먼저 읽으세요.
리비전이 변경된 경우 요청이 거부됩니다. 취소는 완료가 확인되지 않은 상태에서
`cancelling` 또는 `unknown`을 반환할 수 있으며, 복원에 의해 이미 적용된
데이터베이스 쓰기를 되돌리지 않습니다. 조정은 기록된 실행 리소스를 관찰할 뿐이며,
프로세스가 누락되었다고 해서 성공을 추론하거나 확인되지 않은 작업을 재실행할 수 없습니다.
관리자 검토는 인증된 행위자와 정확한 리비전을 기록할 뿐, 아카이브를 인증하거나
실행기를 중지하지는 않습니다. 온라인/오프라인 승인 및 호환 런타임 요구 사항은
[알 수 없는 백업 검토](./cli.md#backup-unknown-review)를 참조하세요.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

레거시 앱별 작업 기록에 대한 호환성 접근을 제공합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 거부됩니다. 릴리스/스택 배포 워크플로를 사용하세요 |
| `rollback({app, deployedBy?})` | 변경 전에 거부됩니다. 스택 워크플로를 통해 이전 릴리스를 선택하세요 |
| `getHistory({app?, limit?})` | 보존된 레거시 작업 기록을 반환합니다. 레이블은 아티팩트 증적이 아닙니다 |
| `listDeployableApps()` | 빈 목록을 반환합니다. 설치된 앱별 아티팩트 실행기가 없습니다 |

과거 전략 레이블은 구현된 롤아웃의 증적이 아니라 기록된 요청으로 보존됩니다.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker 및 SSH 전반에서 Omnitron이 관리하는 대상을 탐색합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `discoverContainers()` | 로컬 Docker를 스캔합니다 |
| `discoverNodes({hosts})` | 지정된 호스트를 SSH로 스캔합니다 |
| `scanAll()` | 통합 스캔을 수행합니다 |

`omnitron discover`에서 사용합니다.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 기반의 프로세스 간 이벤트 버스입니다. 웹 앱은 실시간 UI 업데이트를 위해 여기를 구독합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `subscribe({channels, ...})` | 구독자를 등록하고 `subscriberId`를 반환합니다 |
| `unsubscribe()` | 호출한 연결이 소유한 구독을 해제합니다 |
| `getStats()` | 구독자 수를 반환합니다 |

세 메서드 모두 viewer 권한을 허용합니다. 이벤트 발행은 데몬 내부에서 이루어집니다.

타입이 지정된 채널 상수와 이벤트 페이로드는 `@omnitron-dev/omnitron/dto/events`에서 내보냅니다(`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` 포함 — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, 그리고 `DaemonEvent<T>` 및 `EventChannel` 타입):

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

노드 간 플릿 작업(노드 등록, 드레인, 역할 설정)을 수행합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `listNodes()` | 등록된 모든 노드를 조회합니다 |
| `getNode({nodeId})` | 단일 노드를 점검합니다 |
| `getSummary()` | 전체 상태 및 개수를 집계합니다 |
| `registerNode(registration)` | 플릿에 노드를 추가합니다 |
| `removeNode({nodeId})` | 노드를 제거합니다 |
| `setRole({nodeId, role})` | 노드를 승격하거나 강등합니다 |
| `drainNode({nodeId})` | 노드에서 워크로드를 드레인합니다 |

읽기 메서드(`listNodes`, `getNode`, `getSummary`)는 `viewer` 권한을, 변경 메서드(`registerNode`, `removeNode`, `setRole`, `drainNode`)는 `operator` 권한을 요구합니다. 스케줄러는 자체 등록 정보에 대해 로컬 활성(liveness) 상태를 기록합니다.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

능동적 상태 프로브로, 요청 시 HTTP / TCP / DB 검사를 실행합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `checkApp({appName, port?})` | 단일 앱을 프로브합니다 |
| `checkApps()` | 모든 앱을 프로브합니다 |
| `checkInfrastructure()` | Postgres / Redis 등을 프로브합니다 |
| `checkAll()` | 전체 플랫폼 상태 보고서를 생성합니다 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

프로비저닝된 인프라 인벤토리, 컨테이너 제어 및 호스트 소유 인그레스를 관리합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `getState()` | 전체 인프라 상태(컨테이너, 환경 변수, 네트워크)를 조회합니다 |
| `listContainers()` | 관리되는 모든 컨테이너를 나열합니다 |
| `getConnectionInfo({service})` | 논리 서비스에 대해 확인된 호스트 / 포트 / 자격 증명을 조회합니다 |
| `getContainerLogs({container, tail?})` | 단일 컨테이너의 최근 로그를 조회합니다 |
| `startContainer({container, expectedContainerId?})` | 관리되는 컨테이너를 시작합니다(`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | 관리되는 컨테이너를 중지합니다(`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | 관리되는 컨테이너를 제거합니다(`ManagedContainerTarget`) |
| `reviewStack` | 기존 스택 인프라를 조정하지 않고 보존 여부를 점검합니다 |
| `provisionStack` / `inspectHostServices` | 실행 호스트에서 인프라를 조정하거나 점검합니다 |
| `observeHostStartup` | 명령줄, 로그 또는 자격 증명을 읽지 않고 선택한 호스트 유닛을 폴링합니다 |
| `selectGatewayModule` | 수신자 중지 상태에서 보존된 게이트웨이의 검토된 Lua 모듈을 검증하고 선택합니다 |
| `configureHostIngress` / `getHostIngress` | 인그레스 소유권을 구성하거나 구성/관측된 상태를 읽습니다 |
| `checkHostIngress` / `validateHostIngress` | 제안된 변경 사항을 점검하고 게시 입력을 검증합니다 |
| `applyHostIngress` / `removeHostIngress` | 세대(generation) 검사를 거쳐 소유자의 인그레스를 게시하거나 제거합니다 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 예상 세대를 사용하여 소유자를 복원하거나 인수를 롤백합니다 |
| `recoverHostIngress` | 중단된 인그레스 게시를 복구합니다 |

viewer는 인벤토리와 로그를 읽을 수 있습니다. 컨테이너 시작, 중지 및 제거에는 operator 또는 administrator 권한이 필요합니다. 연결 세부 정보, 프로비저닝, 호스트 점검 및 게이트웨이 선택은 operator, administrator 및 인증된 머신에 허용됩니다. 인그레스 구성, 인수 롤백 및 복구에는 `admin` 또는 `service_role`이 필요합니다. 서비스 자격 증명은 해당 자격을 허용하는 메서드만 부여합니다.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 통합 기능입니다.

| 메서드 | 동작 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 파드 목록을 조회합니다 |
| `getPod({name, namespace?})` | 단일 파드를 조회합니다 |
| `deletePod({name, namespace?})` | 파드를 삭제합니다 |
| `getPodLogs({name, namespace?, tail?})` | 파드 최근 로그를 조회합니다 |
| `listDeployments({namespace?})` | 디플로이먼트 목록을 조회합니다 |
| `scaleDeployment({name, replicas, namespace?})` | 레플리카 수를 조정합니다 |
| `restartDeployment({name, namespace?})` | 롤링 재시작을 수행합니다 |
| `listServices({namespace?})` | 서비스 목록을 조회합니다 |
| `execInPod({pod, command, namespace?})` | 파드 내에서 명령을 실행합니다 |

`omnitron k8s ...`에 의해 구동됩니다. 모든 메서드에는 `admin` 권한이 필요합니다.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

로그 쿼리 및 스트리밍을 제공합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 로그를 필터링합니다 |
| `getLogStats()` | 앱별 로그 크기 및 로테이션 통계를 조회합니다 |
| `getIngestionStats()` | 수집/삭제된 총량 및 버퍼 깊이를 조회합니다 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 최근 `tail`개 항목을 오래된 순으로 반환합니다(기본값 100) |
| `readLocalLaunchLogs({app, ...})` | 로컬 stdout/stderr 실행 파일을 읽습니다(`service_role`) |

`omnitron logs`는 `queryLogs` 또는 `streamLogs`를 호출합니다. 전체 텍스트 필터는 `grep`이 아니라 `search`이며, `streamLogs`는 구독을 계속 열어 두는 방식이 아니라 현재 시점까지로 끝나는 한 페이지를 반환하는 폴링 방식임에 유의하세요.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

등록된 머신을 확인하거나 상태 기록을 점검하고 소프트웨어를 관리하려면 `OmnitronNodes`를 사용하세요. 작업 순서는 [Linux 배포 및 복구](./cluster.md#linux-system-delivery)를 참조하세요.

| 메서드 범주 | 메서드 |
| --------------- | ------- |
| 인벤토리 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 검사 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 기록 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 기타 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 원격 데몬 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 메시 및 텔레메트리 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 과거 기록 복구(admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 번들 작업 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [알림 전달 훈련](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 수동 스테이지 복구 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 시스템 전달 및 활성화 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| 업그레이드 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 관리형 백엔드 롤아웃 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

웹 앱이 녹색/노란색/빨간색 가용성 막대를 그리는 데 사용하는 가동 시간 막대(uptime-bar) 메커니즘을 포함합니다.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI 및 로컬 MCP가 공유하는 Xec 및 셸 자동화 서비스입니다. Omnitron 0.4.13부터 `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` 및 호출자가 생성하는 안정적인 실행 ID는 하나의 내구성 있는 실행 계약을 공유합니다. 모든 메서드에는 `admin` 권한이 필요하며, 사용자 세션은 서비스 경계에서 재검증됩니다. 변경 작업은 효력을 발휘하기 전에 감사 의도(audit intent)를 기록해야 합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `createPipeline(definition)` | 파이프라인을 정의합니다 |
| `updatePipeline({id, definition, expectedRevision})` | ID와 실행 기록을 유지하면서 검토된 정의를 조건부로 교체합니다 |
| `getPipeline({id})` | 단일 파이프라인, 리비전 및 조건부 업데이트 가능 여부를 조회합니다 |
| `listPipelines()` | 등록된 모든 정의를 나열합니다 |
| `listWorkspace({project, stack?, limit?})` | 선택한 워크스페이스의 정의 및 과거 실행 요약을 반환합니다. 정의는 현재 대상을 사용하고 실행은 승인 시점에 기록된 대상을 사용합니다. |
| `deletePipeline({id})` | 파이프라인을 삭제합니다 |
| `prepareRun({runId, id, expectedRevision, params?})` | 실행하지 않고 안정적인 요청을 영속화합니다 |
| `startRun({runId, expectedDigest, params?})` | 검토된 요청을 한 번 클레임하거나 기존 영수증을 복구합니다 |
| `resumeRun({runId, expectedDigest, params?})` | 완료된 작업은 보존하고 불확실한 효과는 차단하면서 검토된 체크포인트부터 계속 실행합니다 |
| `reconcileRun({runId})` | 디스패치 없이 원격 실행 영수증을 점검하여 대상 수렴 상태 또는 알 수 없는 결과를 보존합니다 |
| `executePipeline({runId, id, expectedRevision, params?})` | 동일한 안정적 실행 ID 계약을 통해 준비 및 시작을 수행합니다 |
| `cancelRun({runId})` | 취소를 요청하고 소유된 실행이 끝날 때까지 대기합니다 |
| `getRunStatus({runId})` | 제한된 단계별 출력 및 진단 정보를 포함한 단일 실행 상태를 조회합니다 |
| `listRuns({pipelineId?, limit?})` | 제한된 기록 요약을 조회합니다. 단계 출력과 매개변수는 제외됩니다 |
| `inspectPhysicalRestore({project, stack, ...})` | 물리적 PostgreSQL 복원 리허설과 기록된 증적을 점검합니다 |

실행 제한, 리비전 검토, 취소 및 장애 복구에 대해서는 [Xec 자동화](./automation.md)를 참조하세요. `kind: "release"` 단계는 등록된 프로젝트, 스택, 앱, 생성자 아티팩트 식별자 및 패키지 기준 컴파일된 진입점을 담은 `PipelineReleaseTarget`을 전달합니다. 검증된 상주 소유자(resident owner)가 실행 파일을 제공합니다. 시도별 `PipelineReleaseExecution` 레코드는 관측된 설치 및 소유자 증적을 저장된 정의와 분리하여 유지합니다. [고정된 릴리스 단계](./automation.md#execute-a-pinned-release)를 참조하세요. 자식 프로세스는 신뢰할 수 없는 에이전트 코드를 위한 샌드박스가 아닙니다.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })`는 관리자(`admin`) 전용으로, 제한된(bounded) 자식 프로세스에서 부트스트랩 선언을 캡처하고 마지막으로 성공한 스냅샷을 영구 저장합니다. 이 메서드는 `refreshed`와 애플리케이션별 `failures`를 반환하며, 실패 시 이전 메타데이터를 유지합니다. 뷰어(`viewer`) 권한의 `getTopology` 및 `getTopologyWorkspace`는 부트스트랩 코드를 가져오지(import) 않고도 선언 소스, 캡처 시각, 커버리지 경고를 보고합니다. [선언 커버리지](./topology.md#declaration-coverage)를 참고하세요.

`inspectInstalledArtifacts({ project, stack })`는 명시적인 뷰어(`viewer`) 작업입니다. 보관된 아카이브 해시와 바이트 수를 릴리스 카탈로그와 비교하고, 수정된 설치 엔트리 포인트와 프레임워크 빌드 메타데이터를 보고하며, 실행 영수증(launch receipt)은 절대 생성하지 않습니다. 노드 측 대응 메서드인 `OmnitronDaemon.inspectInstalledArtifacts({ names })`는 정규(canonical) 소유자 인벤토리 키를 수락하며, 사용자 읽기 권한 및 인증된 클러스터 서비스 ID를 허용합니다. 두 작업 모두 읽기 전용이고 범위가 제한되어 있으며(bounded), 상태 폴링에서는 제외됩니다. [릴리스 증적](./releases.md#understand-what-is-built-and-what-is-running)을 참고하세요.

`diagnoseStack({ project, stack })`는 뷰어(`viewer`) 작업입니다. 프로비저닝이나 애플리케이션 부트스트랩 가져오기 없이 타임스탬프가 포함된 사전 요구사항 점검, 계획된 변경 사항, 명시적인 미검증 커버리지를 반환합니다. 가져온(imported) 구성 이름은 Start와 동일한 런타임 범위로 해석되며, 보고서에는 공개 프로젝트 및 스택 이름이 유지됩니다. 동시 읽기 요청은 진행 중인 단일 점검 결과를 공유합니다. [시작 전 준비 상태](./console.md#stacks)를 참고하세요.

프로젝트 및 스택 레지스트리는 릴리스 점검, 계정 작업, 인프라 소유권, 노드별 라이프사이클 영수증을 제공합니다.

| 메서드 범주 | 메서드 |
| --------------- | ------- |
| 프로젝트 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 프로젝트 앱 및 토폴로지 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 대상 워크스페이스 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 스택 인벤토리 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 라이프사이클 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 인프라 소유권 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 호스트 구성 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 스택 계정 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 수신 측 중지 및 재개 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 수신 측 라우팅 및 핸드오프 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 배치 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 릴리스 준비 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 마이그레이션 및 복구 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 배포 | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`는 관리자(`admin`) 전용입니다. `review` 없이 호출하면 마운트된 체크아웃과 보존된 컨테이너를 기준으로 서로 다른 두 40자 Git 커밋 사이의 단일 `lua/*.lua` 변경에 대한 로컬 작업 트리 게이트웨이 리로드를 미리 봅니다(`operation: 'reload'` 또는 `'adopt'`). 반환된 64자 SHA-256 `review` 다이제스트를 전달하면 정확히 해당 전환을 적용하며, 로컬 경로·파일 내용·워커 관측치를 기록하지 않고 `project.infrastructure.reload-gateway`를 감사 로그에 남깁니다.

`reviewGatewayPreparation`과 `retryPublishedApplications`(모두 관리자 전용)는 직접 게이트웨이 업로드가 거부된 후 검토된 복구 절차를 조율합니다. `reviewGatewayPreparation`은 호스트 리스 하에서 설치된 두 애플리케이션 트리, 직접 셀렉터, 서비스 중인 세대(serving generation), 거부 증적을 검증하고 `{ gatewayReview }`를 반환합니다. 반환된 `gatewayReview`를 `retryPublishedApplications`에 전달하면 애플리케이션을 재설치하거나 셀렉터를 변경하거나 게이트웨이를 리로드하지 않고 정적(static-only) 재시도를 한 번 수행합니다.

`updateProject({ name, path })`는 프로젝트 이름, 등록 이력, 활성화된 스택 설정, 워크스페이스 네임스페이스를 유지하면서 등록된 위치만 변경합니다. 디렉터리 기본 이름(basename)은 이름 변경 요청으로 취급되지 않습니다. 프로젝트를 다른 릴리스 디렉터리로 이동하기 전에 실행 중이거나 시작 중인 스택을 중지하세요. 구성은 다음 시작 시 새 경로에서 다시 로드됩니다. 경로가 거부되면 기존 등록 정보는 변경되지 않습니다. 업데이트에는 불변(immutable) 릴리스 디렉터리를 사용하세요. 가변적인 `current` 심볼릭 링크를 사용하면 프로세스 정의와 설치된 패키지 식별자가 서로 일치하지 않을 수 있습니다.

역할 권한: 모든 읽기 작업(`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`)은 `viewer` 권한을 요구하며, `startStack`, `stopStack`, `resumeInstalledStack`은 `operator` 권한, 프로젝트 CRUD(`addProject`, `updateProject`, `removeProject`)와 스택 CRUD(`createStack`, `deleteStack`)는 `admin` 권한을 요구합니다. 대상 변경 작업(`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) 역시 `admin` 권한이 필요합니다. 이 작업들은 실행 가능한 배포 구성이 아닌 목표 의도(target intent)를 저장합니다. [워크스페이스 계약](./topology.md)을 참고하세요.

`reviewStackStop({ project, stack, keepInfrastructure? })`와 `stopStack({ project, stack, review?, keepInfrastructure? })`는 동일한 엄격한 불리언 모드를 공유합니다. 생략하거나 `false`인 경우 애플리케이션이 중지된 후 스택의 컨테이너를 제거하며, `true`인 경우 컨테이너와 소유권을 유지합니다. 문자열, 숫자, `null`은 유효하지 않습니다. 이 모드는 검토 다이제스트, 노드 계획, 서명된 클러스터 허가(permit)의 일부이므로 모드를 전환하면 기존 검토가 무효화됩니다. 확인된 유지 영수증에는 `keepInfrastructure: true`, `keptContainers`, 빈 `removedContainers` 목록이 기록됩니다. 공개 속성 `stopOperation.keepInfrastructure`는 페이지 및 백엔드 리로드 전반에 걸쳐 선택된 모드를 유지합니다. 인프라 유지는 릴리스 선택을 보존하지만 전체 중지와 마찬가지로 자동 애플리케이션 시작을 비활성화합니다. 또한 관리자 전용 실행 경로를 추가하거나 뷰어에게 변경 권한을 부여하지 않습니다.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

암호화된 시크릿 CRUD입니다.

| 메서드 | 동작 |
| ------ | ------ |
| `get({key})` | 단일 시크릿 복호화 및 조회 |
| `set({key, value})` | 암호화 및 저장 |
| `delete({key})` | 삭제 |
| `list()` | 키 목록 조회(값은 숨김) |
| `generate({key, bytes?, encoding?})` | 평문을 반환하지 않고 무작위 시크릿 생성 및 저장 |
| `copy({from, to})` | 평문을 노출하지 않고 볼트(vault) 키 간에 시크릿 복사 |

항상 `admin` 역할로 접근이 제한됩니다.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

데몬 간 상태 동기화(서비스 간 통신용으로 클러스터 모드에서 사용됨)입니다.

| 메서드 | 동작 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 대기 중인 동기화 데이터 가져오기(pull) |
| `issueAlertDrill()` | 인증된 컨트롤러를 위해 워커에 표시된 테스트 인시던트 대기열에 등록 |
| `inspectAlertDrill(ticket)` | 원본 티켓에 대한 워커 증적 조회. 두 훈련(drill) 메서드 모두 `service_role` 필요 |
| `ackDrained({ids})` | 호출자가 영구적으로 수신한 항목 확인 응답(acknowledge) |
| `getSyncStatus()` | 현재 동기화 상태 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 보관된 과거 메트릭의 제한된 페이지 읽기; `admin` 또는 서비스 ID 필요 |
| `acknowledgeReconciliation({proofs})` | 페이로드에 바인딩된 데이터베이스 증명을 기준으로 보관된 증적 정산(서비스 ID 전용) |

`drainBuffer`와 `readUnverifiedMetrics`는 관리자(`admin`)와 인증된 머신을 허용합니다. 가져온 배치를 확인 응답(`ackDrained`)하거나 과거 증적을 정산하는 작업은 `service_role`만 수행할 수 있습니다. 관리자는 컨트롤러의 `OmnitronNodes.reconcileNodeMetrics`를 통해 레코드를 점검하고 복구할 수 있습니다. 기본 동작은 점검이며, 복구하려면 `restore: true`를 전달하세요. 컨트롤러는 각 배치를 인증된 노드 연결에 바인딩합니다. 모든 콘솔 읽기 역할과 인증된 머신은 `getSyncStatus`를 호출할 수 있습니다.

프로덕션 복제는 마스터의 인증된 메시(mesh) 연결을 사용하여 각 슬레이브로부터 `drainBuffer` 배치를 가져옵니다. 마스터는 `ackDrained`를 호출하기 전에 배치를 수집하며, 대기 중인 항목은 확인 응답 전까지 재시도할 수 있는 상태로 남습니다. 거부된 항목은 대기 상태로 유지됩니다. 영구적으로 폐기된 항목은 오류로 로깅되고 명시적으로 확인 응답됩니다.

복제를 진단할 때는 대기 중인 항목, 마지막 확인 응답, 노드 도달 가능성, 메시 로그를 점검하세요. 측정값을 가져올 수 없는 상태는 백로그가 비어 있는 것이 아니라 알 수 없음(unknown) 상태를 의미합니다.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

호스트 인벤토리입니다.

| 메서드 | 동작 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | 호스트 CPU, 메모리, 마운트, 외부 인터페이스, 컨테이너 및 실행 중인 데몬. 캐시된 스냅샷이 오래된 경우 최신(fresh) 읽기 요청은 공유된 단일 수집 완료를 대기합니다. |

웹 앱은 호스트 정보 카드에 이 메서드를 사용합니다.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()`는 마스터에서 권한이 있는 읽기 사용자와 머신 피어에게 릴레이 통계를 반환합니다. 워커는 로그 및 메트릭 복제를 위해 인증된 `OmnitronSync` 프로토콜을 사용합니다. 컨트롤러는 커밋된 데이터를 확인 응답합니다. [복제 증적](./cluster.md)을 참고하세요.

관리자는 `previewReset({ scope })`로 대상 테이블을 확인하고 `resetHistory({ scope, review })`로 확정합니다. 컨트롤러는 같은 트랜잭션에서 처리 내역을 저장합니다. `resetReceipt({ scope, review })`로 조회할 수 있습니다. [`omnitron telemetry reset`](./cli.md#telemetry-reset)

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

컨트롤러, 워커 및 독립 실행형 데몬이 참여 상태를 보고합니다. 등록된 컨트롤러는 추가로 PostgreSQL 리스(lease) 상태를 보고합니다.

| 메서드 | 동작 |
| --- | --- |
| `getClusterState()` | 권한(authority), 사유, 영구 에포크(durable epoch), 리스 최신성, 관측된 리더 및 피어 수 |
| `stepDown()` | 로컬에서 강등하고 이 컨트롤러의 에포크 해제 |
| `isLeader()` | 이 노드가 확인된 최신 리스를 보유하고 있는지 여부 |

모든 읽기 작업은 `viewer`/`operator`/`admin` 역할 또는 컨트롤 플레인 서비스 ID를 요구합니다. 강등(`stepDown`)에는 관리자(`admin`) 권한이 필요합니다. 기존의 익명 투표 및 하트비트 메서드는 제거되었습니다. 리스 관측은 원격 효과에 대한 펜스(fence) 역할을 하지 않습니다. [클러스터 조정](./cluster.md)을 참고하세요.

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

분산 트레이스 수집 및 조회입니다.

| 메서드 | 동작 |
| ------ | ------ |
| `ingestSpan(span)` | 단일 스팬 푸시 |
| `ingestBatch({spans})` | 다수 스팬 푸시 |
| `getTrace({traceId})` | 단일 트레이스 조회 |
| `queryTraces(filter)` | 서비스 / 지속 시간 / 상태 / 시간 범위별 필터링 |
| `getServiceMap()` | 파생된 서비스 호출 토폴로지 |

## 인증 역할 요약 {#auth-role-recap}

| 역할        | 구성원                            | 주요 권한 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | 읽기 전용 조회 |
| `operator`  | `operator`, `admin`                | 라이프사이클 + 스케일링 |
| `admin`     | `admin` 전용                       | 임의 실행, 자동화, SSH, 종료, 시크릿, 역할 변경 |
| anonymous   | 소켓 접근 권한이 있는 누구나       | `ping` 및 공개 로그인/세션 엔드포인트 |

동일한 서비스 내에서도 메서드마다 요구되는 역할이 다를 수 있습니다:
- `OmnitronAuth.signIn`은 익명 호출(`anonymous`)이 가능하며, `OmnitronAuth.getActiveSessions`는 인증된 호출자(`@Public({ auth: true })`)라면 누구나 호출할 수 있고 관리자 전용으로 제한되지 않으며 호출자 본인의 ID를 기준으로 동작합니다.
- `OmnitronProject.listProjects`는 `viewer`, `OmnitronProject.startStack`은 `operator`, `OmnitronProject.deleteStack`은 `admin` 역할이 필요합니다.

## 코드에서 서비스 조회하기 {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

URL만 교체하면(`tcp://server:9700`) 동일한 코드로 원격 데몬에도 요청할 수 있습니다.

### 요청 전용 부트스트랩 선언 — `defineRequestOnly` {#define-request-only}

봉인된(sealed) 부트스트랩 아티팩트가 명시적 검증 전까지 부수 효과를 일으키는 백그라운드 작업을 지연시키면서 오프셋이 적용된 포트에서 요청을 수락해야 하는 경우, `@omnitron-dev/omnitron`의 `defineRequestOnly(input, spec)`(`RequestOnlyDefinition`, `RequestOnlySpec`)로 해당 정의를 내보내세요. 이 함수는 리스너 포트나 노출된 토폴로지가 없는 백그라운드 전용 모듈을 걸러내고, `spec.portOffset`을 적용하며, 메타데이터 리더나 일반 프로세스 소유자가 지연된 워커를 실수로 시작하지 못하도록 라이프사이클 훅을 봉인합니다.

## 안티패턴 {#anti-patterns}

- **RBAC 없이 공개 TCP 플레인에서 상태 변경 메서드 호출하기.** `operator` 수준 메서드는 앱 상태를 변경하므로 반드시 적절한 인증 뒤에만 노출하세요.
- **RPC에서 장시간 실행 호출 유지하기.** 배포나 백업 복원 같은 일부 메서드는 몇 분씩 걸릴 수 있으므로, RPC 연결을 오래 유지하기보다 fire-and-forget 패턴(실행을 시작한 뒤 상태를 폴링)을 사용하세요.
- **인증되지 않은 텔레메트리를 데몬으로 전송하기.** 관리형 워커는 복제 항목을 자체 아웃박스(outbox)에 보관합니다. 등록된 노드와 해당 영속성 영수증(persistence receipt)을 통해 전달 상태를 모니터링하세요.
- **`OmnitronSync`를 공개 API처럼 취급하기.** 이는 데몬 간 내부 통신 계층입니다. 릴리스 사이에 예고 없이 스펙이 변경될 수 있습니다.

## 릴리스 및 감사 서비스 {#release-and-audit-services}

`OmnitronRelease`는 `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, `deployments`를 제공합니다. 운영자는 빌드를 시작하기 전에 `previewTests`를 사용하여 요청된 프로젝트 리비전의 테스트 선택 대상을 미리 확인할 수 있습니다. 빌드 실행 및 아티팩트 상태는 배포 이력과 분리되어 관리됩니다. 전체 워크플로는 [릴리스 및 검증](./releases.md)을 참고하세요.

`OmnitronAudit`은 `available`과 `list`를 제공하며, 둘 다 관리자로 제한됩니다. 빈 결과를 작업이 수행되지 않았다는 증거로 해석하기 전에 먼저 사용 가능 여부(`available`)를 확인하세요. 감사 추적(audit trail)은 컨트롤 플레인 변경을 요청한 주체와 그 결과를 기록합니다.

## 콘솔 관리 및 SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. 트랜잭션, 감사 및 세션 폐기에 대해서는 [콘솔 접근 관리](./access.md)를 참고하세요.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. 소유권, 호스트 검증 및 제한된 바이너리 I/O에 대해서는 [SSH 워크스페이스](./terminal.md)를 참고하세요. 두 서비스 모두 마스터에 등록되며, 애플리케이션 사용자 관리 API가 아닙니다.

## 추가 데몬 서비스 메서드 {#additional-daemon-service-methods}

| 서비스 | 공개 메서드 |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## 파일 워크스페이스 서비스 {#file-workspace-services}

| 파일 | 서비스 ID | 메서드 수 | 역할 게이트 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | `admin` + 활성 사용자 세션 / 신뢰된 로컬 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 인증된 메시 서비스 ID |

`OmnitronFiles`는 마스터 전용 관리자 API입니다: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. 각 호출은 실제 사용자 권한을 재검증하며, 변경 작업과 콘텐츠 읽기에는 감사 목적(audit intent)이 필요합니다.

`OmnitronFileNode.invoke`는 각 노드에서 실행되며 인증된 컨트롤 플레인 서비스 피어에 대해서만 v1 타입 지정 파일 프로토콜을 수락합니다. 이 메서드는 OS 접근, 프라이빗 스테이징 및 내구성 있는 쓰기 영수증(durable write receipt)을 구현합니다. 브라우저나 애플리케이션용 RPC 프록시가 아닙니다. [파일 워크스페이스](./files.md)를 참고하세요.


`OmnitronProject`의 수신자 중지, 재개, 라우팅 및 핸드오프 작업은 인증된 머신 자격 증명만 허용합니다. `stopStack`과 `resumeInstalledStack`은 운영자를 대신해 이러한 작업을 조율합니다. 노드는 효과를 적용하기 전에 소유권과 허용 여부(admission)를 검증합니다. 전송이 중단된 후에도 컨트롤러는 노드의 내구성 있는 영수증을 조회할 수 있습니다.

`OmnitronProject`는 또한 여섯 개의 메서드(`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`)를 통해 검토된 추가적(additive) PostgreSQL 마이그레이션을 조율하며, 라이터 펜싱(writer fencing)과 내구성 있는 결과 영속화는 수신자의 독립적인 로컬 Unix 소켓 `OmnitronPreservedDataOwner` 서비스(`@omnitron-dev/omnitron/recovery-review`의 `serveMigrationDataOwner`)에 위임합니다. `OmnitronFlows`는 추가로 `OmnitronAlerts.markNotificationsRead`와 함께 `markNotificationsRead`(및 `notifications`의 `inboxFor`)를 노출하여 Netron(`daemon.inbox_changed`)을 통해 비공개 수신함 읽음 확인을 동기화합니다. `OmnitronInfra`의 컨테이너 변경 작업은 `ManagedContainerTarget`(`expectedContainerId`)을 받아 오래된 작업이 재생성된 컨테이너에 적용되지 않도록 합니다. [검토된 추가적 PostgreSQL 마이그레이션](./migrations.md#reviewed-additive-postgres-migrations)을 참고하세요.

## 관련 문서 {#see-also}

- [데몬](./daemon.md) — `OmnitronDaemon` 서비스와 인증 모델
- [아키텍처](./architecture.md) — 이러한 서비스가 위치하는 곳
- [CLI](./cli.md) — 대부분의 명령이 여기의 단일 메서드에 직접 매핑됨
- [콘솔](./console.md) — 웹 앱도 동일한 서비스를 사용함
