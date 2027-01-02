---
sidebar_position: 6
id: "ko/omnitron/services-reference"
slug: "/ko/docs/omnitron/services-reference"
title: "서비스 레퍼런스"
description: "데몬이 노출하는 모든 RPC 서비스 — 이름, 메서드, 역할."
locale: "ko"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# 서비스 레퍼런스 {#services-reference}

아래에서 [인덱싱된 소스](../reference/api-index.mdx)의 서비스 ID와 공개 메서드 수를 확인할 수 있습니다. 역할, 전송 제한 및 활성화된 모듈에 따라 클라이언트가 호출할 수 있는 범위가 결정됩니다. 로컬 관리자와 등록된 피어는 플로우 전송을 검토할 때 서로 다른 서비스를 사용합니다. [데몬 인증](./daemon.md#auth-flow)

샘플 경로를 별도로 확보한 Omni 소스 체크아웃 경로로 바꾼 다음, 웹사이트 저장소 루트에서 이 페이지를 다시 확인하십시오:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

이 검사는 데몬과 가져온 Titan 헬스 서비스에서 각 서비스 클래스와 해당 클래스 고유의 `@Public` 메서드를 읽은 다음 테이블과 비교합니다. [소스 체크아웃 안내](../community/contributing.md#work-on-the-documentation)를 참고하십시오.

## 빠른 색인 {#quick-index}

| 파일 | 서비스 ID (Netron) | 메서드 수 | 역할 게이트(일반적) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 컨트롤 플레인 읽기(상태); 로컬 Unix 관리자(컨트롤 주소 및 Console 게시) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer(유효 권한) + admin(계정) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 활성 사용자 세션 / 신뢰할 수 있는 로컬 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer(읽기 + 본인 읽음 확인) + operator(변경) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 혼합(allowAnonymous 5개; 인증 필요 2개) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer(읽기) + admin(변경) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer(이력) + operator(배포/롤백) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer(구독, 구독 취소, 통계) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer 읽기, operator 인벤토리 및 배치 보류(`drainNode`/`resumeNode`), admin 오프라인 릴리스 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator는 그래프를 미리 보고 룸 제안을 제출합니다. 관리자는 활성화, 전달 및 읽음 확인을 관리합니다. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 관리자가 준비, 초대, 철회, 전달을 수행하고 수신 컨트롤러의 영수증을 확인합니다. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 피어 프로브 및 영수증을 위한 등록된 서비스 ID 및 전송 승인. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Viewer 인벤토리 및 스토리지 관측, operator 컨테이너 제어, 컨트롤 플레인 스토리지 승인, 거부/복구 가드 및 커밋 확인 응답, 제한된 호스트 및 게이트웨이 작업 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 로그 조회 및 통계는 viewer, `readLocalLaunchLogs`는 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Viewer 인벤토리, operator 번들 작업, admin 복구, 훈련, 클린 Linux 초기 설치, 시스템 전환, 준비 재검증 및 Linux user-manager 페어 업데이트 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 각 작업은 등록된 ID, 서명 또는 세리머니별 증명을 확인합니다. [소유자 복구](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 활성 사용자 세션 / 신뢰할 수 있는 로컬 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer 읽기 및 중지 검토; operator 수명 주기, 시작 검토 및 릴리스 검사; 관리자는 등록, 호스트/마이그레이션/배치 검토, 로컬 게이트웨이 리로드, 준비된 릴리스 마이그레이션, 검토된 추가적 PostgreSQL 마이그레이션 및 머신 자격 증명 수신자 프로토콜을 관리합니다. |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer 인벤토리, operator 테스트 미리 보기, 로그, 빌드 및 증명, admin 정리 및 재정의 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 비공개 로컬 Unix 소켓을 통한 인스턴스 관리자. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator 룸 작업, 턴 범위 도구 및 로컬로 연결된 어댑터. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 컨트롤 플레인 읽기, 제한된 복구 및 머신 전용 훈련 작업 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer(읽기); operator/admin(수집) |

클러스터 참여 기능은 컨트롤러, 워커 및 독립 실행형 데몬에 노출됩니다:

| 파일 | 서비스 ID (Netron) | 메서드 수 | 역할 게이트 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 인증된 읽기 및 관리자 권한 이양 |

또한 핵심 슈퍼바이저는 다음과 같습니다:

| 파일 | 서비스 ID | 메서드 수 | 역할 게이트 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 혼합 — [데몬](./daemon.md#rpc-surface--omnitrondaemon-service) 참고 |

데몬은 역할로 보호되는 메트릭 퍼사드를 노출하고 Titan 헬스 서비스를 가져옵니다:

| 파일 | 서비스 ID | 메서드 수 | 역할 게이트 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/컨트롤 플레인 읽기(`getStorageStatus` 포함); operator/컨트롤 플레인 `flush`; admin `cleanup` 및 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 공개 `live` 및 `ready`, 5개의 세부 메서드는 컨트롤 플레인 읽기 액세스 필요 |

`OmnitronMetrics`는 모든 메서드에 대해 권한 부여가 필요합니다. 특정 데몬이 인증되지 않은 연결에 어떤 진단 메서드를 노출하는지 확인하려면 `omnitron doctor`를 사용하십시오. 이 명령은 관측된 노출 표면을 `auth.anonymous-surface`로 보고합니다.

## 명명 규칙 {#naming-convention}

대부분의 서비스 ID는 버전 접미사가 없는 `Omnitron<Subsystem>` PascalCase 형식을 사용합니다. `Health@1.0.0`은 예외이며 이름이 변경되지 않습니다. 이 ID는 해당 모듈을 가져오는 모든 애플리케이션을 위해 `@omnitron-dev/titan-health`에서 선언한 Netron 고유의 버전 지정 형식이므로 Omnitron이 임의로 변경할 수 없습니다. 조회할 때는 접미사를 포함하여 쿼리하십시오.

## `availableServices`에 나열되는 항목 {#what-availableservices-lists}

`query_interface`가 실패하면 데몬은 보유하고 있는 ID 목록을 기록합니다. 이 목록은 이 페이지에 나열된 서비스의 **상위 집합**입니다. 관리되는 애플리케이션들이 자체 서비스를 동일한 Netron 레지스트리에 등록하기 때문입니다. 애플리케이션은 데몬 자체 서비스와 함께 `TransformWorker`를 등록할 수 있습니다. 해당 목록에 이름이 있다고 해서 데몬 서비스라는 증거는 아니며, 이 페이지에 없다고 해서 누락되었다는 증거도 아닙니다.

Netron의 표준 인터페이스 메커니즘을 통해 서비스를 쿼리합니다:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI와 웹 앱도 내부적으로 정확히 이 방식을 사용합니다. 데몬 서비스용 타입이 지정된 클라이언트 인터페이스는 `@omnitron-dev/omnitron/dto/services`에서 게시되며(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService` 등 포함), 전용 로컬 Unix 소켓에서 동작하는 비공개 내부 데몬/가디언 IPC 서비스(`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`)는 공개 데몬 버스에 노출되지 않습니다.

## 서비스별 요약 {#per-service-summary}

각 하위 섹션에서는 직접 호출할 수 있는 메서드를 나열합니다. 전체 매개변수와 반환 타입은 `src/services/<name>.rpc-service.ts`와 해당 파일이 가져오는 `src/shared/dto/` 타입을 참조하십시오.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

운영자가 정의한 임계값(메트릭이 기준값 초과, 앱이 N회 비정상 종료 등)에 대한 알림 규칙과 전달을 담당합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `getRules()` | 모든 알림 규칙 |
| `createRule(...)` | 새 규칙 정의 |
| `updateRule({id, expectedRevision?, ...})` | 규칙 패치(선택적 `expectedRevision`으로 동시 수정 방지) |
| `deleteRule({id, expectedRevision?})` | 규칙 제거(선택적 `expectedRevision`을 포함한 `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | 발생한 알림 이벤트 |
| `acknowledgeAlert({alertId})` | 확인됨으로 표시(확인자는 인증된 세션에서 파생됨) |
| `getActiveAlerts({limit?, inboxFor?})` | 현재 발생 중인 미해결 알림(사용자별 읽음 상태를 투영하려면 `inboxFor` 전달) |
| `markNotificationsRead({inboxFor, ids})` | 사용자별 알림 받은 편지함 읽음 확인 영구 저장(`viewer`+) |
| `getSummary()` | 집계 수(미해결 / 확인됨 / 해결됨) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

사용자 인증, 세션 관리, JWT 발급을 담당합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `signIn(credentials)` | 세션 시작; JWT + 세션 ID 반환 |
| `validateToken({token})` | JWT 검증; 클레임 반환 |
| `validateSession({sessionId})` | 세션 ID 검증 |
| `refreshSession({sessionId})` | 세션 만료 시간 갱신 |
| `signOut({sessionId})` | 세션 삭제 |
| `getActiveSessions()` | 호출자 본인의 활성 세션 목록 조회 |
| `changePassword({oldPassword, newPassword})` | 셀프서비스 비밀번호 변경 |

`signIn`, `validateToken`, `validateSession`, `refreshSession` 및 `signOut`은 모두 `allowAnonymous`입니다(세션 ID / 토큰이 자격 증명 역할을 합니다). `getActiveSessions`와 `changePassword`는 `@Public({ auth: true })`로, 관리자 권한 게이트 없이 인증된 모든 호출자가 자신의 ID에 대해 동작합니다.

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

데이터베이스 백업, 복원, 스케줄링을 담당합니다.

| 메서드 | 동작 |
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
| `getBackupStatus()` | 유효 데이터베이스 전송 예산, 스케줄 결과, 다음 실행 및 스택 적용 범위 |
| `removeSchedule({database})` | 스케줄 삭제 |
| `listOperations()` | 검토된 알 수 없는 백업을 포함한 보류 중인 백업 및 복원 영수증 |
| `getOperation({id})` | 보존된 작업 영수증 조회, 없으면 `null` 반환 |
| `cancelOperation({id, revision})` | 검토된 정확한 작업 리비전의 취소 요청 |
| `reconcileOperation({id, revision})` | 백엔드 소유권이 손실된 후 보존된 실행 증거 검사; 효과를 절대 재실행하지 않음 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 알 수 없는 결과와 복원 제한을 유지하면서 새 백업을 허용하는 관리자 결정 기록; 0.4.13부터 사용 가능 |

`omnitron backup` 명령으로 구동됩니다. 읽기 작업(`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`)은 `viewer` 권한이 필요하며, 모든 변경 작업은 `admin` 권한을 요구합니다.

작업 ID는 단일 시도를 식별하며, 이를 재사용해도 백업이나 복원이 다시 실행되지 않습니다. 취소 또는 조정 전에 최신 영수증을 읽어야 하며, 리비전이 변경된 경우 거부됩니다. 완료가 확인되지 않은 상태에서 취소는 `cancelling` 또는 `unknown`을 반환할 수 있으며, 복원으로 이미 적용된 데이터베이스 쓰기를 되돌리지 않습니다. 조정은 기록된 실행 리소스를 관찰할 뿐, 프로세스가 없다고 해서 성공으로 추론하거나 미확인 작업을 재실행할 수 없습니다. 관리자 검토는 인증된 행위자와 정확한 리비전을 기록하며, 아카이브를 인증하거나 실행기를 중지하지는 않습니다. 온라인/오프라인 승인 및 호환 런타임 요구 사항은 [알 수 없는 백업 검토](./cli.md#backup-unknown-review)를 참조하십시오.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

레거시 앱별 작업 기록에 대한 호환성 액세스를 제공합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 거부됨: 릴리스/스택 배포 워크플로를 사용하십시오 |
| `rollback({app, deployedBy?})` | 변경 전에 거부됨; 스택 워크플로를 통해 이전 릴리스를 선택하십시오 |
| `getHistory({app?, limit?})` | 보존된 레거시 작업 기록; 레이블은 아티팩트 증거가 아님 |
| `listDeployableApps()` | 빈 목록: 앱별 아티팩트 실행기가 설치되어 있지 않음 |

기록상의 전략 레이블은 기록된 요청으로 보존될 뿐, 구현된 롤아웃의 증거가 아닙니다.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker 및 SSH 전반에서 Omnitron이 관리하는 대상을 검색합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `discoverContainers()` | 로컬 Docker 스캔 |
| `discoverNodes({hosts})` | 지정된 호스트를 SSH로 스캔 |
| `scanAll()` | 통합 스캔 |

`omnitron discover`에서 사용됩니다.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 기반 프로세스 간 이벤트 버스입니다. 웹 앱은 실시간 UI 업데이트를 위해 여기에 구독합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `subscribe({channels, ...})` | 구독자 등록; `subscriberId` 반환 |
| `unsubscribe()` | 호출 연결이 소유한 구독 해제 |
| `getStats()` | 구독자 수 |

세 메서드 모두 viewer를 허용합니다. 발행은 데몬 내부에서 수행됩니다.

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

노드 등록, 드레인, 역할 설정 등 노드 간 플릿 작업을 수행합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `listNodes()` | 등록된 모든 노드 |
| `getNode({nodeId})` | 단일 노드 검사 |
| `getSummary()` | 집계 상태 / 수량 |
| `registerNode(registration)` | 플릿에 노드 추가 |
| `removeNode({nodeId})` | 제거 |
| `setRole({nodeId, role})` | 노드 승격 / 강등 |
| `drainNode({nodeId})` | 엔드포인트 배치 보류 설정(`{ success, drainRevision }`); 실행 중인 프로세스는 유지됨 |
| `resumeNode({nodeId, drainRevision})` | 노드에 최신 하트비트(`<= 30s`)가 있고 `drainRevision`이 일치할 때 배치 보류 해제(`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | 오프라인 노드의 배치 보류를 해제하고 오프라인 상태로 표시(`admin`) |

읽기 작업(`listNodes`, `getNode`, `getSummary`)은 `viewer` 권한이 필요하며, 인벤토리 업데이트 및 배치 보류(`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)는 `operator` 권한이 필요하고, `releaseOfflineNode`는 `admin` 권한을 요구합니다. 스케줄러는 자체 등록 정보에 대해 로컬 활성 상태를 기록합니다.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

능동형 상태 프로브로, 요청 시 HTTP / TCP / DB 검사를 실행합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `checkApp({appName, port?})` | 단일 앱 프로브 |
| `checkApps()` | 모든 앱 프로브 |
| `checkInfrastructure()` | Postgres / Redis 등 프로브 |
| `checkAll()` | 전체 플랫폼 상태 보고서 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

프로비저닝된 인프라 인벤토리, 컨테이너 제어 및 호스트 소유 인그레스를 담당합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `getState()` | 전체 인프라 상태(컨테이너, 환경, 네트워크) |
| `listContainers({owner?}?)` | 관리되는 모든 컨테이너(선택적 `owner` 필터) |
| `getConnectionInfo({service, project?, stack?})` | 논리적 서비스에 대해 확인된 호스트 / 포트 / 자격 증명 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 단일 컨테이너의 로그 조회(tail) |
| `startContainer({container, expectedContainerId?})` | 관리되는 컨테이너 시작(`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | 관리되는 컨테이너 중지(`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | 관리되는 컨테이너 제거(`ManagedContainerTarget`) |
| `reviewStack` | 조정 없이 보존 여부를 확인하기 위해 기존 스택 인프라 검사 |
| `provisionStack` / `inspectHostServices` | 실행 중인 호스트에서 인프라 조정 또는 검사 |
| `observeHostStartup` | 명령줄, 로그 또는 자격 증명을 읽지 않고 선택한 호스트 유닛 폴링 |
| `selectGatewayModule` | 수신자 중지 상태에서 보존된 게이트웨이의 검토된 Lua 모듈 검증 및 선택 |
| `configureHostIngress` / `getHostIngress` | 인그레스 소유권 구성 또는 구성/관찰된 상태 읽기 |
| `checkHostIngress` / `validateHostIngress` | 제안된 변경 사항 검사 및 게시 입력 유효성 검증 |
| `applyHostIngress` / `removeHostIngress` | 세대(generation) 확인과 함께 소유자의 인그레스 게시 또는 제거 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 예상 세대를 사용하여 소유자 복원 또는 인수(takeover) 롤백 |
| `recoverHostIngress` | 중단된 인그레스 게시 복구 |
| `observeStorage` / `storageActivity` | 로컬 스토리지 여유 공간, 마운트 제한(`readyDecline?`, `commitReceipts?`) 및 활성/일시 중지된 스토리지 배치 예약 읽기(`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | 제한된 컨트롤러 스토리지 배치 티켓(`CONTROL_PLANE_ROLES`)에 대해 미승인 거부 또는 배타적 복구 세션을 검사·보호하고 예약, 제출, 정산 및 보존된 커밋 영수증 확인 수행; `storageStatus(scope)`는 선택적 `declineId`, `headroom`, `commitKey`, `commitSuccessor`(`StorageStatusRequest`)를 수락하며 `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit`, `commitReceipt`를 보고; `guardStorageDecline`은 미승인 거부 후 오래된 컨트롤러가 두 번째 쓰기를 수락하지 않도록 방지; `guardStorageRecovery` / `readStorageRecovery`는 범위당 하나의 후속 복구 세션을 할당하고 해제; `acknowledgeStorageCommit`은 로컬 확인 후 보존된 `retainCommit: true` 정산 슬롯을 해제; `observedSettlement: true`, `jobVersion` / `withdrawalDigest` 바인딩(`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), 새로운 쓰기 후 `settleStorage({ ticket, outcome, snapshot?, recovery? })` 및 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`를 통한 미청구 철회 지원 |

뷰어는 인벤토리와 로그를 읽을 수 있습니다. 컨테이너 시작, 중지 및 제거에는 운영자(operator) 또는 관리자(administrator) 권한이 필요합니다. 연결 세부 정보, 프로비저닝, 호스트 검사 및 게이트웨이 선택은 운영자, 관리자 및 인증된 머신을 허용합니다. 인그레스 구성, 인수 롤백 및 복구에는 `admin` 또는 `service_role`이 필요합니다. 서비스 자격 증명은 이를 허용하는 메서드에 대해서만 권한을 부여합니다.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 연동 서비스입니다.

| 메서드 | 동작 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 파드(Pod) 목록 조회 |
| `getPod({name, namespace?})` | 단일 파드 조회 |
| `deletePod({name, namespace?})` | 파드 삭제 |
| `getPodLogs({name, namespace?, tail?})` | 최신 로그(tail) 조회 |
| `listDeployments({namespace?})` | 디플로이먼트(Deployment) 목록 조회 |
| `scaleDeployment({name, replicas, namespace?})` | 레플리카 수 조정(스케일링) |
| `restartDeployment({name, namespace?})` | 롤링 재시작 |
| `listServices({namespace?})` | 서비스(Service) 목록 조회 |
| `execInPod({pod, command, namespace?})` | 파드 내부에서 명령 실행 |

`omnitron k8s ...` 명령으로 구동됩니다. 모든 메서드는 `admin` 권한을 필요로 합니다.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

로그 조회 및 스트리밍 서비스입니다.

| 메서드 | 동작 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 로그 필터링 조회 |
| `getLogStats()` | 앱별 로그 크기 및 로테이션 통계 조회 |
| `getIngestionStats()` | 수집/폐기(dropped) 총합 및 버퍼 깊이 조회 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 최근 `tail`개 항목 조회(오래된 순, 기본값 100) |
| `readLocalLaunchLogs({handles, ...})` | 확인된 핸들과 실행 윈도우에 대한 수신자 로컬 `logs` 데이터베이스 행(`nodeId IS NULL`) 페이지 조회(`service_role`) |

`omnitron logs`는 `queryLogs` 또는 `streamLogs`를 호출합니다. 전체 텍스트 필터 파라미터는 `grep`이 아니라 `search`이며, `streamLogs`는 폴링(poll) 방식으로 동작합니다. 즉, 현재 시점까지의 한 페이지를 반환할 뿐 구독(subscription)을 계속 열어 두지는 않습니다.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

등록된 머신을 점검하거나 상태 이력을 확인하고 소프트웨어를 관리할 때 `OmnitronNodes`를 사용합니다. 작업 순서는 [Linux 배포 및 복구](./cluster.md#linux-system-delivery)를 참고하세요.

| 메서드 범주 | 메서드 |
| --------------- | ------- |
| 인벤토리 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 상태 점검 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 이력 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 기타 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 원격 데몬 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 메시 및 텔레메트리 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 이력 복구 (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 번들 작업 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [알림 전달 훈련](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 패시브 스테이지 복구 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 초기 Linux 설치 (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; 클린 컨트롤러 빌드가 필요하며 `node.initial.<phase>` 감사 로그를 기록합니다) |
| 시스템 배포 및 활성화 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| user-manager 페어 업데이트 (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| 업그레이드 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 관리형 백엔드 롤아웃 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (`KernelRolloutTarget`에서 `preflightSelectionRevision`을 노출합니다) |

웹 앱이 초록/노랑/빨강 가용성 막대를 그릴 때 사용하는 업타임 바(uptime-bar) 메커니즘이 포함되어 있습니다.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI 및 로컬 MCP가 공유하는 Xec 및 셸 자동화 서비스입니다. Omnitron 0.4.13부터 `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` 및 호출자가 생성하는 안정적인 실행 ID는 하나의 내구성 있는 실행 계약(durable execution contract)을 공유합니다. 모든 메서드는 `admin` 권한을 필요로 하며, 서비스 경계에서 사람(human) 세션을 재검증합니다. 변경 작업(mutation)은 적용되기 전에 반드시 감사 의도(audit intent)를 기록해야 합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `createPipeline(definition)` | 파이프라인 정의 생성 |
| `updatePipeline({id, definition, expectedRevision})` | ID와 실행 이력을 유지한 채 검토된 정의를 조건부로 교체 |
| `getPipeline({id, workspace?})` | 단일 파이프라인, 리비전 및 조건부 업데이트 가능 여부 조회 |
| `listPipelines(query?)` | 등록된 정의 목록 조회(선택적 페이지네이션/필터 쿼리 지원) |
| `listWorkspace({project, stack?, limit?})` | 선택한 워크스페이스의 정의 및 과거 실행 요약 반환. 정의는 현재 대상을 사용하고, 실행은 승인(admission) 시점에 기록된 대상을 사용합니다. |
| `deletePipeline({id})` | 파이프라인 삭제 |
| `prepareRun({runId, id, expectedRevision, params?})` | 실행하지 않고 안정적인 요청을 영속화 |
| `startRun({runId, expectedDigest, params?})` | 검토된 요청을 한 번만 점유(claim)하거나 기존 영수증을 복구 |
| `resumeRun({runId, expectedDigest, params?})` | 완료된 작업은 보존하고 불확실한 부수 효과는 차단하면서 검토된 체크포인트를 이어서 실행 |
| `reconcileRun({runId})` | 디스패치 없이 원격 실행 영수증을 검사하여 대상 수렴 여부 또는 알 수 없는 결과(unknown outcome)를 유지 |
| `executePipeline({runId, id, expectedRevision, params?})` | 동일한 안정적 실행 ID 계약을 통해 준비 및 시작 수행 |
| `cancelRun({runId})` | 취소를 요청하고 소유된 실행의 완료를 대기한 뒤 `{ success, status?, unconfirmed? }` 반환 |
| `getRunStatus({runId})` | 단계별 제한된 출력, `remoteOutcome?: 'completed' \| 'unconfirmed'` 및 진단 정보를 포함한 단일 실행 조회 |
| `listRuns({pipelineId?, limit?})` | 제한된 이력 요약 조회(단계별 출력 및 파라미터 제외) |
| `inspectPhysicalRestore({project, stack, ...})` | 물리적 PostgreSQL 복원 리허설 및 기록된 증적 검사 |

실행 제한, 리비전 검토, 취소 및 장애 복구에 대해서는 [Xec 자동화](./automation.md)를 참고하세요. `kind: "release"` 단계는 등록된 프로젝트, 스택, 앱, 프로듀서 아티팩트 식별자 및 패키지 상대 경로 기반 컴파일 진입점을 포함하는 `PipelineReleaseTarget`을 전달합니다. 검증된 상주 소유자(resident owner)가 실행 파일을 제공합니다. 시도별 `PipelineReleaseExecution` 레코드는 관측된 설치 및 소유자 증적을 저장된 정의와 분리해 보관합니다. 자세한 내용은 [고정 릴리스 단계](./automation.md#execute-a-pinned-release)를 참고하세요. 자식 프로세스는 신뢰할 수 없는 에이전트 코드를 위한 샌드박스가 아닙니다.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })`는 `admin` 전용입니다. 제한된(bounded) 자식 프로세스에서 부트스트랩 선언을 캡처하고 마지막으로 성공한 스냅샷을 영구 저장합니다. `refreshed`와 애플리케이션별 `failures`를 반환하며, 실패 시 이전 메타데이터를 유지합니다. `viewer`의 `getTopology` 및 `getTopologyWorkspace`는 부트스트랩 코드를 임포트하지 않고 선언 소스, 캡처 시간 및 커버리지 경고를 보고합니다. [선언 커버리지](./topology.md#declaration-coverage)를 참조하세요.

`inspectInstalledArtifacts({ project, stack })`는 명시적인 `viewer` 작업입니다. 보관된 아카이브 해시와 바이트 수를 릴리스 카탈로그와 비교하고, 수정된 설치 엔트리포인트와 프레임워크 빌드 메타데이터를 보고하며, 시작 영수증(launch receipt)을 생성하지 않습니다. 노드 측 대응 메서드인 `OmnitronDaemon.inspectInstalledArtifacts({ names })`는 정규 소유자 인벤토리 키를 수락하며 사람인 조회자와 인증된 클러스터 서비스 ID를 모두 허용합니다. 두 메서드 모두 읽기 전용이고 제한되어 있으며 상태 폴링에서는 제외됩니다. [릴리스 증적](./releases.md#understand-what-is-built-and-what-is-running)을 참조하세요.

`diagnoseStack({ project, stack })`는 `viewer` 작업입니다. 애플리케이션 부트스트랩을 프로비저닝하거나 임포트하지 않고 타임스탬프가 포함된 사전 요구 사항 확인 결과, 계획된 변경 사항 및 명시적인 미검증 커버리지를 반환합니다. 임포트된 구성 이름은 Start와 동일한 런타임 범위로 해석되며, 보고서는 공개 프로젝트 및 스택 이름을 유지합니다. 동시 조회자는 진행 중인 검사를 공유합니다. [시작 전 준비 상태](./console.md#stacks)를 참조하세요.

프로젝트 및 스택 레지스트리는 릴리스 확인, 계정 작업, 인프라 소유권 및 노드별 수명 주기 영수증을 노출합니다.

| 메서드 범주 | 메서드 |
| --------------- | ------- |
| 프로젝트 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 프로젝트 앱 및 토폴로지 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 대상 워크스페이스 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 스택 인벤토리 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 수명 주기 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 인프라 소유권 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 호스트 구성 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 스택 계정 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 수신자 중지 및 재개 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 수신자 라우팅 및 핸드오프 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 배치 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 릴리스 준비 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 마이그레이션 및 복구 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 배포 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations`와 `migrateRelease`(`admin` 전용)는 프로그램별 원장을 사용하여 보관된 PostgreSQL 바인딩을 대상으로 준비된 로컬 릴리스 마이그레이션을 검토하고 실행합니다(`reviewStackMigrations`/`migrateStack`/`getStackMigration`에서는 거부됨). `dispatchReviewedRelease`(`admin` 전용)는 재개 가능한 릴리스 디스패치를 위해 일회성 컨트롤러 시도 카운터를 바인딩하며, `checkRelease`/`deployReviewedRelease`는 `infrastructure: 'preserve'` 조건에서 `applicationChange`(`{ add }` 또는 `{ returnOf }`)를 수락하고, `stackMaintenance`는 `userHold`와 함께 검토된 사용자 쌍 유지 관리 작업 `'review' | 'hold' | 'verify' | 'release'`를 추가로 지원합니다(`UserMaintenanceReceipt` 및 `holdReview` 반환).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`는 `admin` 전용입니다. `review`가 없으면 마운트된 체크아웃과 보존된 컨테이너를 기준으로 서로 다른 두 40자 Git 커밋 사이의 단일 `lua/*.lua` 변경 사항에 대한 로컬 작업 트리 게이트웨이 다시 로드를 미리 봅니다(`operation: 'reload'` 또는 `'adopt'`). `retainedStop`(비활성화된 로컬 스택에서 현재 완료된 `--keep-infrastructure` 중지의 소문자 v4 UUID)을 전달하면 애플리케이션을 시작하지 않고 콜드 체크아웃 게이트웨이를 검토합니다(`savedStart: null`, `launch: 'separate-review-required'`). 반환된 64자 SHA-256 `review` 다이제스트를 전달하면 해당 전환을 정확히 적용하고, 로컬 경로, 파일 내용 또는 워커 관찰 결과를 기록하지 않으면서 `project.infrastructure.reload-gateway`를 감사(audit)합니다(`retainedStop`이 있는 경우 포함).

`reviewGatewayPreparation`과 `retryPublishedApplications`(둘 다 `admin` 전용)는 직접 게이트웨이 업로드가 거부된 후 검토된 복구를 조율합니다. `reviewGatewayPreparation`은 호스트 리스(lease) 하에서 설치된 두 애플리케이션 트리, 직접 셀렉터, 서비스 세대(serving generation) 및 거부 증적을 검증하여 `{ gatewayReview }`를 반환합니다. `gatewayReview`를 `retryPublishedApplications`에 전달하면 애플리케이션을 재설치하거나 셀렉터를 변경하거나 게이트웨이를 다시 로드하지 않고 단일 정적 전용(static-only) 재시도를 수행합니다.

`updateProject({ name, path })`는 프로젝트 이름, 등록 기록, 활성화된 스택 설정 및 워크스페이스 네임스페이스를 유지하면서 등록된 위치를 변경합니다. 디렉터리 기본 이름(basename)은 이름 변경 요청이 아닙니다. 프로젝트를 다른 릴리스 디렉터리로 이동하기 전에 실행 중이거나 시작 중인 스택을 중지하세요. 구성은 다음 시작 시 새 경로에서 다시 로드됩니다. 경로가 거부되면 등록 상태는 변경되지 않습니다. 업데이트에는 불변 릴리스 디렉터리를 사용하세요. 그렇지 않으면 가변 `current` 심볼릭 링크로 인해 프로세스 정의와 설치된 패키지 ID가 불일치할 수 있습니다.

역할: 모든 읽기 작업(`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`)은 `viewer` 권한을 요구합니다. `startStack`, `stopStack`, `resumeInstalledStack`은 `operator`를, 프로젝트 CRUD(`addProject`, `updateProject`, `removeProject`)와 스택 CRUD(`createStack`, `deleteStack`)는 `admin`을 요구합니다. 대상 변경 작업(`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`)에도 `admin`이 필요합니다. 이러한 작업은 실행 가능한 배포 구성이 아니라 대상 의도(target intent)를 영구 저장합니다. [워크스페이스 계약](./topology.md)을 참조하세요.

`reviewStackStop({ project, stack, keepInfrastructure? })`와 `stopStack({ project, stack, review?, keepInfrastructure? })`는 동일한 엄격한 불리언 모드를 공유합니다. 생략하거나 `false`인 경우 애플리케이션이 중지된 후 스택의 컨테이너를 제거하고, `true`인 경우 컨테이너와 해당 소유권을 유지합니다. 문자열, 숫자 및 `null`은 유효하지 않습니다. 이 모드는 검토 다이제스트, 노드 계획 및 서명된 클러스터 허가증(permit)의 일부이므로 이를 전환하면 검토가 무효화됩니다. 확인된 보존 영수증에는 `keepInfrastructure: true`, `keptContainers` 및 빈 `removedContainers` 목록이 기록됩니다. 공개 `stopOperation.keepInfrastructure`는 페이지 및 백엔드 다시 로드 시에도 선택된 모드를 유지합니다. 보존은 릴리스 선택을 유지하지만 완전 중지와 마찬가지로 자동 애플리케이션 시작을 비활성화합니다. 관리자 전용 실행 경로를 추가하거나 `viewer`에게 변경 권한을 부여하지는 않습니다.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

암호화된 시크릿 CRUD.

| 메서드 | 동작 |
| ------ | ------ |
| `get({key})` | 하나를 복호화하여 읽기 |
| `set({key, value})` | 암호화하여 저장 |
| `delete({key})` | 제거 |
| `list()` | 키 목록 조회(값은 숨김) |
| `generate({key, bytes?, encoding?})` | 평문을 반환하지 않고 무작위 시크릿을 생성하여 저장 |
| `copy({from, to})` | 평문을 노출하지 않고 볼트 키 간에 시크릿 복사 |

항상 `admin` 역할로 제한됩니다.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

데몬 간 상태 동기화(서비스 간 통신, 클러스터 모드에서 사용).

| 메서드 | 동작 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 대기 중인 동기화 데이터 가져오기 |
| `issueAlertDrill()` | 인증된 컨트롤러를 위해 워커에 표시된 테스트 인시던트를 큐에 추가 |
| `inspectAlertDrill(ticket)` | 원본 티켓에 대한 워커 증적 읽기. 두 훈련(drill) 메서드 모두 `service_role`이 필요함. |
| `ackDrained({ids, receipt?})` | 호출자가 영구적으로 수신한 항목 확인 응답 |
| `getSyncStatus()` | 현재 동기화 상태 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 보관된 과거 메트릭의 제한된 페이지 읽기(`admin` 또는 서비스 ID) |
| `acknowledgeReconciliation({proofs})` | 페이로드에 바인딩된 데이터베이스 증명을 기준으로 보관된 증적 정산(서비스 ID 전용) |

`drainBuffer`와 `readUnverifiedMetrics`는 관리자 및 인증된 머신을 허용합니다. 드레인된 배치를 확인 응답하거나 과거 증적을 정산할 수 있는 것은 `service_role`뿐입니다. 관리자는 컨트롤러의 `OmnitronNodes.reconcileNodeMetrics`를 통해 레코드를 검사하고 복구합니다. 기본 동작은 검사이며, 복구하려면 `restore: true`를 전달하세요. 컨트롤러는 각 배치를 인증된 노드 연결에 바인딩합니다. 모든 Console 읽기 역할과 인증된 머신은 `getSyncStatus`를 호출할 수 있습니다.

프로덕션 복제는 마스터의 인증된 메시 연결을 사용하여 각 슬레이브에서 `drainBuffer` 배치를 가져옵니다. 마스터는 `ackDrained`를 호출하기 전에 배치를 수집하며, 대기 중인 항목은 확인 응답될 때까지 재시도할 수 있는 상태로 유지됩니다. 거부된 항목은 대기 상태로 남습니다. 영구적으로 폐기된 항목은 오류로 로깅되고 명시적으로 확인 응답됩니다.

복제를 진단할 때는 대기 중인 항목, 마지막 확인 응답, 노드 연결 가능성 및 메시 로그를 검사하세요. 측정값을 가져올 수 없는 상태는 알 수 없음(unknown)을 의미하며, 백로그가 비어 있음을 뜻하지 않습니다.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

호스트 인벤토리.

| 메서드 | 동작 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | 호스트 CPU, 메모리, 마운트, 외부 인터페이스, 컨테이너 및 실행 중인 데몬 정보. 캐시된 스냅샷이 오래된 경우 최신(fresh) 읽기는 하나의 공유 수집을 대기하며, 경량 `DiskSnapshot`을 얻으려면 `{ fresh: true, section: 'disks' }`를 전달하세요. |

웹 앱은 이를 호스트 정보 카드에 사용합니다.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 메서드 | 역할 | 효과 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 마스터에서 권한 있는 리더(reader) 및 머신 피어를 위한 릴레이 통계 조회 |
| `previewReset({ scope })` | `admin` | 영향받는 테이블 크기(`TelemetryResetPreview`)를 미리 보고 2분간 유효한 일회용 검토 UUID 발급 |
| `resetHistory({ scope, review })` | `admin` | 바인딩된 검토를 확인하고, 선택된 테이블을 truncate하며, 단일 트랜잭션으로 `telemetry.reset` 감사 영수증을 커밋 (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | 확인 응답이 유실된 후 커밋된 `TelemetryResetResult`(또는 `null`) 조회 |

워커는 로그와 메트릭 복제를 위해 인증된 `OmnitronSync` 프로토콜을 사용하며, 컨트롤러는 커밋된 데이터에 대해 수신 확인(acknowledge)을 수행합니다([복제 증적](./cluster.md) 참고).

초기화(reset) 작업에는 감사 스토리지가 활성화된 PostgreSQL 컨트롤러가 필요합니다(워커/슬레이브 및 SQLite 전용 데몬은 이를 거부합니다). 각 검토(review)는 호출자의 `userId`, `sessionId`, `scope`(`'metrics' | 'logs' | 'both'`), 그리고 데이터베이스/테이블 식별자(`oid` 및 `pg_relation_filenode`)에 바인딩되며, 120초 후에 만료되고 데이터베이스 실행이 시작되기 전에 소비됩니다.

공유 DTO와 런타임 타입 가드는 `@omnitron-dev/omnitron/dto/services`에서 내보냅니다: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview`, `isTelemetryResetResult`. [`omnitron telemetry reset`](./cli.md#telemetry-reset) 및 [텔레메트리 이력 초기화](./observability.md#resetting-telemetry-history)를 참고하세요.

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

컨트롤러, 워커 및 독립 실행형 데몬이 참여 상태를 보고합니다. 등록된 컨트롤러는 추가로 자신의 PostgreSQL 리스(lease)를 보고합니다.

| 메서드 | 효과 |
| --- | --- |
| `getClusterState()` | 권한(authority), 사유, 영속 에포크(durable epoch), 리스 최신성, 관측된 리더 및 피어 수 |
| `stepDown()` | 로컬에서 강등하고 이 컨트롤러의 에포크 해제 |
| `isLeader()` | 이 노드가 확인된 유효한 리스를 보유하고 있는지 여부 |

모든 읽기 작업에는 viewer/operator/admin 역할 또는 컨트롤 플레인 서비스 식별자가 필요합니다.
Step-down에는 관리자(`admin`) 권한이 필요합니다. 이전의 익명 투표 및 하트비트 메서드는 제거되었습니다. 리스 관측은 원격 부수 효과에 대한 펜스(fence)가 아닙니다. [클러스터 조정](./cluster.md)을 참고하세요.

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

분산 트레이스 수집 및 조회를 제공합니다.

| 메서드 | 효과 |
| ------ | ------ |
| `ingestSpan(span)` | 단일 스팬(span) 전송 |
| `ingestBatch({spans})` | 다수 스팬 일괄 전송 |
| `getTrace({traceId})` | 단일 트레이스 조회 |
| `queryTraces(filter)` | 서비스 / 작업 / 소요 시간 / 태그 / 시간 범위별 필터링 |
| `getServiceMap()` | 도출된 서비스 호출 토폴로지 조회 |

## 역할별 권한 요약 {#auth-role-recap}

| 역할 | 구성원 | 주요 기능 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | 읽기 전용 조회 |
| `operator` | `operator`, `admin` | 수명 주기 및 스케일링 |
| `admin` | `admin` 전용 | 임의 실행, 자동화, SSH, 종료, 시크릿, 역할 변경 |
| 익명(anonymous) | 소켓 접근 권한이 있는 누구나 | `ping` 및 공개 로그인/세션 엔드포인트 |

동일한 서비스 내에서도 메서드마다 요구 역할이 다를 수 있습니다:
- `OmnitronAuth.signIn`은 익명 접근이 가능하며,
  `OmnitronAuth.getActiveSessions`는 인증된 모든 호출자(`@Public({ auth: true })`)에게 허용되어 호출자 본인의 ID에 대해 동작합니다 — 관리자(`admin`) 전용으로 제한되지 않습니다.
- `OmnitronProject.listProjects`는 viewer 권한,
  `OmnitronProject.startStack`은 operator 권한, `OmnitronProject.deleteStack`은 admin 권한이 필요합니다.

## 코드에서 서비스 조회하기 {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

URL(`tcp://server:9700`)을 변경하면 원격 데몬에 대해서도 동일한 코드가 동작합니다. `@omnitron-dev/omnitron/dto/services`는 또한 `isLostRpcAcknowledgement`(모호한 전송 유실과 확인된 RPC 거부를 구분), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds`, `projectStarterOptions`를 포함한 공유 컨트롤 플레인 헬퍼를 내보냅니다.

### 요청 전용 부트스트랩 선언 — `defineRequestOnly` {#define-request-only}

봉인된 부트스트랩 아티팩트가 이동된 포트 오프셋에서 요청을 수락하면서, 명시적 검증 전까지 부수 효과를 일으키는 백그라운드 작업을 지연시켜야 하는 경우, `@omnitron-dev/omnitron`에서 `defineRequestOnly(input, spec)`(`RequestOnlyDefinition`, `RequestOnlySpec`)으로 해당 정의를 내보내세요. 이는 리스너 포트나 노출된 토폴로지가 없는 백그라운드 전용 모듈을 걸러내고, `spec.portOffset`을 적용하며, 메타데이터 리더나 일반 프로세스 소유자가 지연된 워커를 실수로 시작할 수 없도록 수명 주기 훅을 봉인합니다.

## 안티패턴 {#anti-patterns}

- **RBAC 없이 공개 TCP 플레인에서 상태 변경 메서드를 호출하는 것.** Operator 수준의 메서드는 애플리케이션 상태를 변경하므로 반드시 적절한 인증 뒤에만 노출해야 합니다.
- **RPC에서 장기 실행 호출을 수행하는 것.** 일부 메서드(배포, 백업 복원)는 수 분간 실행될 수 있습니다. 장시간 연결을 유지하는 RPC 대신 fire-and-forget 패턴(실행 시작 후 상태 폴링)을 사용하세요.
- **인증되지 않은 텔레메트리를 데몬으로 전송하는 것.** 관리형 워커는 복제 항목을 아웃박스에 보관합니다. 등록된 노드와 해당 노드의 영속성 영수증을 통해 전달 상태를 모니터링하세요.
- **`OmnitronSync`를 공개 API처럼 취급하는 것.** 이는 데몬 간 내부 배관(plumbing) 프로토콜이므로, 예고 없이 릴리스 간 형태가 변경될 수 있습니다.

## 릴리스 및 감사 서비스 {#release-and-audit-services}

`OmnitronRelease`는 `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`, `deployments`를 제공합니다. 운영자는 빌드를 시작하기 전에 `previewTests`를 사용하여 요청된 프로젝트 리비전에서의 테스트 선택 항목을 미리 확인할 수 있습니다. `projectCommit`과 `testBase` 모두 소문자 40자리 SHA-1 또는 64자리 SHA-256 전체 Git OID를 허용하며 동일한 객체 형식을 공유해야 합니다. `prune`(관리자 전용)은 선택적인 `project` 범위를 받으며, 감사 이력과 함께 활성 스택 선택 항목(`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` 및 워커 또는 컨슈머 증적)을 보호하고, 레거시 `apply: true`를 거부하며, 아티팩트를 삭제하기 전에 미리보기가 반환한 64자리 16진수 `review` 다이제스트를 요구합니다. 컨트롤러의 기본 비공개 릴리스 저장소(`OMNITRON_RELEASES_DIR`이 설정되지 않았고 활성 또는 대기 중인 빌드가 없는 경우)에서는 확인된 애플리케이션 배포 시 롤백 대상, `statics/` 게이트웨이 경로, 매니페스트 식별자 및 준비 로그를 보존하면서(`release.retention.archived` 또는 `release.retention.deferred` 감사 항목 기록) 참조되지 않는 구식 애플리케이션 아카이브도 자동으로 정리(retire)합니다. 빌드 실행과 아티팩트 상태는 배포 이력과 별개입니다. 워크플로우는 [릴리스 및 검증](./releases.md)을 참고하세요.

`OmnitronAudit`는 `available`과 `list`를 제공하며, 두 메서드 모두 관리자로 제한됩니다. 빈 결과를 작업이 발생하지 않았다는 증거로 해석하기 전에 먼저 가용성(`available`)을 확인하세요. 감사 추적은 누가 컨트롤 플레인 변경을 요청했는지와 그 결과를 기록합니다.

## Console 관리 및 SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. 트랜잭션, 감사 및 세션 폐기에 대해서는 [Console 접근 제어](./access.md)를 참고하세요.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. 소유권, 호스트 검증 및 제한된 바이너리 I/O에 대해서는 [SSH 워크스페이스](./terminal.md)를 참고하세요. 두 서비스 모두 마스터에 등록되며, 애플리케이션 사용자 관리 API가 아닙니다.

## 추가 데몬 서비스 메서드 {#additional-daemon-service-methods}

| 서비스 | 공개 메서드 |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## 파일 워크스페이스 서비스 {#file-workspace-services}

| 파일 | 서비스 ID | 메서드 수 | 역할 제한 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 활성 사람 세션 / 신뢰할 수 있는 로컬 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | 인증된 메시(mesh) 서비스 식별자 |

`OmnitronFiles`는 마스터 전용 관리자 API입니다: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. 각 호출은 사람(human) 권한을 재검증하며, 상태 변경 및 콘텐츠 읽기에는 감사 의도(audit intent)가 필요합니다.

`OmnitronFileNode`는 각 노드에서 실행되며, 인증된 컨트롤 플레인 서비스 피어(`service_role`) 전용으로 `invoke`(OS 접근, 비공개 스테이징 및 영속 쓰기 영수증을 위한 v1 타입 지정 파일 프로토콜)와 `confirmArchiveRetirement`(확인된 릴리스 승격 이후 정리된 전송 아카이브를 검증하는 슬레이브 전용 수신 측 통지)를 제공합니다. 이는 브라우저나 애플리케이션 RPC 프록시가 아닙니다. [파일 워크스페이스](./files.md)를 참고하세요.


`OmnitronProject`의 수신 측 중지(stop), 재개(resume), 라우팅 및 핸드오프 작업은 인증된 머신 자격 증명만 허용합니다.
`stopStack`과 `resumeInstalledStack`은 운영자를 대신하여 이러한 작업을 조정합니다.
노드는 효과를 적용하기 전에 소유권과 허용(admission) 여부를 검증합니다. 해당 작업의 영속 영수증은 전송 중단 이후에도 컨트롤러에서 조회할 수 있습니다.

`OmnitronProject`는 또한 여섯 개의 메서드(`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`)를 통해 검토된 추가형(additive) PostgreSQL 마이그레이션을 조정하며, 라이터 펜싱(writer fencing)과 영속 결과 저장을 수신 측의 독립적인 로컬 Unix 소켓 `OmnitronPreservedDataOwner` 서비스(`@omnitron-dev/omnitron/recovery-review`의 `serveMigrationDataOwner`)에 위임합니다. 추가로 `OmnitronFlows`는 `OmnitronAlerts.markNotificationsRead`와 함께 `markNotificationsRead`(및 `notifications`의 `inboxFor`)를 제공하여 Netron(`daemon.inbox_changed`)을 통해 비공개 수신함 읽음 영수증을 동기화합니다. `OmnitronInfra`의 컨테이너 변경 작업은 `ManagedContainerTarget`(`expectedContainerId`)을 받아 오래된(stale) 작업이 재생성된 컨테이너에 작용하지 않도록 합니다. [검토된 추가형 PostgreSQL 마이그레이션](./migrations.md#reviewed-additive-postgres-migrations)을 참고하세요.

## 참고 항목 {#see-also}

- [데몬](./daemon.md) — `OmnitronDaemon` 서비스 및 인증 모델
- [아키텍처](./architecture.md) — 이러한 서비스들이 위치하는 곳
- [CLI](./cli.md) — 대부분의 명령이 여기의 메서드 하나에 직접 매핑됩니다
- [Console](./console.md) — 웹 앱에서도 동일한 서비스를 사용합니다
