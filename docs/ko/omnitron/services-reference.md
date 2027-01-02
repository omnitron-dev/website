---
sidebar_position: 6
id: "ko/omnitron/services-reference"
slug: "/ko/docs/omnitron/services-reference"
title: "서비스 레퍼런스"
description: "데몬이 노출하는 모든 RPC 서비스의 이름, 메서드, 역할을 정리한 문서입니다."
locale: "ko"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# 서비스 레퍼런스 {#services-reference}

아래에서 [인덱싱된 소스](../reference/api-index.mdx)의 서비스 ID와 공개 메서드 수를 확인할 수 있습니다. 클라이언트가 호출할 수 있는 메서드는 역할, 전송 제한 및 활성화된 모듈에 따라 결정됩니다. 로컬 관리자와 등록된 피어는 플로우 전송을 검토할 때 서로 다른 서비스를 사용합니다. [데몬 인증](./daemon.md#auth-flow)

웹사이트 리포지토리 루트에서 샘플 경로를 별도로 확보한 Omni 소스 체크아웃 경로로 바꿔 이 페이지를 다시 검증할 수 있습니다:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

이 검사는 데몬과 임포트된 Titan 헬스 서비스에서 각 서비스 클래스와 해당 클래스의 `@Public` 메서드를 읽은 다음 표와 비교합니다. [소스 체크아웃 안내](../community/contributing.md#work-on-the-documentation)를 참고하세요.

## 빠른 색인 {#quick-index}

| 파일 | 서비스 ID (Netron) | 메서드 수 | 역할 제한 (일반적) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 컨트롤 플레인 읽기(상태); 로컬 Unix 관리자(제어 주소 및 Console 게시) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | 뷰어(유효 권한) + 관리자(계정) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | 관리자 + 활성 사용자 세션 / 신뢰할 수 있는 로컬 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | 뷰어(조회 + 본인 읽음 확인) + 운영자(변경) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | 관리자 |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 혼합 (익명 허용 5개; 인증 필요 2개) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | 뷰어(조회) + 관리자(변경) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | 뷰어(이력) + 운영자(배포/롤백) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | 뷰어 |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | 뷰어(구독, 구독 해제, 통계) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | 뷰어 조회, 운영자 인벤토리 및 배치 보류(`drainNode`/`resumeNode`), 관리자 오프라인 해제 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | 운영자는 그래프를 미리 보고 룸 제안을 제출합니다. 관리자는 활성화, 전달 및 읽음 확인을 관리합니다. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 관리자가 수신 컨트롤러의 영수증을 준비, 초대, 철회, 전달 및 확인합니다. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 피어 프로브 및 영수증을 위한 등록된 서비스 ID 및 전송 승인. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | 뷰어 |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | 뷰어 인벤토리 및 스토리지 관찰, 운영자 컨테이너 제어, 컨트롤 플레인 스토리지 승인, 제한된 호스트 및 게이트웨이 작업 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | 관리자 |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 로그 쿼리 및 통계는 뷰어, `readLocalLaunchLogs`는 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | 뷰어 인벤토리, 운영자 번들 작업, 관리자 복구, 훈련, 시스템 전환 및 Linux user-manager 쌍 업데이트 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 각 작업은 등록된 ID, 서명 또는 세리머니별 증명을 확인합니다. [소유자 복구](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | 관리자 + 활성 사용자 세션 / 신뢰할 수 있는 로컬 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | 뷰어 조회 및 중지 검토; 운영자 라이프사이클, 시작 검토 및 릴리스 확인; 관리자는 등록, 호스트/마이그레이션/배치 검토, 로컬 게이트웨이 리로드, 준비된 릴리스 마이그레이션, 검토된 추가 PostgreSQL 마이그레이션 및 머신 자격 증명 수신자 프로토콜 관리 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | 뷰어 인벤토리, 운영자 테스트 미리보기, 로그, 빌드 및 증명, 관리자 정리(pruning) 및 재정의 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 프라이빗 로컬 Unix 소켓을 통한 인스턴스 관리자. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | 운영자 룸 작업, 턴 범위(turn-scoped) 도구 및 로컬로 연결된 어댑터. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | 관리자 |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 컨트롤 플레인 조회, 제한된 복구 및 머신 전용 훈련 작업 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | 뷰어 |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | 뷰어(조회); 운영자/관리자(수집) |

클러스터 참여 기능은 컨트롤러, 워커 및 독립형 데몬에 노출됩니다:

| 파일 | 서비스 ID (Netron) | 메서드 수 | 역할 제한 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 인증된 조회 및 관리자 스텝다운(step-down) |

여기에 핵심 슈퍼바이저가 포함됩니다:

| 파일 | 서비스 ID | 메서드 수 | 역할 제한 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 혼합 — [데몬](./daemon.md#rpc-surface--omnitrondaemon-service) 참고 |

데몬은 역할로 보호되는 메트릭 파사드를 노출하며 Titan 헬스 서비스를 임포트합니다:

| 파일 | 서비스 ID | 메서드 수 | 역할 제한 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | 뷰어/컨트롤 플레인 조회(`getStorageStatus` 포함); 운영자/컨트롤 플레인 `flush`; 관리자 `cleanup` 및 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 공개 `live` 및 `ready`, 상세 메서드 5개는 컨트롤 플레인 읽기 권한 필요 |

`OmnitronMetrics`는 모든 메서드에 대해 권한 부여가 필요합니다. 특정 데몬이 인증되지 않은 연결에 어떤 진단 메서드를 노출하는지 확인하려면 `omnitron doctor`를 사용하세요. 관찰된 노출 상태는 `auth.anonymous-surface`로 보고됩니다.

## 명명 규칙 {#naming-convention}

대부분의 서비스 ID는 버전 접미사 없이 `Omnitron<Subsystem>` 파스칼 케이스(PascalCase) 형식을 따릅니다. `Health@1.0.0`은 예외이며, 이름이 변경되지 않습니다. 이 ID는 해당 모듈을 임포트하는 모든 애플리케이션을 위해 `@omnitron-dev/titan-health`가 선언한 Netron 고유의 버전 지정 형식이므로 Omnitron 측에서 임의로 변경할 수 없습니다. 접미사를 포함하여 조회하세요.

## `availableServices` 목록의 의미 {#what-availableservices-lists}

`query_interface`가 실패하면 데몬은 현재 보유한 서비스 ID 목록을 로그에 기록합니다. 이 목록은 이 페이지에서 다루는 서비스의 **상위 집합(superset)**입니다. 관리되는 애플리케이션들이 자체 서비스를 동일한 Netron 레지스트리에 등록하기 때문입니다. 예를 들어 애플리케이션은 데몬의 기본 서비스와 함께 `TransformWorker`를 등록할 수 있습니다. 따라서 해당 목록에 이름이 있다고 해서 데몬 서비스라는 증거는 아니며, 이 페이지에 해당 이름이 없다고 해서 문서가 누락된 것도 아닙니다.

Netron의 표준 인터페이스 메커니즘을 통해 서비스를 조회하세요:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI와 웹 앱도 내부적으로 이와 동일한 방식을 사용합니다. 데몬 서비스용 타입이 지정된(typed) 클라이언트 인터페이스는 `@omnitron-dev/omnitron/dto/services`에서 배포되며(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService` 등 포함), 전용 로컬 Unix 소켓에서 동작하는 비공개 내부 데몬/가디언 IPC 서비스(`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`)는 공개 데몬 버스에 노출되지 않습니다.

## 서비스별 요약 {#per-service-summary}

각 하위 섹션에는 직접 호출할 수 있는 메서드가 나열되어 있습니다. 전체 매개변수 및 반환 타입은 `src/services/<name>.rpc-service.ts`와 해당 파일이 임포트하는 `src/shared/dto/` 타입을 참조하시기 바랍니다.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

운영자가 정의한 임계값(메트릭이 특정 값을 초과하거나 앱이 N회 비정상 종료된 경우 등)에 대한 알림 규칙 및 전달을 관리합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `getRules()` | 모든 알림 규칙 조회 |
| `createRule(...)` | 새 규칙 정의 |
| `updateRule({id, expectedRevision?, ...})` | 규칙 패치(선택적 `expectedRevision`으로 동시 편집 방지) |
| `deleteRule({id, expectedRevision?})` | 규칙 제거(선택적 `expectedRevision`을 포함한 `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | 발생한 알림 이벤트 조회 |
| `acknowledgeAlert({alertId})` | 확인됨으로 표시(확인자는 인증된 세션에서 파생됨) |
| `getActiveAlerts({limit?, inboxFor?})` | 현재 발생 중이며 해결되지 않은 알림 조회(사용자별 읽음 상태를 투영하려면 `inboxFor` 전달) |
| `markNotificationsRead({inboxFor, ids})` | 사용자별 알림 수신함 읽음 확인 영구 저장(`viewer` 이상) |
| `getSummary()` | 집계 수 조회(열림 / 확인됨 / 해결됨) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

사용자 인증, 세션 관리 및 JWT 발급을 담당합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `signIn(credentials)` | 세션 시작; JWT + 세션 ID 반환 |
| `validateToken({token})` | JWT 검증; 클레임 반환 |
| `validateSession({sessionId})` | 세션 ID 검증 |
| `refreshSession({sessionId})` | 세션 만료 시간 갱신 |
| `signOut({sessionId})` | 세션 종료 |
| `getActiveSessions()` | 호출자 본인의 활성 세션 목록 조회 |
| `changePassword({oldPassword, newPassword})` | 셀프 서비스 비밀번호 변경 |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, `signOut`은 모두 `allowAnonymous`입니다(세션 ID 또는 토큰이 자격 증명으로 사용됩니다). `getActiveSessions`와 `changePassword`는 `@Public({ auth: true })`로, 관리자 권한이 필요하지 않으며 인증된 모든 호출자가 자신의 ID를 대상으로 호출할 수 있습니다.

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

데이터베이스 백업, 복원 및 스케줄링을 담당합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 단일 데이터베이스의 일회성 백업 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 단일 스택의 `storage-objects`(명시적 버킷) 또는 `tor-keys` 캡처 |
| `createAllBackups(...)` | 등록된 모든 데이터베이스 백업 |
| `createFullBackup(...)` | 데이터베이스 외 상태를 포함한 전체 백업 |
| `listBackups({database?})` | 사용 가능한 백업 목록 조회 |
| `restoreBackup({backupId, operationId?})` | 백업으로부터 복원 |
| `deleteBackup({backupId})` | 백업 파일 삭제 |
| `setSchedule({database, cron})` | 반복 백업 스케줄 구성 |
| `getSchedule({database})` | 현재 스케줄 조회 |
| `listSchedules()` | 구성된 모든 스케줄 조회 |
| `getBackupStatus()` | 유효 데이터베이스 전송 예산, 스케줄 결과, 다음 실행 및 스택 커버리지 조회 |
| `removeSchedule({database})` | 스케줄 제거 |
| `listOperations()` | 검토된 알 수 없는(unknown) 백업을 포함한 대기 중인 백업 및 복원 영수증 조회 |
| `getOperation({id})` | 보존된 작업 영수증 조회(없을 경우 `null`) |
| `cancelOperation({id, revision})` | 검토된 정확한 작업 리비전에 대한 취소 요청 |
| `reconcileOperation({id, revision})` | 백엔드 소유권이 상실된 후 보존된 실행 증거 검사; 작업 재실행 금지 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 알 수 없는(unknown) 결과와 복원 제한을 유지하면서 새 백업을 허용하는 관리자 결정 기록(0.4.13부터 사용 가능) |

`omnitron backup` 명령으로 제어됩니다. 읽기 작업(`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`)은 `viewer` 권한이 필요하며, 모든 변경 작업은 `admin` 권한을 요구합니다.

작업 ID는 단일 시도를 식별하며, 동일한 ID를 재사용해도 백업이나 복원이 다시 실행되지 않습니다. 취소 또는 조정(reconciliation) 전에 최신 영수증을 먼저 읽어야 합니다. 리비전이 변경된 경우 요청이 거부됩니다. 취소는 완료가 확인되지 않은 상태에서 `cancelling` 또는 `unknown`을 반환할 수 있으며, 복원에 의해 이미 적용된 데이터베이스 쓰기 작업을 되돌리지 않습니다. 조정은 기록된 실행 리소스를 관찰할 뿐이며, 프로세스가 없다는 사실만으로 성공을 추론하거나 확인되지 않은 작업을 재실행할 수 없습니다. 관리자 검토는 인증된 행위자와 정확한 리비전을 기록할 뿐, 아카이브를 인증하거나 실행기(executor)를 중지하지 않습니다. 온라인/오프라인 허용 기준과 호환 런타임 요구 사항은 [알 수 없는 백업 검토](./cli.md#backup-unknown-review)를 참조하십시오.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

레거시 앱별 작업 기록에 대한 호환성 접근을 제공합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 거부됨: 릴리스/스택 배포 워크플로 사용 필요 |
| `rollback({app, deployedBy?})` | 변경 전 거부됨; 스택 워크플로를 통해 이전 릴리스 선택 |
| `getHistory({app?, limit?})` | 보존된 레거시 작업 기록; 레이블은 아티팩트 증거가 아님 |
| `listDeployableApps()` | 빈 목록: 앱별 아티팩트 실행기가 설치되어 있지 않음 |

과거 전략 레이블은 구현된 롤아웃의 증거가 아니라 기록된 요청으로만 보존됩니다.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker 및 SSH 전반에서 Omnitron이 관리하는 대상을 검색합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `discoverContainers()` | 로컬 Docker 스캔 |
| `discoverNodes({hosts})` | 지정된 호스트 SSH 스캔 |
| `scanAll()` | 통합 스캔 |

`omnitron discover`에서 사용됩니다.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron 기반의 프로세스 간 이벤트 버스입니다. 웹 앱은 실시간 UI 업데이트를 위해 이 버스를 구독합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `subscribe({channels, ...})` | 구독자 등록; `subscriberId` 반환 |
| `unsubscribe()` | 호출 중인 연결이 소유한 구독 해제 |
| `getStats()` | 구독자 수 조회 |

세 메서드 모두 뷰어(viewer)의 호출을 허용합니다. 이벤트 발행은 데몬 내부에서 이루어집니다.

타입이 지정된 채널 상수와 이벤트 페이로드는 `@omnitron-dev/omnitron/dto/events`에서 내보내집니다(`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` 포함 — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, 그리고 `DaemonEvent<T>` 및 `EventChannel` 타입):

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

노드 등록, 드레인(drain), 역할 설정 등 노드 간 플릿(fleet) 작업을 처리합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `listNodes()` | 등록된 모든 노드 조회 |
| `getNode({nodeId})` | 단일 노드 검사 |
| `getSummary()` | 전체 상태 / 수 집계 조회 |
| `registerNode(registration)` | 플릿에 노드 추가 |
| `removeNode({nodeId})` | 노드 제거 |
| `setRole({nodeId, role})` | 노드 승격 / 강등 |
| `drainNode({nodeId})` | 엔드포인트 배치 보류 설정(`{ success, drainRevision }`); 실행 중인 프로세스는 유지됨 |
| `resumeNode({nodeId, drainRevision})` | 노드에 최신 하트비트(`<= 30s`)와 일치하는 `drainRevision`이 있을 때 배치 보류 해제(`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | 오프라인 노드의 배치 보류를 해제하고 오프라인으로 표시(`admin`) |

읽기 작업(`listNodes`, `getNode`, `getSummary`)은 `viewer` 권한이 필요하며, 인벤토리 업데이트 및 배치 보류(`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)는 `operator` 권한이 필요합니다. `releaseOfflineNode`는 `admin` 권한을 요구합니다. 스케줄러는 자체 등록 정보에 대해 로컬 활성 상태(liveness)를 기록합니다.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

능동 상태 프로브(health probe)로, 요청 시 HTTP / TCP / DB 검사를 실행합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `checkApp({appName, port?})` | 단일 앱 프로브 |
| `checkApps()` | 모든 앱 프로브 |
| `checkInfrastructure()` | Postgres / Redis 등 인프라 프로브 |
| `checkAll()` | 전체 플랫폼 상태 보고서 조회 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

프로비저닝된 인프라 인벤토리, 컨테이너 제어 및 호스트 소유 인그레스(ingress)를 관리합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `getState()` | 전체 인프라 상태(컨테이너, 환경 변수, 네트워크) 조회 |
| `listContainers({owner?}?)` | 관리되는 모든 컨테이너 조회(선택적 `owner` 필터 지원) |
| `getConnectionInfo({service, project?, stack?})` | 논리적 서비스에 대해 확인된 호스트 / 포트 / 자격 증명 조회 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 단일 컨테이너의 로그 끝부분 조회 |
| `startContainer({container, expectedContainerId?})` | 관리되는 컨테이너 시작(`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | 관리되는 컨테이너 중지(`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | 관리되는 컨테이너 제거(`ManagedContainerTarget`) |
| `reviewStack` | 기존 스택 인프라를 조정(reconcile)하지 않고 보존 여부를 검사 |
| `provisionStack` / `inspectHostServices` | 실행 중인 호스트에서 인프라 조정(reconcile) 또는 검사 |
| `observeHostStartup` | 명령줄, 로그 또는 자격 증명을 읽지 않고 선택된 호스트 유닛 폴링 |
| `selectGatewayModule` | 수신자 중지(recipient stop) 상태에서 보존된 게이트웨이의 검토된 Lua 모듈을 검증하고 선택 |
| `configureHostIngress` / `getHostIngress` | 인그레스 소유권 구성 또는 구성/관찰된 상태 조회 |
| `checkHostIngress` / `validateHostIngress` | 제안된 변경 사항 검사 및 게시 입력값 유효성 검증 |
| `applyHostIngress` / `removeHostIngress` | 세대(generation) 검사와 함께 소유자의 인그레스 게시 또는 제거 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 예상 세대(expected generation)를 사용하여 소유자 복원 또는 인수(takeover) 롤백 |
| `recoverHostIngress` | 중단된 인그레스 게시 복구 |
| `observeStorage` / `storageActivity` | 로컬 스토리지 여유 공간, 마운트 제한(`readyDecline?`) 및 활성/일시 중지된 스토리지 배치 예약 조회(`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 제한된 컨트롤러 스토리지 배치 티켓 검사, 예약, 제출 및 정산(`CONTROL_PLANE_ROLES`); `observedSettlement: true`, `jobVersion` / `withdrawalDigest` 바인딩(`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), 쓰기 후 최신 `settleStorage({ ticket, outcome, snapshot?, recovery? })`, 그리고 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`를 통한 미청구 철회(unclaimed withdrawal) 지원 |

뷰어(viewer)는 인벤토리와 로그를 읽을 수 있습니다. 컨테이너를 시작, 중지 및 제거하려면 운영자(operator) 또는 관리자(administrator) 권한이 필요합니다. 연결 세부 정보, 프로비저닝, 호스트 검사 및 게이트웨이 선택은 운영자, 관리자 및 인증된 머신의 호출을 허용합니다. 인그레스 구성, 인수 롤백 및 복구에는 `admin` 또는 `service_role` 권한이 필요합니다. 서비스 자격 증명은 해당 자격 증명을 허용하는 메서드에 대한 접근 권한만 부여합니다.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 통합 기능입니다.

| 메서드 | 동작 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 파드(Pod) 목록 조회 |
| `getPod({name, namespace?})` | 단일 파드 조회 |
| `deletePod({name, namespace?})` | 파드 삭제 |
| `getPodLogs({name, namespace?, tail?})` | 최신 로그 조회(tail) |
| `listDeployments({namespace?})` | 디플로이먼트(Deployment) 목록 조회 |
| `scaleDeployment({name, replicas, namespace?})` | 스케일 조정 |
| `restartDeployment({name, namespace?})` | 롤링 재시작 |
| `listServices({namespace?})` | 서비스(Service) 목록 조회 |
| `execInPod({pod, command, namespace?})` | 파드 내에서 명령 실행 |

`omnitron k8s ...`에 의해 실행됩니다. 모든 메서드에는 `admin` 권한이 필요합니다.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

로그 쿼리 및 스트리밍을 제공합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 로그 필터링 |
| `getLogStats()` | 앱별 로그 크기 및 로테이션 통계 조회 |
| `getIngestionStats()` | 수집/폐기 총합 및 버퍼 깊이 조회 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 최근 `tail`개 항목을 오래된 순으로 반환(기본값 100) |
| `readLocalLaunchLogs({handles, ...})` | 확인된 핸들과 실행 기간에 해당하는 수신자 로컬 `logs` 데이터베이스 행(`nodeId IS NULL`)을 페이지 단위로 조회(`service_role`) |

`omnitron logs`는 `queryLogs` 또는 `streamLogs`를 호출합니다. 전체 텍스트 필터 파라미터는 `grep`이 아니라 `search`이며, `streamLogs`는 폴링(poll) 방식으로 동작합니다. 즉, 현재 시점까지의 한 페이지를 반환하며 구독(subscription) 연결을 열어 둔 채 유지하지 않습니다.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

등록된 머신의 상태를 확인하거나, 상태 이력을 점검하거나, 소프트웨어를 관리할 때 `OmnitronNodes`를 사용합니다. 작업 순서는 [Linux 배포 및 복구](./cluster.md#linux-system-delivery)를 참고하십시오.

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
| 시스템 배포 및 활성화 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| 사용자 관리자 페어 업데이트 (admin) | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| 업그레이드 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 관리형 백엔드 롤아웃 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (`KernelRolloutTarget`에서 `preflightSelectionRevision`을 노출) |

웹 앱이 녹색/노란색/빨간색 가용성 막대를 그리는 데 사용하는 업타임 바(uptime-bar) 기능을 포함합니다.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI 및 로컬 MCP가 공유하는 Xec 및 셸 자동화 서비스입니다. Omnitron 0.4.13부터 `prepareRun`, `startRun`, `resumeRun`, `reconcileRun`과 호출자가 생성하는 안정적인 실행 ID(run ID)는 하나의 내구성 있는 실행 계약을 공유합니다. 모든 메서드에는 `admin` 권한이 필요하며, 사용자 세션은 서비스 경계에서 재검증됩니다. 변경 작업(mutation)은 적용되기 전에 반드시 감사 의도(audit intent)를 기록해야 합니다.

| 메서드 | 동작 |
| ------ | ------ |
| `createPipeline(definition)` | 파이프라인 정의 |
| `updatePipeline({id, definition, expectedRevision})` | ID와 실행 이력을 유지하면서 검토된 정의를 조건부로 교체 |
| `getPipeline({id, workspace?})` | 단일 파이프라인, 리비전 및 조건부 업데이트 가능 여부 조회 |
| `listPipelines(query?)` | 등록된 정의 목록 조회(선택적 페이지네이션/필터 쿼리 지원) |
| `listWorkspace({project, stack?, limit?})` | 선택한 워크스페이스의 정의 및 과거 실행 요약을 반환합니다. 정의는 현재 대상을 사용하고, 실행은 수락(admission) 시점에 기록된 대상을 사용합니다. |
| `deletePipeline({id})` | 파이프라인 삭제 |
| `prepareRun({runId, id, expectedRevision, params?})` | 실행하지 않고 안정적인 요청만 영속화 |
| `startRun({runId, expectedDigest, params?})` | 검토된 요청을 한 번만 점유(claim)하거나 기존 영수증(receipt)을 복구 |
| `resumeRun({runId, expectedDigest, params?})` | 완료된 작업을 유지하고 불확실한 부수 효과를 차단하면서 검토된 체크포인트를 이어서 실행 |
| `reconcileRun({runId})` | 디스패치 없이 원격 실행 영수증을 검사하여 대상 수렴 상태 또는 알 수 없는 결과 상태를 유지 |
| `executePipeline({runId, id, expectedRevision, params?})` | 동일한 안정적 run-ID 계약을 통해 준비 및 시작을 함께 수행 |
| `cancelRun({runId})` | 취소를 요청하고 소유된 실행의 종료를 대기 |
| `getRunStatus({runId})` | 제한된 단계별 출력 및 진단 정보를 포함한 단일 실행 상태 조회 |
| `listRuns({pipelineId?, limit?})` | 제한된 이력 요약 목록 조회(단계 출력 및 파라미터 제외) |
| `inspectPhysicalRestore({project, stack, ...})` | 물리적 PostgreSQL 복원 리허설 및 기록된 증적 검사 |

실행 제한, 리비전 검토, 취소 및 장애 복구에 대해서는 [Xec 자동화](./automation.md)를 참고하십시오. `kind: "release"` 단계는 등록된 프로젝트, 스택, 앱, 프로듀서 아티팩트 식별자 및 패키지 기준 상대 경로로 컴파일된 엔트리를 포함하는 `PipelineReleaseTarget`을 전달합니다. 실행 파일은 검증된 상주 소유자(resident owner)가 제공합니다. 시도별 `PipelineReleaseExecution` 레코드는 관측된 설치 및 소유자 증적을 저장된 정의와 분리하여 보관합니다. 자세한 내용은 [고정된 릴리스 단계](./automation.md#execute-a-pinned-release)를 참고하십시오. 자식 프로세스는 신뢰할 수 없는 에이전트 코드를 위한 샌드박스가 아닙니다.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })`는 관리자 전용입니다. 제한된 자식 프로세스에서 부트스트랩 선언을 캡처하고 마지막으로 성공한 스냅샷을 영구 저장합니다. `refreshed`와 애플리케이션별 `failures`를 반환하며, 실패 시 이전 메타데이터를 유지합니다. 뷰어의 `getTopology` 및 `getTopologyWorkspace`는 부트스트랩 코드를 가져오지(import) 않고 선언 출처, 캡처 시각 및 커버리지 경고를 보고합니다. [선언 커버리지](./topology.md#declaration-coverage)를 참조하십시오.

`inspectInstalledArtifacts({ project, stack })`는 명시적인 뷰어 작업입니다. 보존된 아카이브 해시와 바이트 수를 릴리스 카탈로그와 비교하여 수정된 설치 진입점과 프레임워크 빌드 메타데이터를 보고하며, 실행 영수증을 생성하지 않습니다. 노드 측 대응 메서드인 `OmnitronDaemon.inspectInstalledArtifacts({ names })`는 정규 소유자 인벤토리 키를 수락하고 사용자 읽기 권한과 인증된 클러스터 서비스 ID를 허용합니다. 두 작업 모두 읽기 전용이고 범위가 제한되어 있으며 상태 폴링에서 제외됩니다. [릴리스 증거](./releases.md#understand-what-is-built-and-what-is-running)를 참조하십시오.

`diagnoseStack({ project, stack })`는 뷰어 작업입니다. 프로비저닝하거나 애플리케이션 부트스트랩을 가져오지 않고 타임스탬프가 찍힌 사전 조건 검사, 계획된 변경 사항 및 명시적인 미검증 커버리지를 반환합니다. 가져온(imported) 구성 이름은 Start와 동일한 런타임 범위로 해석되며, 보고서는 공개 프로젝트 및 스택 이름을 유지합니다. 동시 읽기 요청은 진행 중인 검사를 공유합니다. [시작 전 준비 상태](./console.md#stacks)를 참조하십시오.

프로젝트 및 스택 레지스트리는 릴리스 검사, 계정 작업, 인프라 소유권 및 노드별 수명 주기 영수증을 노출합니다.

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

`reviewReleaseMigrations`와 `migrateRelease`(관리자 전용)는 프로그램별 원장을 사용하여 보존된 PostgreSQL 바인딩에 대해 준비된 로컬 릴리스 마이그레이션을 검토하고 실행합니다(`reviewStackMigrations`/`migrateStack`/`getStackMigration`에서는 거부됨). `dispatchReviewedRelease`(관리자 전용)는 재개 가능한 릴리스 디스패치를 위해 일회용 컨트롤러 시도 카운터를 바인딩하며, `checkRelease`/`deployReviewedRelease`는 `infrastructure: 'preserve'` 조건에서 `applicationChange`(`{ add }` 또는 `{ returnOf }`)를 수락하고, `stackMaintenance`는 추가로 `userHold`를 포함한 검토된 사용자 쌍 유지 관리 작업 `'review' | 'hold' | 'verify' | 'release'`를 지원합니다(`UserMaintenanceReceipt` 및 `holdReview` 반환).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`는 관리자 전용입니다. `review`가 없으면 마운트된 체크아웃과 보존된 컨테이너(`operation: 'reload'` 또는 `'adopt'`)를 기준으로 두 개의 서로 다른 40자 Git 커밋 사이의 단일 `lua/*.lua` 변경 사항에 대한 로컬 작업 트리 게이트웨이 다시 로드를 미리 봅니다. `retainedStop`(비활성화된 로컬 스택에서 현재 완료된 `--keep-infrastructure` 중지의 소문자 v4 UUID)을 전달하면 애플리케이션을 실행하지 않고 콜드 체크아웃 게이트웨이를 검토합니다(`savedStart: null`, `launch: 'separate-review-required'`). 반환된 64자 SHA-256 `review` 다이제스트를 전달하면 해당 전환을 정확히 적용하고, 로컬 경로, 파일 내용 또는 워커 관찰 결과를 기록하지 않으면서 `project.infrastructure.reload-gateway`(있는 경우 `retainedStop` 포함)를 감사합니다.

`reviewGatewayPreparation`과 `retryPublishedApplications`(둘 다 관리자 전용)는 직접 게이트웨이 업로드가 거부된 후 검토된 복구를 조율합니다. `reviewGatewayPreparation`은 호스트 리스(lease) 하에 설치된 두 애플리케이션 트리, 직접 선택기(direct selector), 서빙 세대(serving generation) 및 거부 증거를 모두 검증하고 `{ gatewayReview }`를 반환합니다. `gatewayReview`를 `retryPublishedApplications`에 전달하면 애플리케이션을 다시 설치하거나 선택기를 변경하거나 게이트웨이를 다시 로드하지 않고 정적 파일 전용 단일 재시도를 수행합니다.

`updateProject({ name, path })`는 프로젝트 이름, 등록 기록, 활성화된 스택 설정 및 워크스페이스 네임스페이스를 유지하면서 등록된 위치를 변경합니다. 디렉터리 기본 이름(basename)은 이름 변경 요청이 아닙니다. 프로젝트를 다른 릴리스 디렉터리로 이동하기 전에 실행 중이거나 시작 중인 스택을 중지하십시오. 다음 시작 시 새 경로에서 구성을 다시 로드합니다. 경로가 거부되면 등록 상태는 변경되지 않습니다. 업데이트에는 불변 릴리스 디렉터리를 사용하십시오. 그렇지 않으면 가변 `current` 심볼릭 링크로 인해 프로세스 정의와 설치된 패키지 ID가 불일치할 수 있습니다.

역할: 모든 읽기 작업(`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`)은 `viewer` 권한을 요구하며, `startStack`, `stopStack` 및 `resumeInstalledStack`은 `operator`, 프로젝트 CRUD(`addProject`, `updateProject`, `removeProject`) 및 스택 CRUD(`createStack`, `deleteStack`)는 `admin` 권한을 요구합니다. 대상 변경 작업(`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`)에도 `admin` 권한이 필요합니다. 이러한 작업은 실행 가능한 배포 구성이 아니라 대상 의도(target intent)를 영구 저장합니다. [워크스페이스 계약](./topology.md)을 참조하십시오.

`reviewStackStop({ project, stack, keepInfrastructure? })`와 `stopStack({ project, stack, review?, keepInfrastructure? })`는 동일한 엄격한 불리언 모드를 공유합니다. 생략하거나 `false`인 경우 애플리케이션이 중지된 후 스택의 컨테이너를 제거하며, `true`인 경우 컨테이너와 해당 소유권을 유지합니다. 문자열, 숫자 및 `null`은 유효하지 않습니다. 이 모드는 검토 다이제스트, 노드 계획 및 서명된 클러스터 허가증의 일부이므로 모드를 전환하면 검토가 무효화됩니다. 확인된 보존 영수증에는 `keepInfrastructure: true`, `keptContainers` 및 빈 `removedContainers` 목록이 기록됩니다. 공개 `stopOperation.keepInfrastructure`는 페이지 및 백엔드 다시 로드 전반에 걸쳐 선택된 모드를 유지합니다. 보존은 릴리스 선택을 유지하지만 전체 중지와 마찬가지로 자동 애플리케이션 시작을 비활성화합니다. 관리자 전용 실행 경로를 추가하거나 뷰어에게 변경 권한을 부여하지는 않습니다.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

암호화된 시크릿 CRUD입니다.

| 메서드 | 효과 |
| ------ | ------ |
| `get({key})` | 하나를 복호화하여 읽기 |
| `set({key, value})` | 암호화하여 저장 |
| `delete({key})` | 제거 |
| `list()` | 키 목록 조회(값 숨김) |
| `generate({key, bytes?, encoding?})` | 평문을 반환하지 않고 무작위 시크릿을 생성하여 저장 |
| `copy({from, to})` | 평문을 노출하지 않고 볼트 키 간에 시크릿 복사 |

항상 `admin` 역할로 제한됩니다.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

데몬 간 상태 동기화(서비스 간 통신, 클러스터 모드에서 사용)입니다.

| 메서드 | 효과 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 대기 중인 동기화 데이터 가져오기 |
| `issueAlertDrill()` | 인증된 컨트롤러를 위해 워커에 표시된 테스트 인시던트 대기열에 추가 |
| `inspectAlertDrill(ticket)` | 원래 티켓에 대한 워커 증거 읽기. 두 드릴 메서드 모두 `service_role`이 필요합니다. |
| `ackDrained({ids, receipt?})` | 호출자가 영구적으로 수신한 항목 확인 응답(acknowledge) |
| `getSyncStatus()` | 현재 동기화 상태 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 보존된 과거 지표의 제한된 페이지 읽기(관리자 또는 서비스 ID) |
| `acknowledgeReconciliation({proofs})` | 페이로드에 바인딩된 데이터베이스 증명을 기준으로 보존된 증거 정산(서비스 ID 전용) |

`drainBuffer` 및 `readUnverifiedMetrics`는 관리자와 인증된 머신을 수락합니다. `service_role`만 비워진(drained) 배치를 확인 응답하거나 과거 증거를 정산할 수 있습니다. 관리자는 컨트롤러의 `OmnitronNodes.reconcileNodeMetrics`를 통해 레코드를 검사하고 복구합니다. 검사가 기본 동작이며, 복구하려면 `restore: true`를 전달하십시오. 컨트롤러는 각 배치를 인증된 노드 연결에 바인딩합니다. 모든 Console 읽기 역할과 인증된 머신이 `getSyncStatus`를 호출할 수 있습니다.

프로덕션 복제는 마스터의 인증된 메시 연결을 사용하여 각 슬레이브에서 `drainBuffer` 배치를 가져옵니다. 마스터는 `ackDrained`를 호출하기 전에 배치를 수집(ingest)하며, 대기 중인 항목은 확인 응답될 때까지 재시도가 가능한 상태로 남습니다. 거부된 항목은 대기 상태로 유지됩니다. 영구적으로 폐기된 항목은 오류로 로깅되고 명시적으로 확인 응답됩니다.

복제를 진단할 때는 대기 중인 항목, 마지막 확인 응답, 노드 연결 가능성 및 메시 로그를 검사하십시오. 읽을 수 없는 값은 빈 백로그가 아니라 알 수 없음(unknown) 상태를 의미합니다.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

호스트 인벤토리입니다.

| 메서드 | 효과 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | 호스트 CPU, 메모리, 마운트, 외부 인터페이스, 컨테이너 및 실행 중인 데몬 정보입니다. 캐시된 스냅샷이 오래된 경우 최신(fresh) 읽기는 하나의 공유 수집이 완료될 때까지 대기합니다. 경량 `DiskSnapshot`을 얻으려면 `{ fresh: true, section: 'disks' }`를 전달하십시오. |

웹 앱은 호스트 정보 카드에 이를 사용합니다.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 메서드 | 역할 | 동작 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 마스터의 인가된 리더(reader) 및 머신 피어를 위한 릴레이 통계 |
| `previewReset({ scope })` | `admin` | 영향받는 테이블 크기를 미리 보고(`TelemetryResetPreview`) 2분 동안 유효한 1회용 검토 UUID 발급 |
| `resetHistory({ scope, review })` | `admin` | 바인딩된 검토를 검증하고 선택한 테이블을 truncate한 뒤 `telemetry.reset` 감사 영수증을 단일 트랜잭션으로 커밋(`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | 확인 응답이 유실된 경우 커밋된 `TelemetryResetResult`(또는 `null`) 조회 |

워커는 로그 및 메트릭 복제에 인증된 `OmnitronSync` 프로토콜을 사용하며, 컨트롤러는 커밋된 데이터를 확인 응답(acknowledge)합니다([복제 증적](./cluster.md) 참조).

초기화 작업에는 감사 저장소가 활성화된 PostgreSQL 컨트롤러가 필요합니다(워커/슬레이브 및 SQLite 전용 데몬은 이를 거부합니다). 각 검토(review)는 호출자의 `userId`, `sessionId`, `scope`(`'metrics' | 'logs' | 'both'`), 그리고 데이터베이스/테이블 식별자(`oid` 및 `pg_relation_filenode`)에 바인딩되며, 120초 후 만료되고 데이터베이스 실행이 시작되기 전에 소모됩니다.

공유 DTO와 런타임 타입 가드는 `@omnitron-dev/omnitron/dto/services`에서 내보내집니다: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` 및 `isTelemetryResetResult`. [`omnitron telemetry reset`](./cli.md#telemetry-reset) 및 [텔레메트리 이력 초기화](./observability.md#resetting-telemetry-history)를 참조하세요.

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

컨트롤러, 워커 및 독립형 데몬이 참여 상태를 보고합니다. 등록된 컨트롤러는 추가로 자신의 PostgreSQL 리스(lease)를 보고합니다.

| 메서드 | 동작 |
| --- | --- |
| `getClusterState()` | 권한, 사유, 지속 에포크(durable epoch), 리스 최신성, 관측된 리더 및 피어 수 |
| `stepDown()` | 로컬에서 강등하고 이 컨트롤러의 에포크를 해제 |
| `isLeader()` | 이 노드가 확정된 유효 리스를 보유하고 있는지 여부 |

모든 읽기 작업에는 viewer/operator/admin 또는 컨트롤 플레인 서비스 신원이 필요합니다. 강등(step-down)에는 관리자 권한이 필요합니다. 기존의 익명 투표 및 하트비트 메서드는 제거되었습니다. 리스 관측은 원격 효과에 대한 펜스(fence)가 아닙니다. [클러스터 조정](./cluster.md)을 참조하세요.

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

분산 트레이스 수집 + 조회입니다.

| 메서드 | 동작 |
| ------ | ------ |
| `ingestSpan(span)` | 단일 스팬 전송 |
| `ingestBatch({spans})` | 여러 스팬 일괄 전송 |
| `getTrace({traceId})` | 단일 트레이스 조회 |
| `queryTraces(filter)` | 서비스 / 작업 / 지속 시간 / 태그 / 시간 범위별 필터링 |
| `getServiceMap()` | 파생된 서비스 호출 토폴로지 |

## 인증 역할 요약 {#auth-role-recap}

| 역할 | 구성원 | 일반적 권한 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | 읽기 전용 조회 |
| `operator` | `operator`, `admin` | 수명 주기 + 스케일링 |
| `admin` | `admin` 전용 | 임의 실행, 자동화, SSH, 종료, 시크릿, 역할 변경 |
| anonymous | 소켓 접근 권한이 있는 누구나 | `ping` 및 공개 로그인/세션 엔드포인트 |

동일한 서비스 내의 메서드라도 역할이 다를 수 있습니다:
- `OmnitronAuth.signIn`은 익명(anonymous)이며, `OmnitronAuth.getActiveSessions`는 인증된 모든 호출자(`@Public({ auth: true })`)가 필요하지만 호출자 본인의 신원에 대해 동작하므로 관리자 전용으로 제한되지 않습니다.
- `OmnitronProject.listProjects`는 viewer 권한이고, `OmnitronProject.startStack`은 operator 권한이며, `OmnitronProject.deleteStack`은 admin 권한입니다.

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

URL(`tcp://server:9700`)을 바꾸면 원격 데몬에서도 동일한 코드가 동작합니다. `@omnitron-dev/omnitron/dto/services`는 또한 `isLostRpcAcknowledgement`(모호한 전송 유실과 확정된 RPC 거부를 구분), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` 및 `projectStarterOptions`를 포함한 공유 컨트롤 플레인 헬퍼를 내보냅니다.

### 요청 전용 부트스트랩 선언 — `defineRequestOnly` {#define-request-only}

봉인된(sealed) 부트스트랩 아티팩트가 명시적 검증 전까지 부수 효과를 일으키는 백그라운드 태스크를 지연하면서 시프트된 포트 오프셋에서 요청을 수락해야 하는 경우, `@omnitron-dev/omnitron`의 `defineRequestOnly(input, spec)`(`RequestOnlyDefinition`, `RequestOnlySpec`)으로 해당 정의를 내보내세요. 이 함수는 리스너 포트나 노출된 토폴로지가 없는 백그라운드 전용 모듈을 필터링하고, `spec.portOffset`을 적용하며, 메타데이터 리더와 일반 프로세스 소유자가 지연된 워커를 실수로 시작하지 못하도록 수명 주기 훅을 봉인합니다.

## 안티패턴 {#anti-patterns}

- **RBAC 없이 공개 TCP 플레인에서 상태 변경 메서드를 호출하는 것.** Operator 수준 메서드는 앱 상태를 변경하므로 반드시 적절한 인증 뒤에만 노출해야 합니다.
- **RPC에서 오래 실행되는 호출을 유지하는 것.** 일부 메서드(배포, 백업 복원 등)는 수 분간 실행될 수 있으므로 장시간 유지되는 RPC보다 fire-and-forget 패턴(실행 시작 후 상태 폴링)을 사용하세요.
- **인증되지 않은 텔레메트리를 데몬으로 전송하는 것.** 관리되는 워커는 아웃박스(outbox)에 복제 항목을 보관합니다. 등록된 노드와 해당 노드의 영속화 영수증을 통해 전달 상태를 모니터링하세요.
- **`OmnitronSync`를 공개 API로 취급하는 것.** 이는 데몬 간 내부 배관(plumbing)입니다. 형태는 릴리스 간에 예고 없이 변경될 수 있습니다.

## 릴리스 및 감사 서비스 {#release-and-audit-services}

`OmnitronRelease`는 `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` 및 `deployments`를 제공합니다. 운영자는 빌드를 시작하기 전에 `previewTests`를 사용하여 요청된 프로젝트 리비전의 테스트 선택 항목을 미리 확인할 수 있습니다. `prune`(admin 전용)은 선택적 `project` 범위를 받으며, 감사 이력과 함께 활성 스택 선택 항목(`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` 및 워커 또는 컨슈머 증적)을 보호하고, 레거시 `apply: true`를 거부하며, 아티팩트를 삭제하기 전에 미리보기에서 반환된 64자리 16진수 `review` 다이제스트를 요구합니다. 빌드 실행 및 아티팩트 상태는 배포 이력과 분리되어 있습니다. 워크플로는 [릴리스 및 검증](./releases.md)을 참조하세요.

`OmnitronAudit`은 `available`과 `list`를 노출하며 둘 다 관리자로 제한됩니다. 빈 결과를 작업이 수행되지 않았다는 증거로 해석하기 전에 먼저 가용성(`available`)을 확인하세요. 감사 추적은 누가 컨트롤 플레인 변경을 요청했는지와 그 결과를 기록합니다.

## Console 관리 및 SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. 트랜잭션, 감사 및 철회에 대해서는 [Console 접근 제어](./access.md)를 참조하세요.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. 소유권, 호스트 검증 및 제한된 바이너리 I/O에 대해서는 [SSH 워크스페이스](./terminal.md)를 참조하세요. 두 서비스 모두 마스터에 등록되며 애플리케이션 사용자 관리 API가 아닙니다.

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 활성 사용자 세션 / 신뢰된 로컬 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 인증된 메시 서비스 신원 |

`OmnitronFiles`는 마스터 전용 관리자 API입니다: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. 각 호출은 사람의 권한을 재검증하며, 변경 및 콘텐츠 읽기에는 감사 의도(audit intent)가 필요합니다.

`OmnitronFileNode.invoke`는 각 노드에서 실행되며 인증된 컨트롤 플레인 서비스 피어에 대해서만 v1 타입드(typed) 파일 프로토콜을 수락합니다. OS 접근, 프라이빗 스테이징 및 영속 쓰기 영수증을 구현합니다. 이는 브라우저나 애플리케이션용 RPC 프록시가 아닙니다. [파일 워크스페이스](./files.md)를 참조하세요.


`OmnitronProject`의 수신 측 중지, 재개, 라우팅 및 핸드오프 작업은 인증된 머신 자격 증명만 수락합니다. `stopStack`과 `resumeInstalledStack`이 운영자를 대신하여 이를 조정합니다. 노드는 효과를 적용하기 전에 소유권과 인가(admission)를 검증합니다. 이들의 영속 영수증은 전송 중단 이후 컨트롤러에서 조회할 수 있습니다.

`OmnitronProject`는 또한 6개 메서드(`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`)를 통해 검토된 추가형(additive) PostgreSQL 마이그레이션을 조정하며, 라이터 펜싱(writer fencing)과 영속 결과 저장을 수신 측의 독립적인 로컬 Unix 소켓 서비스 `OmnitronPreservedDataOwner`(`@omnitron-dev/omnitron/recovery-review`의 `serveMigrationDataOwner`)에 위임합니다. 추가로 `OmnitronFlows`는 Netron(`daemon.inbox_changed`)을 통해 프라이빗 받은 편지함 읽음 영수증을 동기화하기 위해 `OmnitronAlerts.markNotificationsRead`와 함께 `markNotificationsRead`(및 `notifications`의 `inboxFor`)를 노출합니다. `OmnitronInfra`의 컨테이너 변경 작업은 오래된 작업이 재생성된 컨테이너에 적용되지 않도록 `ManagedContainerTarget`(`expectedContainerId`)을 받습니다. [검토된 추가형 PostgreSQL 마이그레이션](./migrations.md#reviewed-additive-postgres-migrations)을 참조하세요.

## 함께 보기 {#see-also}

- [데몬](./daemon.md) — `OmnitronDaemon` 서비스 + 인증 모델
- [아키텍처](./architecture.md) — 이 서비스들이 위치하는 곳
- [CLI](./cli.md) — 대부분의 명령이 여기의 메서드 하나에 직접 매핑됩니다
- [Console](./console.md) — 웹 앱이 동일한 서비스를 사용합니다
