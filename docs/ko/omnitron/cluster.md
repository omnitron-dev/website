---
sidebar_position: 9
id: "ko/omnitron/cluster"
slug: "/ko/docs/omnitron/cluster"
title: "클러스터 + 플릿"
description: "다중 노드 Omnitron — 리더 선출, 상태 복제, 플릿 운영."
locale: "ko"
canonicalId: "omnitron/cluster"
canonicalSha256: "791bfb0bd6b2294b"
---

# 클러스터 + 플릿 {#cluster-fleet}

둘 이상의 노드에서 Omnitron을 실행할 때는 두 가지 하위 시스템이 노드를 조정합니다. 바로 **클러스터**(리더 선출, 컨트롤 플레인 일관성)와 **플릿**(노드 인벤토리, 교차 노드 쿼리)입니다.

이 페이지에서는 두 시스템을 모두 다룹니다. 단일 노드 운영자는 건너뛰어도 됩니다. `cluster.enabled: true`를 설정하거나 플릿 노드를 등록하지 않으면 이 기능들은 실행되지 않습니다.

`apps/omnitron/src/cluster/` 및 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`를 기준으로 검증되었습니다.

owner, guardian, 노드 토폴로지 및 Console 용어를 시각적으로 먼저 살펴보려면 [아키텍처 가이드](./architecture.md)부터 시작하세요.

## 두 가지 역할, 두 개의 계층 {#two-roles-two-layers}

| 계층 | 개념 | 서비스 ID |
| ----- | ------- | ---------- |
| 클러스터 | 소규모 데몬 집합 간의 리더 / 팔로워 | `OmnitronCluster` |
| 플릿 | 노드 인벤토리, 교차 노드 플릿 작업 | `OmnitronFleet`, `OmnitronNodes` |
| 상태 동기화 | 데몬 간 배치 복제 | `OmnitronSync` |

`role: master`인 데몬이 컨트롤 플레인입니다. `role: slave`인 데몬은 자율적으로 실행되며 `OmnitronSync`를 통해 마스터로 역동기화합니다. 선택 사항인 클러스터 조정은 `OmnitronCluster`를 통해 현재 데이터베이스 임대(lease) 보유자를 관찰하며, 애플리케이션 소유권을 자동으로 이전하지는 않습니다.

## 상황에 따른 사용 기준 {#when-to-use-what}

| 구성 | 사용 방식 |
| ----- | --- |
| 단일 머신, HA 불필요 | 둘 다 사용 안 함 — 기본 `role: master`, 클러스터 없음 |
| 여러 머신, 리더 개념 불필요(각 데몬 독립 실행) | 플릿 — 노드 등록 및 교차 노드 쿼리 |
| 공유 권한 관찰이 필요한 다중 컨트롤러 | 선택적 PostgreSQL 임대 조정; 외부 효과에는 여전히 수신자 펜싱(fencing) 필요 |
| 중앙 마스터와 동기화하는 자율 에지가 있는 다중 리전 | 플릿 + master-slave 역할 패턴(클러스터 불필요) |

## PostgreSQL 권위 기반 조정 {#postgresql-authoritative-coordination}

이제 `LeaderElection`은 선택적 `@omnitron-dev/titan-database/coordination` 프로바이더를 사용합니다. `titan_database_leases`의 한 행은 컨트롤러 식별자, 각 프로세스 수명마다 새로 발급되는 인카네이션(incarnation), 영속적인 10진수 에포크(epoch), 그리고 PostgreSQL이 측정한 만료 시각을 기록합니다. 마이그레이션 `016_cluster_lease`는 Omnitron의 마이그레이션 퍼사드를 통해 이 테이블을 생성합니다. 프로바이더는 시작 시 테이블을 생성하지 않습니다.

이는 기존의 피어 선출 구현을 대체합니다. `requestVote`와 `leaderHeartbeat`는 더 이상 RPC 메서드가 아닙니다. 원격 호출자는 스스로를 리더로 선언하거나, 임기(term)를 변경하거나, 선출을 억제할 수 없습니다. 남아 있는 모든 클러스터 RPC 메서드는 인증된 권한이 필요합니다.

획득(acquisition)과 갱신(renewal)은 동기적으로 커밋됩니다. 경합자들은 동일한 데이터베이스 행을 통해 직렬화되며, 임대를 해제할 때는 행을 삭제하는 대신 에포크를 보존합니다. 새 소유자는 더 높은 에포크를 부여받습니다. 만료된 부여(grant)는 갱신할 수 없으며, 이전 소유자는 후속 소유자의 임대를 해제할 수 없습니다. 10진수 문자열을 사용하여 JavaScript의 안전한 정수 범위를 넘는 에포크도 보존합니다.

PostgreSQL은 [충돌 인식 삽입](https://www.postgresql.org/docs/current/sql-insert.html), [행 잠금](https://www.postgresql.org/docs/current/explicit-locking.html), 그리고 [데이터베이스 시계](https://www.postgresql.org/docs/current/functions-datetime.html)를 제공합니다. 모든 경합자는 동일한 쓰기 가능 데이터베이스를 사용해야 합니다. 해당 데이터베이스의 복구/장애 조치 정책은 커밋된 에포크를 보존해야 합니다. 이는 데이터베이스 기반 조정이므로 독립적인 Raft 쿼럼이나 복제된 Omnitron 명령 로그가 아닙니다.

### 권한 및 효과 펜싱 {#authority-and-effect-fencing}

워커는 컨트롤러의 Ed25519 서명을 검증하고 쓰기 가능한 PostgreSQL 프라이머리에서 현재 임대를 읽은 후에만 관리형 스택 중지를 승인합니다. 서명된 계획에는 등록된 클러스터 및 노드, 소스 프로젝트 및 스택, owner 리비전, 애플리케이션 세대(generation), 불변 컨테이너 ID, 만료 시각이 바인딩됩니다. 워커는 수락한 가장 높은 에포크를 영속 상태에 기억합니다. 애플리케이션 종료, 인프라 회수(retirement), 컨테이너 제거 사이마다 권한을 다시 확인합니다. 임대가 손실되면 부분 중지 상태로 남을 수 있습니다. 계속하기 전에 노드별 결과를 점검하고 현재 리더로부터 새 계획을 받아야 합니다. 리더십 이전 전에 승인된 작업은 완료될 수 있습니다. 연결할 수 없는 노드는 미확인 상태로 남습니다.

동일한 PostgreSQL 트랜잭션 내부의 효과에는 `PostgresLeaseStore.withLease`를 사용하세요. 수신자 프로토콜은 `stack.stop`과 `stack.resume-installed`를 지원합니다. 복구 시에는 마지막 노드 중지, 애플리케이션 세대, 보존된 릴리스, 실행 구성, 배치를 새로운 서명된 작업에 바인딩합니다. 각 노드는 owner를 열기 전과 각 실행(launch)을 디스패치하기 전에 활성 임대를 확인합니다. 이미 승인된 실행은 리더십 이전 중에도 완료될 수 있습니다. 이후의 실행에는 현재 권한이 필요합니다. 복구 계획에는 5분의 승인 창이 있습니다. 신규 배포와 인프라 프로비저닝에는 별도의 수신자 어댑터가 필요합니다. [설치된 애플리케이션 재개](./projects.md#resume-installed-applications)를 참고하세요. 상태 유지형(stateful) 장애 조치에는 추가로 데이터 서비스가 강제하는 펜싱이 필요합니다. [배포 게이트](./release-readiness.md)를 참고하세요.

컨트롤러는 호스트 일시 중단(suspension)에 대비해 단조 시간(monotonic time)과 wall-clock 만료 가드를 사용하여 데이터베이스 요청 **이전** 시점부터 로컬 최신성(freshness)을 제한합니다. 지연된 응답으로 새로운 전체 수명을 시작할 수 없습니다. 데이터베이스 장애, 갱신 실패, 또는 만료된 확인이 발생하면 컨트롤러는 팔로워가 됩니다. 종료 또는 운영자가 요청한 리더 사임(step-down) 이후에는 대기 중이던 요청으로 다시 리더가 될 수 없습니다.

### 컨트롤러 또는 워커 등록 {#enroll-a-controller-or-worker}

공유 권한 데이터베이스에 Omnitron 마이그레이션 `016_cluster_lease`를 적용합니다. 데몬 서비스 환경에 `OMNITRON_CLUSTER_DATABASE_URL`을 구성합니다. 컨트롤러에는 `titan_database_leases`에 대한 `SELECT`, `INSERT`, `UPDATE` 권한을 부여합니다. 워커는 `SELECT`만 있으면 됩니다. 원격 연결에는 `sslmode=verify-full`이 필요합니다. 확인 응답이 완료된 임대 쓰기를 보존하는 데이터베이스 장애 조치 정책을 사용하세요.

인스턴스의 비공개 `$OMNITRON_HOME/config.json`에 다음 필드를 설정합니다. 참여자 전반에 동일한 클러스터 ID를 사용하고, 설치마다 고유하고 안정적인 수신자 ID를 사용하세요. 각 대상의 일치하는 `nodeId`를 스택 토폴로지에 고정합니다. 노드의 주소는 할당을 수락한 식별자와 독립적으로 변경될 수 있습니다.

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

두 타이밍 필드는 선택 사항입니다. 각 임대는 최소 세 번의 하트비트 간격을 포함해야 합니다. 컨트롤러는 선출을 위해 로컬 플릿 식별자도 필요합니다. 워커의 영속 등록 정보는 재시작 시 구성이 누락되었거나 식별자가 다르면 거부됩니다. 일반적인 단일 컨트롤러 플릿은 기본 비활성화 모드를 사용할 수 있습니다.

## `OmnitronCluster` RPC 서비스 {#omnitroncluster-rpc-service}

| 메서드 | 권한 | 동작 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 또는 컨트롤 플레인 서비스 | 조정 방식, 권한 사유, 에포크, 관찰된 리더 및 임대 최신성 |
| `stepDown()` | administrator | 로컬에서 강등하고 이 에포크를 해제한 뒤, 다시 경합하기 전 한 임대 간격 동안 대기 |
| `isLeader()` | viewer/operator/admin 또는 컨트롤 플레인 서비스 | 이 컨트롤러가 현재 확인된 유효한 부여를 보유하고 있는지 여부 |

```bash
omnitron cluster status
omnitron cluster step-down
```

상태에는 `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` 및 이 백엔드가 지원하는 수신자 작업(`fencedOperations`)이 포함됩니다. 자동화에서는 `omnitron --json cluster status`를 사용하세요. `participant`는 컨트롤러, 등록된 워커, 독립 실행형 데몬을 구분합니다. 워커는 등록된 식별자를 보고합니다. 진단 서비스가 없는 레거시 피어는 알 수 없는 참여 상태로 표시되며 0이 아닌 CLI 종료 상태를 반환합니다. 복구 사전 점검(preflight)은 프로세스 소유자의 기능과 보존된 증거를 별도로 확인합니다. `term`은 10진수 에포크 문자열이며, 관찰된 권한이 없으면 `null`입니다. 만료된 관찰에는 `leaderId`가 없습니다. 이전의 `votedFor` 필드는 제거되었습니다. CLI는 Console의 노드 진단에 반환되는 것과 동일한 권한 및 사유를 보고합니다.

임대 해제를 확인할 수 없으면 `stepDown`은 실패를 보고합니다. 로컬 컨트롤러는 강등된 상태를 유지하며 데이터베이스 임대는 정상적으로 만료됩니다. 다른 컨트롤러가 이미 인계받았다고 단정하지 않습니다. 프로세스 종료 시에도 권한을 해제하기 전에 대기 중인 획득/갱신 결과를 무효화합니다.

### 업그레이드 경계 {#upgrade-boundary}

백엔드를 교체하기 전에 추가 스키마 확장을 준비하고 검증된 롤백 아티팩트를 보관하세요. 기존 master/slave 프로세스에는 클러스터 조정을 활성화할 필요가 없습니다. 활성화된 컨트롤 플레인에서 레거시 피어 선출 컨트롤러와 임대 컨트롤러를 혼합하지 마세요. 새 조정 모드를 승인하기 전에 모든 참여자에서 레거시 선출을 비활성화해야 합니다. 이 변경만으로는 실행 중인 워크로드를 이전하거나 상태 유지형 장애 조치의 안전성을 입증하지 않습니다.

## 구성 동기화 — `ConfigSyncService` {#config-sync--configsyncservice}

데몬은 컨트롤러에서 클러스터 시작이 성공하면 구성 해시 추적기를 생성합니다. 이 추적기는 비교 및 동기화 헬퍼를 노출합니다. 컨트롤러 간 에코시스템 파일의 자동 배포는 데몬 시작 절차에 연결되어 있지 않습니다. 검토된 선언을 모든 컨트롤러에 독립적으로 프로비저닝하세요.

## `OmnitronFleet` RPC 서비스 — 노드 인벤토리 {#omnitronfleet-rpc-service--node-inventory}

클러스터와는 별개입니다. 플릿은 등록된 노드의 집합일 뿐이며 리더 선출이 필요하지 않습니다.

| 메서드 | 권한 | 동작 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 등록된 모든 플릿 노드 |
| `getNode({nodeId})` | viewer | ID로 단일 노드 조회 |
| `getSummary()` | viewer | 전체 상태 집계, 개수 |
| `registerNode(registration)` | operator | 플릿에 노드 추가 |
| `removeNode({nodeId})` | operator | 제거 |
| `setRole({nodeId, role})` | operator | 승격 / 강등 |
| `drainNode({nodeId})` | operator | 엔드포인트 배치 보류 설정(`{ success, drainRevision }`); 실행 중인 프로세스는 계속 유지됨 |
| `resumeNode({nodeId, drainRevision})` | operator | 노드 하트비트가 최신(`<= 30s`)이고 `drainRevision`이 일치할 때 배치 보류 해제 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 오프라인 노드의 배치 보류를 해제하고 오프라인으로 표시 |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary`는 온라인/오프라인 개수와 함께 `drainingNodes`도 보고합니다. 드레이닝(draining)은 해당 정확한 엔드포인트(대소문자를 구분하지 않는 `host` + `port`)에 승인 보류를 설정하여 새 배치가 이를 건너뛰게 하며, 실행 중인 워크로드는 명시적으로 마이그레이션되거나 중지될 때까지 온라인 상태를 유지합니다.

### 플릿 활성 상태 {#fleet-liveness}

마스터 스케줄러는 구성된 상태 확인 간격마다 자체 등록 행을 업데이트합니다. 원격 상태 및 연결성은 등록된 노드에 대한 점검과 인증된 메시(mesh) 관찰에서 비롯됩니다. 호출자가 임의의 노드 ID를 전달해 해당 노드의 활성 상태를 업데이트할 수는 없습니다.

플릿의 오프라인 감지 임계값은 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`(기본값 `90_000 ms`)에 의해 결정됩니다.

## `OmnitronNodes` — 확장 노드 관리 {#omnitronnodes--extended-node-management}

플릿 서비스가 실시간 레지스트리를 보유한다면, `OmnitronNodes`는 **등록된 인벤토리**(선언된 노드, SSH 자격 증명, 상태 이력)를 보유합니다. 둘은 일부 겹치지만 서로 다른 목적을 수행합니다.

주요 메서드 범주:

- **인벤토리**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **연결성**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **이력**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **점검 구성**: `getCheckConfig`, `setCheckConfig`(ping/SSH/omnitron 타임아웃).

### 가동 시간 막대 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})`는 시간 구간별로 버킷화된 과거 상태 이력을 반환합니다. 웹 앱에서는 이를 사용해 녹색/노란색/빨간색 가용성 막대를 표시합니다.

| 매개변수 | 기본값(RPC 메서드) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (버킷당 5분) |

각 버킷은 ping / omnitron 가동 시간을 `0.0–1.0` 비율로 보고합니다. (데몬의 health-monitor 워커는 더 긴 보존 기간(`retentionDays: 90`, `uptimeIntervalMs: 86_400_000`)을 유지하지만, 이는 점검 데이터 저장을 제어할 뿐 이 메서드의 기본 시간 창에는 적용되지 않습니다.)

## 상태 동기화 — `OmnitronSync` 서비스 {#state-sync--omnitronsync-service}

마스터-슬레이브 복제 메커니즘입니다. 슬레이브는 로컬에서 메트릭, 로그, 트레이스 및 알림 이벤트를 수집합니다. 마스터는 15초마다 인증된 Netron 연결을 통해 배치를 가져와 수집한 다음, 수락되었거나 중복되었거나 명시적으로 폐기된 ID에 대해 수신 확인을 보냅니다. 실패한 항목은 보류 상태로 남습니다.

| 메서드 | 동작 |
| ------ | ------ |
| `drainBuffer({limit?})` | 슬레이브 측: 주기적 동기화를 기다리지 않고 보류 중인 데이터를 가져옴 |
| `ackDrained({ids, receipt?})` | ID를 원자적으로 해제하고 커밋됨, 폐기됨 또는 미검증 결과를 기록 |
| `getSyncStatus()` | 측정된 큐 바이트/경과 시간, 지속성 있는 수신 확인 이력, 연속 진행 상태 및 기록된 손실 |

보존된 이력에 대해서는 [컨트롤러 대조](#reconcile-historical-metric-receipts)를 통해 `readUnverifiedMetrics`와 `acknowledgeReconciliation`을 사용하십시오. 머신 전용 메서드인 `issueAlertDrill`과 `inspectAlertDrill`은 [알림 전달 훈련](./observability.md#alert-drill)의 워커 측 기능을 제공합니다.

### 연결 자격 증명 {#connection-credentials}

등록된 노드의 경우 컨트롤러는 항상 데몬으로 Xec SSH 터널을 열고, 숫자형 루프백 리스너에만 베어러 토큰을 제시합니다. 도달 가능한 공용 TCP 포트만으로는 활성 프로브만 허용됩니다. 내장 메시 다이얼러는 각 노드에 대해 5분 유효 기간의 `service_role` 자격 증명을 발급합니다. 이 자격 증명은 만료 30초 전에 동일한 Netron 피어에서 갱신되며, 동시 호출과 하트비트 읽기를 병합합니다. SSH 터널과 실행 중인 작업은 그대로 유지됩니다. 노드는 모든 호출마다 서명된 신원과 만료 시간을 독립적으로 확인합니다.

자격 증명 갱신의 제한 시간은 10초입니다. 실패하면 대기 중인 작업의 전달을 중단하고 새 자격 증명으로 다시 연결하며, 애플리케이션 변경을 재실행하지는 않습니다. 서명이 거부되면 캐시된 노드 서명 시크릿이 지워지지만, 전송 타임아웃은 시크릿이 잘못되었다고 간주하지 않습니다. 메시 상태는 자격 증명 원문 없이 `credentialExpiresAt`, `credentialRefreshedAt` 및 `lastCredentialError`를 노출합니다. CLI와 Console은 만료된 신원과 정상적인 인증 연결을 구분하여 표시합니다.

호출별 토큰 만료를 도입할 때는 노드보다 마스터를 먼저 업데이트하십시오. 이전 버전의 마스터는 승인된 피어의 신원을 갱신할 수 없습니다. 사용자 지정 다이얼러는 `refreshCredential`과 `expiresAt`을 제공할 수 있으며, 갱신 불가능한 자격 증명은 만료 후 새 연결이 필요합니다. 일반 비인증 연결은 활성 상태를 프로브할 수는 있지만 복제는 수행할 수 없습니다.

메시 인증을 위해서는 원격 데몬이 유한한 만료 시간을 가진 `service_role` 주체를 확인해야 합니다. 핑은 도달 가능성만 증명합니다. 승인을 위한 릴리스 버전 읽기, 아웃박스 폴링, 명령 실행은 모두 인증된 피어를 필요로 합니다. 동일한 데몬 주소를 가리키는 여러 노드 ID가 등록되어 있으면 등록 상태가 명확해질 때까지 해당 주소는 제어할 수 없는 상태로 남습니다.

스택 배포는 메시와 동일한 등록된 데몬 호스트, 포트 및 선택적 노드 ID를 사용합니다. 레지스트리 또는 신뢰 저장소 오류가 발생하면 SSH 전달 전에 배포가 중단됩니다.

SSH 부트스트랩의 경우, 승인하기 전에 관측된 호스트 지문을 독립적으로 신뢰할 수 있는 사본과 비교하십시오. 자동화는 정확한 호스트, SSH 포트 및 사용자에 대해 등록된 핀을 사용합니다. 핀이 없으면 Xec은 컨트롤러 계정의 `known_hosts`에 일치하는 기존 항목이 있는지 확인합니다. 새 머신은 자격 증명을 받기 전에 명시적인 신뢰 결정이 필요합니다. [호스트 키 검사 및 승인하기](./terminal.md#verify-the-host-before-connecting)

### 동기화 구성 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

**결과적 일관성** 복제를 위해 설계되었습니다:
- 슬레이브는 활성화된 데이터 카테고리를 `synchronous=FULL` 설정의 로컬 SQLite WAL에 버퍼링합니다. 구성된 바이트 예산을 초과하면 가장 오래된 미전달 항목이 축출될 수 있으며, 이러한 손실은 기록됩니다.
- 인증된 재연결 이후 마스터의 가져오기가 재개되며, 실패한 항목은 버퍼에 남습니다.
- 연결 재시도는 지수 백오프를 사용하며, 애플리케이션 프로세스는 독립적으로 계속 실행됩니다.
- 멱등성 배치 — 재시도해도 안전합니다.
- 충돌 해결: 구성의 경우 마스터 타임스탬프가 우선하며, 슬레이브 데이터는 추가 전용입니다.

### 동기화 흐름 {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

마스터가 오프라인 상태여도 슬레이브 애플리케이션은 독립적으로 계속 실행됩니다. 복제는 구성된 버퍼 예산 한도까지 데이터를 보존합니다. 마스터가 복귀하면 이후 수집 주기에 보류 중인 데이터가 비워지며, 상태 정보에는 발생한 손실의 증거도 보존됩니다.

### 연결, 백로그 및 전달 상태 분리 조회 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>`와 Console 노드 세부 정보는 브라우저 안전 엔트리 포인트인 `@omnitron-dev/omnitron/sync-reading`을 통해 동일한 해석 로직을 사용합니다:

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

연결된 RPC 채널은 도달 가능성을 증명할 뿐, 복제를 증명하지는 않습니다. 마스터가 진행 상태를 보고하려면 최신 상태 정보가 필요합니다. 빈 큐는 모두 비워진 상태이고, 최근 수신 확인이 있고 큐의 체류 시간이 짧으면 정상 추적 중입니다. 오래된 보류 데이터가 있으면 따라잡는 중이며, 최근 수신 확인 없이 큐가 쌓여 있으면 뒤처진 상태입니다. 경과 시간은 호스트 클럭 오차로 인해 거짓 지연이 발생하지 않도록 소스 노드에서 측정됩니다.

새 노드는 정확한 UTF-8 페이로드 바이트를 보고합니다. `bufferSize`는 보류 중인 페이로드를 포함하며, `retainedBufferSize`에는 보존 기간 만료를 대기 중인 해제된 항목도 포함됩니다. 둘 다 SQLite, 인덱스 또는 WAL의 파일 시스템 크기는 아닙니다. 트랜잭션 트리거로 유지되는 싱글톤과 인덱스 탐색을 결합하여 폴링할 때마다 전체 큐를 스캔하지 않고도 상태를 제공합니다. 레거시 스키마는 측정 기반 폴백을 사용합니다.

선택적 `evidence` 객체는 데몬 교체 및 일반 보존 주기 이후에도 유지됩니다:

| 필드 | 의미 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 기록된 이력의 범위. 이전 데이터에 대해서는 보장을 추론하지 않음 |
| `producedThrough` | 이 버퍼에서 생성된 가장 높은 로컬 시퀀스 |
| `releasedThrough` | 더 이상 보류 중이 아닌 연속 시퀀스. 폐기 또는 축출을 포함할 수 있음 |
| `committedThrough` | `firstTrackedId`로부터 연속된 지속성 있는 페이로드 수신 확인 지점. 보류 중이거나 미검증 또는 손실된 항목에서 멈춤 |
| `committedRows` | 초기 데이터베이스 커밋 또는 이후 페이로드 바인딩 대조를 통해 확인된 항목 수 |
| `discardedRows` | 거부 기록 후 해제된 영구 거부 항목 수 |
| `unverifiedRows` | 지속성 있는 페이로드 증명이 없는 해제된 항목 수 |
| `evictedRows` | 로컬 버퍼 한도에 의해 제거된 미전달 항목 수 |
| `lastCommittedAt`, `lastLossAt` | 확인된 커밋 및 알려진 손실에 대해 영구 저장된 타임스탬프 |
| `reconciliation` | 이후의 `verifiedRows`, `restoredRows`, `lastReconciledAt` 및 증명 범위(`master` 또는 `source`) |

`unverifiedRows` 개수가 0이라는 것은 `firstTrackedId`부터 시작하는 이 기록된 에포크 전체를 포괄합니다. 더 오래된 버퍼 행은 수신자가 수신 확인 회계 도입 이전 버전이었기 때문에 `syncOutcome = NULL`을 가질 수 있습니다. 이 부재는 영구 저장 여부나 손실 여부를 입증하지 않으며, 해당 행들은 이 대조 경계 밖에 있으므로 암묵적으로 인증되지 않습니다.

이러한 시퀀스 필드는 정수 정밀도를 보존하기 위해 문자열입니다. 첫 번째 추적 항목 이전의 경계는 아직 연속적인 수신 확인이 증명되지 않았음을 의미합니다. 카운터는 명시된 추적 에포크에 적용됩니다. 손실은 큐가 비워진 후에도 계속 표시되며, 재시작이나 보존 정리 작업으로 지워져서는 안 됩니다.

마스터는 각 수신 확인 결과를 데이터와 동일한 트랜잭션에 영구 저장합니다. 응답이 손실되거나 배치가 반복되더라도 해당 결과는 유지되므로, 이전에 폐기된 항목이 커밋된 중복 항목이 되는 일은 없습니다. 폐기 기록에 실패하면 소스는 해당 항목을 보류 상태로 유지합니다. 마이그레이션 `015_persistent_metrics`부터 메트릭은 같은 트랜잭션 내에서 Titan의 PostgreSQL 어댑터를 통해 기록됩니다. 따라서 성공한 수신 확인은 페이로드와 원장 항목이 모두 커밋되었음을 증명합니다. 원래 측정 타임스탬프와 인증된 소스 노드는 그대로 보존됩니다.

업데이트된 슬레이브 데몬에서는 Titan의 SQLite 어댑터가 차트 이력과 복제 아웃박스를 하나의 트랜잭션으로 기록합니다. 아웃박스 쓰기가 실패하면 두 작업 모두 롤백되며, 동일한 샘플 ID로 재시도해도 중복 항목이 큐에 추가되지 않습니다. 이는 지연된 샘플을 건너뛸 수 있었던 기존의 폴링 워터마크 방식을 대체합니다. 차트 보존 정리는 미전달된 아웃박스 항목을 절대 삭제하지 않습니다.

과거의 `unverifiedRows`는 업그레이드로 자동 승격되지 않습니다. 이전의 인메모리 대상은 원본 샘플을 영구 저장하지 않고 값만 수신했을 수 있습니다. 구버전 노드는 새로운 지속성 있는 수신 확인을 즉시 받을 수 있지만, 원자적 로컬 아웃박스 기능을 얻으려면 자체 백엔드 업데이트가 필요합니다. 버퍼 한도와 알려진 손실 카운터는 계속 적용됩니다. 자세한 내용은 [메트릭 영구 저장 진단](./observability.md#metric-persistence-and-confirmation)을 참조하십시오.

### 과거 메트릭 수신 확인 대조 {#reconcile-historical-metric-receipts}

보존되고 해제된 메트릭 항목을 검사하려면 `omnitron --json node reconcile <node>`를 사용하십시오. 식별된 이력을 복구하려는 경우 `--restore`를 추가하십시오. 페이지는 항목 수와 바이트 수로 제한되며, 소스 에포크/경계를 고정하고 키셋 커서를 반환합니다. 일반 수집 및 복제는 독립적으로 계속 실행됩니다.

샘플은 메트릭 이름, 애플리케이션, 소스 노드, 레이블, 원본 타임스탬프 및 값이 모두 일치할 때만 일치하는 것으로 간주됩니다. 리샘플링된 차트는 정확한 소스 샘플이 아닙니다. 다른 내용으로 동일한 식별자를 재사용하면 트랜잭션이 실패합니다. 누락된 이력은 일반 수집과 동일한 안정적 샘플 식별자 및 Titan PostgreSQL 어댑터를 사용하여 복원됩니다. 과거 포인트를 복원하더라도 최신 게이지 값은 덮어쓰지 않습니다.

마스터의 `sync_reconciliations` 저널은 새로운 `present` 또는 `restored` 증명, 페이로드 해시, 샘플 식별자, 소스 에포크, 원래 원장 결과, 수신 확인 ID 및 검증 시간을 기록합니다. 복원된 샘플, 증명 및 요약 카운터는 함께 커밋됩니다. 원래의 `sync_ingested` 선언은 유지됩니다. 즉, 현재 수행한 복구가 레거시 수신자가 원래 전달 시점에 데이터를 커밋했음을 증명하지는 않습니다.

소스 측에서는 증명이 여전히 보존되어 있는 불변 페이로드 및 에포크와 일치해야 합니다. 소스 저널, `unverifiedRows` 감소 및 `committedRows` 증가는 하나의 SQLite WAL/FULL 트랜잭션으로 커밋됩니다. 수신 확인은 소스 스냅샷을 읽기 전에 SQLite 라이터를 예약하므로, 동시 실시간 수집이 지연된 읽기-쓰기 업그레이드를 무효화할 수 없습니다. 원래의 `syncOutcome`과 `syncedAt`은 변경되지 않습니다. 반복된 페이지나 손실된 응답으로 인해 항목이 두 번 계산되거나 복원되지 않습니다. 실패 후에는 동일한 커서로 재시도하십시오. 큐 초기화나 데이터베이스 복원은 필요하지 않습니다. 다른 카테고리, 정리된 페이로드, 거부된 항목, 충돌하는 내용 및 다른 에포크는 이 메트릭 복구 경로를 통해 인증할 수 없습니다.

선택적 저널은 Titan/Kysera를 통해 공개 Omnitron 마이그레이션 러너를 사용하여 체크섬이 적용된 자체 `sync_reconciliation_migrations` 이력을 유지합니다. 이는 두 개의 테이블을 추가하며 핵심 레지스트리는 변경하지 않습니다. 동일한 코드로 빌드된 검토된 워커는 애플리케이션 소유권이나 서비스 유닛을 변경하지 않고 실행 중인 데몬과 함께 구버전 노드를 대조할 수 있습니다. 워커를 고정 및 검증하고, 노드의 기존 네이티브 종속성을 사용하며, 먼저 구버전 런타임으로 데이터베이스를 다시 여는 테스트를 수행하십시오. 일반 CLI는 RPC를 사용하며 워커를 암묵적으로 설치하지 않습니다.

복원은 `monitoring.metrics.historyMaxAge`를 준수하므로, 보존 기간 이후 누락된 이미 커밋된 데이터는 암묵적으로 되살리지 않습니다. 증명은 과거의 커밋을 기록할 뿐, 무기한 페이로드 보존이나 복제본/백업 가용성을 의미하지는 않습니다. 증명 저널은 전체 페이로드 없이 차트 및 큐 보존과는 독립적으로 해시와 식별자를 유지합니다. 미해결 과거 공백이나 기록된 손실이 남아 있는 동안 연속 경계는 보수적으로 동작하여 이전 경계에 머무를 수 있습니다. 모든 공백이 해결되고 알려진 손실이 남아 있지 않을 때만 해당 불확실성 너머로 전진합니다. CLI와 Console은 검증됨/복원됨 개수를 미해결 이력과 구분하여 표시하며, 읽을 수 없는 증명 저널은 명시적인 진단 오류로 남습니다.

### 전송 영수증 이전의 이력 {#history-before-delivery-receipts}

`firstTrackedId` 이전의 데이터에는 원본 내구성 전송 증명(durable delivery proof)이 존재하지 않습니다. 일반적인 `node reconcile` 명령은 의도적으로 추적된 경계(tracked frontier) 내부에만 머무릅니다. 별도의 보존 이력 감사(retained-history audit)를 수행하면 기존 주장(claim)을 다시 쓰거나 해당 경계를 뒤로 이동시키지 않고도 현재 무엇이 존재하는지 확인할 수 있습니다.

레거시 이력을 복구할 때는 다음 순서를 따르십시오.

1. 큐 보존 정책으로 인해 더 많은 증거가 삭제되기 전에 원본 노드에서 일관된 SQLite 스냅샷을 보존하십시오. 오래된 스냅샷과 PostgreSQL 백업의 목록을 작성하고, 검증 데이터베이스와 합성 스모크 테스트(smoke-test) 레코드는 제외하십시오.
2. 겹치는 소스 식별자를 전체 콘텐츠와 대조하여 검증하십시오. 반복된 스냅샷은 원본 버퍼 시퀀스 또는 로그 UUID를 기준으로 합집합 처리하십시오. 소스 파일 해시, 정확한 시간 범위, 행 수 및 누락된 시퀀스 범위를 기록하십시오.
3. 제한된(bounded) 페이지를 대상과 비교하여 검사하십시오. 메트릭은 원본 이름, 값, 타임스탬프 및 정규화된 레이블과 일치해야 합니다. 리샘플링된 게이지는 원본 측정값이 아닙니다. 오래된 SQLite 로그는 전송된 마이크로초 시퀀스가 아니라 밀리초 단위로 보존되었으므로, 모든 구조화된 필드와 동일한 레코드 수를 포함하여 보존된 정밀도 수준에서 비교하십시오.
4. 누락된 적격 레코드만 복원하십시오. `reconcileHistoryPage`는 Titan의 PostgreSQL 트랜잭션 어댑터를 사용하며, 페이로드, 페이지 증명(page proof) 및 진행 카운터는 내구성 있는 PostgreSQL 설정과 함께 커밋됩니다. 검토된 유지보수 워커에서는 인증된 전송(transport), 네이티브 런타임, 메모리/페이지 예산을 명시적으로 유지하십시오. 데몬은 이를 암묵적으로 설치하거나 실행하지 않습니다.
5. 복구 후 읽기 전용 콘텐츠 비교를 다시 수행하십시오. 해결되지 않은 범위나 정밀도 제한 사항을 포함하여 스냅샷과 감사 보고서를 보존하십시오.

원시(raw) 파일은 데이터베이스 스냅샷에 없는 추가 이벤트를 제공할 수 있습니다. 활성 파일의 고정 바이트 범위를 포함하여 해당 호스트에 원본 파일을 보존하십시오. 신뢰할 수 있는 절대 타임스탬프와 명확한 이벤트 식별자를 가진 레코드만 가져오십시오. 삽입하기 전에 전체 구조화 콘텐츠와 기존 이벤트의 시간 및 메시지를 모두 확인하십시오. 메타데이터 불일치는 중복을 추가하거나 이전 행을 덮어쓸 수 있는 허용 사유가 아니라 명시적인 미해결 사례입니다. 날짜가 없는 줄과 불완전한 여러 줄 레코드는 아카이브 상태로 유지하십시오. 물리적 줄 수는 손실된 이벤트의 수가 아닙니다.

시간/메시지 충돌은 추가적인 식별자 증거가 있어야만 해결할 수 있습니다. 예를 들어 인접한 두 수명 주기(lifecycle) 레코드가 동일한 밀리초에 서로 다른 `workerId` 값을 지정할 수 있습니다. 두 개의 별도 이벤트로 취급하기 전에 원본 줄, 해시 및 저장된 모든 필드를 비교하십시오. 메타데이터 값이 다르다는 사실만으로는 해당 이벤트가 누락된 것인지 아니면 동일한 이벤트가 변환된 것인지 확정할 수 없습니다.

검토된 복구는 `resolvesGap`(`sourceId`, `gapIndex`, `gapDigest`(`historyGapDigest`에서 생성), `evidenceDigest` 및 간결한 `explanation`)을 포함하는 새 `HistoryManifest`로 기록하십시오. 이 참조는 동일한 노드와 범주에서 이미 검증된 소스와 일치해야 하며, 새 소스의 예상 개수와 동일한 알려진 양수의 누락 개수(gap count)를 가져야 합니다. 원본 매니페스트와 페이지 증명은 변경되지 않습니다. 알 수 없는 개수, 변경된 지문(fingerprint), 경합하는 복구 및 만료된 레코드는 누락 구간을 닫을 수 없습니다. 예상되는 모든 행과 올바른 해시 체인을 갖춘 최종 트랜잭션만이 별도의 복구 증명을 노출합니다. 이는 임의의 해결 플래그를 수락하는 새로운 RPC가 아니라 검토된 유지보수 작업입니다.

`sync_history_sources`는 불변 매니페스트와 진행 상황을 저장하고, `sync_history_pages`는 순서가 지정된 페이지 해시와 커밋 결과를 저장합니다. 이들의 별도 체크섬 검증 마이그레이션 이력은 Omnitron/Titan/Kysera 러너를 사용합니다. 페이지는 해시 체인을 형성하며, 최종 다이제스트와 총 행 수는 소스 매니페스트와 일치해야 합니다. 응답이 손실된 경우 동일한 페이지를 재전송할 수 있지만, 변경된 데이터, 끊어진 체인 또는 충돌하는 식별자는 트랜잭션을 실패시킵니다. 부분 가져오기는 명시적으로 부분 상태로 남습니다. 정상적인 수집(ingestion), 라이브 게이지, 소스 카운터 및 애플리케이션 소유권은 영향을 받지 않습니다.

`omnitron node check <node>` 명령으로 적용 범위를 확인하거나 Console 노드 진단에서 **전송 영수증 이전 이력 · 적용 범위 및 누락(History before receipts · coverage and gaps)**을 펼치십시오. 두 경로 모두 동일한 `history` DTO를 읽습니다. 이 DTO에는 소스 시간 범위, 확인된 행/예상 행 수, 존재/복원된 개수, 검증 시간, 보존된 타임스탬프 정밀도 및 명시적 누락 구간이 포함됩니다. 복구된 누락 구간은 `resolved` 아래에 설명, 검증 시간 및 별도의 소스 ID를 표시하며, 미해결 누락 구간은 계속 표시됩니다. 검증된 소스 범위가 그 이전 이력을 보증하지는 않습니다. 알 수 없는 누락 행 수는 알 수 없는 상태로 유지되며, 빈 큐가 이를 0으로 바꿀 수는 없습니다.

복구 중에는 구성된 보존 정책을 준수하십시오. 메트릭 복구는 이력 보존 기간(history horizon)을 벗어난 데이터 포인트를 거부합니다. 선택된 로그 보존 기간을 벗어난 누락 로그는 `expiredRows`로 집계되어 보존된 소스 아카이브에 남으며, 다시 정리(prune)되기 위해 재삽입되지 않습니다. 커밋 증명은 특정 시점의 감사를 설명할 뿐, 모든 페이로드의 영구 보존을 의미하지는 않습니다. 데이터베이스 백업은 라이브 테이블에 두 번째 복사본을 생성하지 않고도 기존 로그 UUID와 전체 콘텐츠를 독립적으로 증명할 수 있습니다.

### 재현 가능한 네이티브 노드 번들 {#reproducible-native-node-bundles}

네이티브 데몬 업데이트는 실행 중인 버전 옆에 별도로 준비하십시오. `package-lock.json`을 포함하는 번들은 `npm ci --omit=dev`로 설치되며, 설치 프로그램은 후보 디렉터리를 게시하기 전에 해당 잠금 파일에 대한 어떠한 변경도 거부합니다. 잠금 파일이 없는 이전 번들은 기존 설치 경로를 유지하지만, 전이적 의존성(transitive dependency) 버전이 고정되지 않습니다. 반복 가능한 플릿 롤아웃(fleet rollout)을 준비할 때는 잠금 파일을 포함하고 검증하십시오.

설치와 활성화는 분리되어 있습니다. 설치 단계에서는 아카이브 해시를 검증하고, 새로운 형제 디렉터리(sibling)에 설치한 뒤, 해당 CLI를 실행하고 결과 의존성 트리를 기록합니다. 해당 버전을 재사용할 때는 전체 설치 영수증을 검증합니다. 실행 중인 릴리스를 제자리에서(in place) 복구하지는 않습니다. 네이티브 의존성은 대상의 OS, 아키텍처 및 Node 런타임에 맞춰 빌드하고 테스트해야 합니다. macOS용으로 동결된 런타임은 Linux 번들이 아닙니다.

애플리케이션 프로세스를 여전히 소유하고 있는 데몬은 전체 노드 업데이트를 위해 제어된 재시작이 필요합니다. 먼저 실행 중이거나 중지된 정확한 애플리케이션 인벤토리, 프로젝트 부팅 정책, 현재 프레임워크 버전, 서비스 유닛, 비공개 상태 및 복제 큐를 캡처하십시오. 각 애플리케이션은 의존성이 독립적인지 선언하거나 되돌릴 수 있는 프레임워크 바인딩 계약(contract)을 제공해야 합니다. 유지보수 전에 격리된 복사본에서 후보 바인딩과 이전 바인딩의 복원을 모두 검증하십시오. 롤백 중에도 애플리케이션 릴리스, 자격 증명 및 데이터를 보존하십시오. 백업 이후에 수집된 항목 위에 이전 복제 데이터베이스를 덮어써서 복원해서는 안 됩니다.

활성화 전에 Omnitron은 후보의 격리된 리더, 서빙용 Node 실행 파일, 프리로드(preload) 인수, 작업 디렉터리 및 비공개 환경을 사용하여 이전에 온라인 상태였던 애플리케이션의 디스크상 부트스트랩 선언을 읽습니다. 읽기에 실패하면 프로세스가 중지되거나 의존성이 다시 바인딩되기 전에 전환이 거부되며, CLI와 Console은 동일한 업그레이드 실패를 수신합니다. 해당 환경 변수는 노드에 유지되며 인벤토리나 복구 영수증에 기록되지 않습니다. 동일한 부트스트랩 경로는 한 번만 확인되며, 오프라인 애플리케이션은 가져오지 않고, 클래식 애플리케이션은 해당 바인딩 및 상태(health) 계약의 적용을 그대로 받습니다. 읽기 작업에는 총 2분의 제한 시간이 있습니다. 이는 현재 애플리케이션 바인딩에 대해 로더를 검증하는 과정이며, 격리된 복사본에서 후보 바인딩을 테스트하는 작업을 대체하지는 않습니다.

선언 읽기는 모든 워커 모듈을 임포트(import)하지 않습니다. 격리되거나 고정된(pinned) 애플리케이션 런타임을 전환하기 전에, 패키지 해시 및 네이티브 애드온뿐만 아니라 전체 물리적 npm 의존성 그래프를 검증하십시오. `process`, `buffer` 또는 `events`로 선언된 의존성은 Node에 동일한 이름의 내장 모듈이 있더라도 npm 패키지입니다. 내장 모듈로 대체하는 매니페스트는 해시 검사를 통과할 수 있지만 `process/`와 같은 임포트에서는 실패할 수 있습니다. 각 등록의 검증기(verifier)와 의존성 스냅샷을 아티팩트와 함께 보관하고, 애플리케이션을 중지하기 전에 불완전한 스냅샷을 거부하십시오.

한 번에 하나의 노드씩 업데이트하십시오. 다음 노드로 이동하기 전에 이전에 실행 중이던 모든 애플리케이션의 상태(health), RPC 인증 및 복제 진행 상황을 검증하십시오. 데몬이 실행 중이라는 사실만으로는 이 검사를 충족하지 못합니다. [백엔드 핸드오프 워크플로](./backend-handoff.md)는 별도로 준비된 상주 소유자(resident-owner) 전환 이후에만 사용할 수 있습니다. 일반 번들 업그레이드는 프로세스 소유권이나 시스템 계정을 암묵적으로 변경하지 않습니다.

### 롤링 업그레이드 및 데이터베이스 교체 {#rolling-upgrades-and-database-replacement}

마스터와 노드는 독립적으로 업그레이드하십시오. 새 마스터는 `committedIds`와 `discardedIds`를 포함하는 버전이 지정된 영수증을 첨부하며, 이전 노드는 이 추가 필드를 무시합니다. 새 노드는 이전 확인 응답(acknowledgement)도 여전히 수락하되 미검증(unverified) 상태로 기록합니다. 사용자 정의 수신기(custom receiver)로 푸시만 수행하는 워커는 컨트롤러를 업그레이드하기 전에 인증된 풀(authenticated pull)을 지원해야 합니다. 롤아웃을 진행하기 전에 최신 메시(mesh) 상태와 새 영수증을 확인하십시오.

SQLite 마이그레이션 중에도 기존의 대기 중인(pending) ID는 변경되지 않고 그대로 유지됩니다. 새로 추가되는 항목은 전송(wire) 상에서 영구적인 무작위 버퍼 에포크(epoch)와 시퀀스를 사용합니다. 따라서 새 로컬 데이터베이스는 마스터 원장(ledger)에서 이전 데이터베이스의 ID와 충돌할 수 없습니다. 다른 에포크의 영수증은 거부됩니다. 데이터베이스 스냅샷 복원은 새 데이터베이스 생성과 같지 않으므로, 전체 상태를 함께 복원하고 마스터와 재전송(replay)을 조율하십시오. 테이블을 복사하거나 시퀀스를 수동으로 재설정하지 마십시오.

SQLite 증거(evidence)는 Titan과 Kysera가 지원하는 공개 Omnitron 마이그레이션 러너를 사용합니다. 스키마 변경 사항과 마이그레이션 이력은 함께 커밋됩니다. 이 마이그레이션은 추가(additive) 방식이며 파괴적인 자동 롤백이 없습니다. 이전 마스터도 새 노드 배치를 확인(acknowledge)할 수 있지만, 해당 영수증은 미검증 상태로 남습니다. 노드가 에포크가 한정된(epoch-qualified) ID를 내보내기 시작한 후 바이너리를 다운그레이드하려면 명시적인 호환성 계획이 필요합니다. 이전 프로듀서로 되돌아가면 숫자 ID를 다시 사용하게 되어 대기 중인 항목을 다른 원장 키로 재전송할 수 있기 때문입니다. 백엔드 호환성 검사는 마스터와 로컬 노드 마이그레이션 레지스트리를 모두 포함합니다. 마스터 마이그레이션 `014_replication_receipts`는 이전의 폐기(discard) 여부를 신뢰성 있게 추론할 수 없으므로 과거 결과를 미검증 상태로 표시합니다. 중복 제거 원장에는 보존 기간(retention window)이 있으며, 무제한 정확히 한 번(exactly-once) 아카이브가 아닙니다.

## Linux 시스템 업데이트 전달 {#linux-system-delivery}

등록된 Linux 호스트는 현재 서비스가 계속 실행되는 동안 적격 검증된 오퍼레이터와 호스트 플랜을 수신할 수 있습니다. 전달과 활성화는 별도의 승인으로 취급하세요. 관리자 계정을 사용하고 각 호스트에 대해 원래의 인박스 ID, 매니페스트 다이제스트 및 리뷰를 보관하세요.

| 단계 | 명령 | 보관할 증거 |
| --- | --- | --- |
| 호스트 식별 | `omnitron fleet rollout delivery-recipient <node>` | 고정된 관리자 등록 정보입니다. 노드에 연결하지 않고 컨트롤러 레코드를 읽습니다. |
| 수신자 아카이브 승인 | `omnitron fleet rollout import-receiver-catalog <directory>` | 원본 아카이브의 로컬 카탈로그 리뷰 및 독립적인 적격성 검증 증명입니다. |
| 수신자 바인딩 | `omnitron fleet rollout import-receiver <binding>` | 선택된 수신자에 대한 로컬 인박스 ID 및 매니페스트입니다. |
| 수신자 설치 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review`는 다이제스트를 반환합니다. `install`과 `inspect`에는 해당 다이제스트와 원본 매니페스트가 필요합니다. 설치해도 런타임 선택 상태는 변경되지 않습니다. |
| 오퍼레이터 또는 플랜 가져오기 | `omnitron fleet rollout delivery-import <binding>` | 각 전달에 대한 별도의 로컬 인박스 및 매니페스트입니다. |
| 입력 전달 | `omnitron fleet rollout delivery <operation> <inboxId>` | `review`에서 받은 수신자 다이제스트를 보관하세요. `operator` 또는 `plan`과 이후의 `inbox-status` 또는 `inspect`에 사용합니다. |
| 전환 검토 | `omnitron fleet rollout system-transition prepare <inboxId>` | **플랜(plan)** 인박스, 해당 매니페스트, 수신자 리뷰 및 네이티브 선택 리비전을 사용합니다. 승인하기 전에 반환된 스택과 애플리케이션 및 컨테이너 수를 확인하세요. |
| 직접 전환 관찰 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | 워크로드를 중지하거나 `apply`를 다시 실행하지 않고 보관된 런타임 미리보기를 검사하거나 SSH/컨트롤러 연결 유실 후 관찰을 재개합니다. |

이들은 명령 이름입니다. 필요한 입력은 고정된 CLI의 `--help`를 확인하세요.
검토된 전환을 요청할 수 있는 것은 transition의 `apply`뿐입니다. `apply`와
`recover` 모두 `--recipient-review`의 수신자 다이제스트 외에도 `--review`에
원래의 준비(preparation) 다이제스트가 필요합니다.

Linux systemd(리터럴 `systemd-run` 인수를 사용하는 systemd 249 포함)에서
세 가지 역할 모두에 대한 무인 직접 콜드 A→C 교체를 수행하려면, 후보 C가
`directPairRestartProtocol: 1`을 알릴 때(두 개의 연속된 네이티브 빌드 영수증 `[A, C]`와 함께
Node `22.23.4` 또는 `24.10.0`에서 적격 검증을 통과했으며 최소 30초 동안
3회의 비정상 상태 확인 후 자동 롤백을 예행연습한 경우) `xec update deploy <policy>` 또는
`xec update host-auto <policy>`를 사용하세요. `xec host-client`를 사용하여 서비스 계정이
선택한 CLI를 위해 `runuser`를 통해 root 권한을 해제하는 `0700` 런처를 생성하세요.

**응답이 유실된 경우**, 동일한 인박스를 유지하세요. 수신자 설치의 경우
`receiver inspect`를 사용합니다. 수동(passive) 전달의 경우 `delivery inbox-status`와
`delivery inspect`를 비교하세요. 전환(transition)의 경우 복구를 고려하기 전에
`system-transition status` / `observe`와 원래의 인스턴스 및
오퍼레이터 영수증을 확인하세요. 다른 apply 요청을 보내면
이미 진행 중인 전환이 중단될 수 있습니다.

### 호스트가 제어권을 인계받는 지점 {#linux-host-operations}

수신자 측에서 `omnitron service system-delivery`는 파일을 수신하기 전에 등록된
엔드포인트, 계정 및 물리적 인스턴스를 확인합니다.
`omnitron service system-preview`는 서비스 계정 아래에 보관된 두 런타임 미리보기를
모두 읽으며, `omnitron service system-transition`(`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`)은 검토된 systemd 페어 전환을 감독합니다. 호스트 측 조정(reconciliation)은 중단된 작업을 검사할 수 있습니다.
외부 교체 후 포워드 부팅(forward boot)에는 별도의 `review-forward`
다이제스트가 필요합니다. `omnitron service system-transition-worker`는 전환 메커니즘에 의해
실행되는 숨겨진 워커입니다. 수동으로 호출하지 마세요.

적격성 검증 입력, 승인 조건, 레플리카 용량 정책 및 복구 절차는
[0.4.46 호스트 업그레이드 가이드](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
[배포 가이드](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) 및
[클러스터 용량 가이드](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)를 참조하세요.

### 클러스터 용량 및 롤링 승인 {#cluster-capacity-and-rolling-admission}

`omnitron.config.ts`의 스택에 선택적 `capacity`(`StackCapacity`)를 선언하여
필요한 레플리카(최대 연결 수, 초당 최대 요청 수 및 여유분으로부터 `serving + reserveNodes` 계산)와
선택적 최소 호스트 비용을 계산합니다. 롤링 클러스터 배포는 준비된 다른 호스트
(관찰 경과 시간 `<= 30s`)가 `required - 1`개 미만으로 남아 있으면 자동으로 일시 중지되며,
마이그레이션 소유자에 이어 비어 있거나 중지된 것으로 확인된 슬롯에 우선순위를 부여하고,
노드별 선택 전에 스택 전체 Redis 데이터베이스 할당을 고정합니다.
`omnitron topology capacity <project> <stack> [--draft]`로 추가 사항을 검사하고 스테이징하세요.

## 멀티 리전 패턴 {#multi-region-patterns}

독립적인 리전마다 고유한 클러스터 ID와 권한(authority) 데이터베이스를 사용하세요.
단일 리전 간(cross-region) 컨트롤 플레인은 모든 참여자가 리스 예산(lease budget) 내에
동일한 쓰기 가능한 프라이머리에 도달할 수 있어야 합니다. 독립적으로 관리되는 노드는
클러스터에 등록하지 않고도 플릿 인벤토리와 복제를 사용할 수 있습니다.

## 연결 유실 및 데이터베이스 장애 조치 {#connectivity-loss-and-database-failover}

파티션된 컨트롤러는 갱신에 실패하거나 로컬 기한(deadline)이 지나면 사용 가능한 권한을
상실합니다. 권한 있는 프라이머리를 읽을 수 없는 워커는 새로운 중지(stop) 효과를
거부합니다. 읽기 가능한 스탠바이는 중지를 승인할 수 없습니다.
데이터베이스 복구 후, 복원된 리스 이력을 수신자가 수락한 에포크(epoch)와
비교하세요. 이전 에포크이거나 동일한 에포크에서 충돌하는 인카네이션(incarnation)이
발견되면 조정이 필요합니다. 부분적인 작업을 재시도하기 전에 기존 애플리케이션 소유자를 유지하고
노드 영수증을 검사하세요.

## 운영 {#operations}

| 목표 | 명령 |
| ---- | ------- |
| 클러스터 상태 확인 | `omnitron cluster status` |
| 현재 리더십 해제 (관리자) | `omnitron cluster step-down` |
| 노드 등록 | `omnitron node add --name N --host H ...` |
| 모든 노드 확인 | `omnitron node check` |
| 플릿 멤버 및 보류(hold) 목록 조회 | `omnitron fleet list` |
| 배치 보류 설정 (드레인) | `omnitron fleet drain <member-id> [--apply]` |
| 드레인된 멤버 재개 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 오프라인 상태의 드레인된 멤버 해제 (관리자) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 노드별 연결 확인 | `omnitron node check <id>` |
| 알림 전달 훈련 | `omnitron node alert-drill <node> [--reconnect]` |
| 워커 메트릭 조정 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 플릿 상태 | `omnitron fleet status` |
| 플릿 헬스 | `omnitron fleet health` |
| 플릿 메트릭 | `omnitron fleet metrics` |

## 안티패턴 {#anti-patterns}

- **관찰된 리더를 이후 효과에 대한 승인으로 간주하기.** 데이터베이스 트랜잭션 또는
  원격 수신자 시점에 현재 에포크를 요구하세요.
- **단일 조정 네임스페이스 내 컨트롤러에 독립적인 데이터베이스 사용하기.** 모든
  경합자(contender)는 복구 시 에포크를 보존하는 하나의 쓰기 가능한 권한(authority)을 사용해야 합니다.
- **레거시 피어 투표(peer voting)와 PostgreSQL 리스 혼용하기.** 조정된 작업을 승인하기 전에
  검토된 플랜을 통해 활성화된 모든 참여자를 전환하세요.
- **만료된 리스 행 삭제하기.** 이는 펜싱 에포크(fencing epoch)를 초기화합니다. 이력을 삭제하지 않고
  소유권을 해제하세요.
- **무제한 풀/잠금 대기.** 유한한 풀 획득 기한을 설정하세요.
  리스 작업은 이미 SQL 문과 잠금 대기에 상한을 두고 있습니다.
- **`OmnitronSync`를 저지연 RPC로 취급하기.** 이는 공칭 15초의 마스터 풀(pull) 주기를 갖는
  배치 복제입니다. 실시간 데몬 간 조정을 위해서는
  관련 서비스에 직접 RPC를 사용하세요.
- **슬레이브의 `data/daemon-state.db`를 편집하고 전파되기를 기대하기.**
  슬레이브는 마스터 구성의 하위에 있습니다. 편집 내용은
  다음 동기화 시 덮어쓰여집니다.

## 참고 항목 {#see-also}

- [아키텍처](./architecture.md#cluster-subsystem) — 클러스터가
  속하는 위치
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [서비스 레퍼런스](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [데몬](./daemon.md#daemon-configuration) — 클러스터 구성 필드
