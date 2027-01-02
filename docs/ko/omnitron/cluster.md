---
sidebar_position: 9
id: "ko/omnitron/cluster"
slug: "/ko/docs/omnitron/cluster"
title: "클러스터 + 플릿"
description: "다중 노드 Omnitron — 리더 선출, 상태 복제, 플릿 운영."
locale: "ko"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# 클러스터 + 플릿 {#cluster-fleet}

둘 이상의 노드에서 Omnitron을 실행할 때 두 개의 하위 시스템이 노드들을 조정합니다. 바로 **클러스터**(리더 선출, 컨트롤 플레인 일관성)와 **플릿**(노드 인벤토리, 교차 노드 쿼리)입니다.

이 페이지에서는 두 가지를 모두 다룹니다. 단일 노드 운영자는 이 내용을 건너뛰어도 됩니다. `cluster.enabled: true`가 설정되거나 플릿 노드가 등록되지 않으면 이 기능들은 실행되지 않습니다.

`apps/omnitron/src/cluster/` 및
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 기준으로 검증되었습니다.

소유자(owner), 가디언(guardian), 노드 토폴로지 및 Console 용어에 대한 시각적 소개가 필요하면 [아키텍처 가이드](./architecture.md)부터 시작하십시오.

## 두 가지 역할, 두 개의 계층 {#two-roles-two-layers}

| 계층 | 개념 | 서비스 ID |
| ----- | ------- | ---------- |
| 클러스터 | 소규모 데몬 집합 간의 리더 / 팔로워 | `OmnitronCluster` |
| 플릿 | 노드 인벤토리, 교차 노드 플릿 작업 | `OmnitronFleet`, `OmnitronNodes` |
| 상태 동기화 | 데몬 간 배치 복제 | `OmnitronSync` |

`role: master`인 데몬이 컨트롤 플레인입니다. `role: slave`인 데몬은 자율적으로 실행되며 `OmnitronSync`를 통해 마스터로 다시 동기화됩니다. 선택적 클러스터 조정은 `OmnitronCluster`를 통해 현재 데이터베이스 리스(lease) 보유자를 관찰하며, 애플리케이션 소유권을 자동으로 이전하지는 않습니다.

## 상황별 사용 기준 {#when-to-use-what}

| 구성 | 사용 대상 |
| ----- | --- |
| 단일 머신, HA 불필요 | 둘 다 사용 안 함 — 기본 `role: master`, 클러스터 없음 |
| 다중 머신, 리더 개념 없음 (각 데몬 독립) | 플릿 — 노드 등록, 노드 간 쿼리 수행 |
| 공유 권한 관찰이 필요한 다중 컨트롤러 | 선택적 PostgreSQL 리스 조정; 외부 부수 효과에는 여전히 수신자 펜싱(recipient fencing) 필요 |
| 중앙 마스터로 동기화되는 자율 에지가 있는 다중 리전 | 플릿 + master-slave 역할 패턴 (클러스터 불필요) |

## PostgreSQL 기반 권한 조정 {#postgresql-authoritative-coordination}

`LeaderElection`은 이제 선택적 `@omnitron-dev/titan-database/coordination` 공급자를 사용합니다. `titan_database_leases`의 한 행은 컨트롤러 ID, 각 프로세스 수명 주기마다 새로 발급되는 incarnation, 지속적인 10진수 epoch, 그리고 PostgreSQL에서 측정한 만료 시각을 기록합니다. 마이그레이션 `016_cluster_lease`는 Omnitron의 마이그레이션 파사드를 통해 이 테이블을 생성합니다. 공급자는 시작 시 테이블을 생성하지 않습니다.

이는 이전의 피어 선출(peer-election) 구현을 대체합니다. `requestVote` 및 `leaderHeartbeat`는 더 이상 RPC 메서드가 아닙니다. 원격 호출자는 스스로를 리더로 선언하거나, term을 변경하거나, 선출을 억제할 수 없습니다. 남아 있는 모든 클러스터 RPC 메서드는 인증된 권한을 요구합니다.

획득(acquisition)과 갱신(renewal)은 동기적으로 커밋됩니다. 경합자(contender)들은 동일한 데이터베이스 행을 통해 직렬화되며, 리스를 해제할 때는 행을 삭제하는 대신 epoch를 보존합니다. 새 소유자는 더 높은 epoch를 받습니다. 만료된 그랜트(grant)는 갱신할 수 없으며, 이전 소유자는 후속 소유자의 리스를 해제할 수 없습니다. 10진수 문자열은 JavaScript의 안전한 정수 범위를 초과하는 epoch도 보존합니다.

PostgreSQL은 [충돌 인지 삽입(conflict-aware insertion)](https://www.postgresql.org/docs/current/sql-insert.html),
[행 잠금(row locking)](https://www.postgresql.org/docs/current/explicit-locking.html) 및
[데이터베이스 클록(database clock)](https://www.postgresql.org/docs/current/functions-datetime.html)을 제공합니다.
모든 경합자는 동일한 쓰기 가능한 데이터베이스를 사용해야 합니다. 데이터베이스의 복구/장애 조치 정책은 커밋된 epoch를 반드시 보존해야 합니다. 이는 데이터베이스 기반 조정이지, 독립적인 Raft 쿼럼이나 복제된 Omnitron 명령 로그가 아닙니다.

### 권한 및 효과 펜싱 {#authority-and-effect-fencing}

워커는 컨트롤러의 Ed25519 서명을 검증하고 쓰기 가능한 PostgreSQL 프라이머리에서 현재 리스를 읽은 후에만 관리형 스택 중지를 허용합니다. 서명된 계획은 등록된 클러스터 및 노드, 소스 프로젝트 및 스택, 소유자 리비전, 애플리케이션 세대(generation), 불변 컨테이너 ID 및 만료 시각을 바인딩합니다. 워커는 수락한 가장 높은 epoch를 지속 상태에 기억합니다. 또한 애플리케이션 종료, 인프라 회수 및 컨테이너 제거 사이마다 권한을 다시 확인합니다. 리스가 유실되면 부분 중지 상태로 남을 수 있습니다. 계속 진행하기 전에 노드별 결과를 점검하고 현재 리더로부터 새 계획을 받아야 합니다. 소유권 이전 전에 허용된 작업은 완료될 수 있습니다. 연결할 수 없는 노드는 미확인 상태로 남습니다.

동일한 PostgreSQL 트랜잭션 내부의 효과에는 `PostgresLeaseStore.withLease`를 사용하십시오. 수신자 프로토콜은 `stack.stop` 및 `stack.resume-installed`를 지원합니다. 복구는 마지막 노드 중지, 애플리케이션 세대, 보존된 릴리스, 실행 구성 및 배치를 새로운 서명된 작업에 바인딩합니다. 각 노드는 소유자를 열기 전과 각 실행을 디스패치하기 전에 활성 리스를 확인합니다. 이미 허용된 실행은 리더십 이전 중에도 완료될 수 있습니다. 이후의 실행에는 현재 권한이 필요합니다. 복구 계획에는 5분의 허용 창(admission window)이 있습니다. 새 배포와 인프라 프로비저닝에는 별도의 수신자 어댑터가 필요합니다. [설치된 애플리케이션 재개](./projects.md#resume-installed-applications)를 참조하십시오. 상태 저장(stateful) 장애 조치에는 추가로 데이터 서비스가 강제하는 펜스(fence)가 필요합니다. [배포 게이트](./release-readiness.md)를 참조하십시오.

컨트롤러는 단조 시간(monotonic time)과 호스트 일시 중지에 대비한 월 클록(wall-clock) 만료 가드를 사용하여(그리고 리스를 연장하기 전에 `NodeLease.authorizeRenewal`을 확인하여) 데이터베이스 요청 **이전**부터 로컬 신선도(freshness)를 제한합니다. 지연된 응답은 새로운 전체 수명을 시작할 수 없습니다. 데이터베이스 장애, 갱신 유실 또는 만료된 확인이 발생하면 컨트롤러는 팔로워가 됩니다. 대기 중인 요청은 종료나 운영자가 요청한 스텝다운(step-down) 이후에 컨트롤러를 다시 활성화할 수 없습니다.

### 컨트롤러 또는 워커 등록 {#enroll-a-controller-or-worker}

공유 권한 데이터베이스에 Omnitron 마이그레이션 `016_cluster_lease`를 적용하십시오.
`OMNITRON_CLUSTER_DATABASE_URL`로 데몬 서비스 환경을 구성하십시오.
컨트롤러에는 `titan_database_leases`에 대한 `SELECT`, `INSERT` 및 `UPDATE` 권한을 부여하십시오.
워커에는 `SELECT`만 필요합니다. 원격 연결에는 `sslmode=verify-full`이 필요합니다.
승인된 리스 쓰기를 보존하는 데이터베이스 장애 조치 정책을 사용하십시오.

인스턴스의 비공개 `$OMNITRON_HOME/config.json`에 다음 필드를 설정하십시오.
참여자 전체에 동일한 클러스터 ID를 사용하고, 설치마다 고유하고 안정적인 수신자 ID를 사용하십시오. 각 대상의 일치하는 `nodeId`를 스택 토폴로지에 고정하십시오. 노드의 주소는 할당을 수락한 ID와 독립적으로 변경될 수 있습니다.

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

두 타이밍 필드는 선택 사항입니다. 각 리스는 최소 세 번의 하트비트 간격을 포괄해야 합니다. 컨트롤러는 선출을 위해 로컬 플릿 ID도 필요합니다. 워커의 지속적인 등록 상태는 재시작 시 구성이 누락되거나 ID가 다르면 거부합니다. 일반적인 단일 컨트롤러 플릿은 기본 비활성화 모드를 사용할 수 있습니다.

## `OmnitronCluster` RPC 서비스 {#omnitroncluster-rpc-service}

| 메서드 | 권한 | 효과 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 또는 컨트롤 플레인 서비스 | 조정 상태, 권한 사유, epoch, 관찰된 리더 및 리스 신선도 |
| `stepDown()` | administrator | 로컬에서 강등하고 이 epoch를 해제한 뒤, 다시 경합하기 전에 한 리스 간격만큼 대기 |
| `isLeader()` | viewer/operator/admin 또는 컨트롤 플레인 서비스 | 이 컨트롤러가 현재 확인된 유효한 그랜트를 보유하고 있는지 여부 |

```bash
omnitron cluster status
omnitron cluster step-down
```

상태에는 `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` 및
이 백엔드가 지원하는 수신자 작업 목록인 `fencedOperations`가 포함됩니다.
자동화에서는 `omnitron --json cluster status`를 사용하십시오. `participant`는 컨트롤러, 등록된 워커 및 독립 실행형 데몬을 구분합니다. 워커는 등록된 ID를 보고합니다. 진단 서비스가 없는 레거시 피어는 알 수 없는 참여 상태와 0이 아닌 CLI 종료 상태를 반환합니다. 복구 사전 점검(preflight)은 프로세스 소유자의 기능과 보존된 증거를 별도로 확인합니다.
`term`은 10진수 epoch 문자열이며, 관찰된 권한이 없으면 `null`입니다.
만료된 관찰에는 `leaderId`가 없습니다. 이전의 `votedFor` 필드는 제거되었습니다.
CLI는 Console의 노드 진단에 반환되는 것과 동일한 권한 및 사유를 보고합니다.

리스 해제를 확인할 수 없는 경우 스텝다운은 실패를 보고합니다. 로컬 컨트롤러는 강등된 상태를 유지하며 데이터베이스 리스는 정상적으로 만료됩니다. 다른 컨트롤러가 이미 인계받았다고 절대 주장하지 않습니다. 또한 프로세스 종료 시 권한을 해제하기 전에 대기 중인 획득/갱신 결과를 무효화합니다.

### 업그레이드 경계 {#upgrade-boundary}

백엔드를 교체하기 전에 추가 스키마 확장을 준비하고 검증된 롤백 아티팩트를 보존하십시오. 기존 master/slave 프로세스에는 클러스터 조정을 활성화할 필요가 없습니다. 활성화된 컨트롤 플레인에서 레거시 피어 선출 컨트롤러와 리스 컨트롤러를 혼합하지 마십시오. 새로운 조정 모드를 허용하기 전에 모든 참여자에서 레거시 선출을 비활성화하십시오. 이 변경만으로는 실행 중인 워크로드가 이전되거나 상태 저장 장애 조치가 안전함이 입증되지 않습니다.

## 구성 동기화 — `ConfigSyncService` {#config-sync--configsyncservice}

컨트롤러에서 클러스터 시작이 성공하면 데몬이 구성 해시 추적기를 생성합니다.
추적기는 비교 및 동기화 도우미를 노출합니다. 컨트롤러 간 ecosystem 파일의 자동 배포는 데몬 시작에 연결되어 있지 않습니다. 검토된 선언을 모든 컨트롤러에 독립적으로 프로비저닝하십시오.

## `OmnitronFleet` RPC 서비스 — 노드 인벤토리 {#omnitronfleet-rpc-service--node-inventory}

클러스터와는 별개입니다. 플릿은 등록된 노드들의 집합일 뿐이며,
리더 선출이 필요하지 않습니다.

| 메서드 | 권한 | 효과 |
| ------ | ---- | ---- |
| `listNodes()` | viewer | 등록된 모든 플릿 노드 |
| `getNode({nodeId})` | viewer | ID로 단일 노드 조회 |
| `getSummary()` | viewer | 집계 상태 및 개수 |
| `registerNode(registration)` | operator | 플릿에 노드 추가 |
| `removeNode({nodeId})` | operator | 제거 |
| `setRole({nodeId, role})` | operator | 승격 / 강등 |
| `drainNode({nodeId})` | operator | 엔드포인트 배치 보류 설정 (`{ success, drainRevision }`); 실행 중인 프로세스는 계속 유지 |
| `resumeNode({nodeId, drainRevision})` | operator | 노드 하트비트가 유효하고(`<= 30s`) `drainRevision`이 일치할 때 배치 보류 해제 |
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

`FleetSummary`는 온라인/오프라인 개수와 함께 `drainingNodes`도 보고합니다. 드레이닝(draining)은 해당 정확한 엔드포인트(대소문자를 구분하지 않는 `host` + `port`)에 허용 보류(admission hold)를 설정하여 새 배치는 해당 엔드포인트를 건너뛰고, 실행 중인 워크로드는 명시적으로 마이그레이션되거나 중지될 때까지 온라인 상태를 유지하도록 합니다.

### 플릿 활성 상태 {#fleet-liveness}

마스터 스케줄러는 구성된 상태 점검 간격마다 등록된 자신의 행을 업데이트합니다. 원격 상태와 연결성은 등록된 노드에 대한 점검 및 인증된 메시(mesh) 관찰에서 비롯됩니다. 호출자는 임의의 노드 ID를 제공하여 해당 노드의 활성 상태(liveness)를 업데이트할 수 없습니다.

플릿의 오프라인 감지 임계값은
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(기본값 `90_000 ms`)에 의해 결정됩니다.

## `OmnitronNodes` — 확장 노드 관리 {#omnitronnodes--extended-node-management}

플릿 서비스는 라이브 레지스트리를 보유하며, `OmnitronNodes`는
**등록된 인벤토리**(선언된 노드, SSH 자격 증명, 상태 기록)를 보유합니다. 두 서비스는 일부 겹치지만 서로 다른 목적을 수행합니다.

주요 메서드 범주:

- **인벤토리**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **연결성**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **기록**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **점검 구성**: `getCheckConfig`, `setCheckConfig`
  (ping/SSH/omnitron 타임아웃).
- **Linux 롤아웃 및 등록 (admin)**: 제공, 미리보기, 전환 및 사용자 쌍 작업과 함께 `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` (총 56개 공개 메서드).

### 가동 시간 막대 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})`는
시간 세그먼트로 버킷화된 과거 상태 기록을 반환합니다. 웹 앱은
이를 녹색/노란색/빨간색 가용성 막대에 사용합니다.

| 매개변수 | 기본값 (RPC 메서드) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (버킷당 5분) |

각 버킷은 ping / omnitron 가동 시간을 `0.0–1.0`
백분율로 보고합니다. (데몬의 health-monitor 워커는 더 긴
보존 기간(`retentionDays: 90`, `uptimeIntervalMs:
86_400_000`)을 유지하지만, 이는 점검 저장소를 제어할 뿐 이 메서드의
기본 윈도우 설정에는 적용되지 않습니다.)

## 상태 동기화 — `OmnitronSync` 서비스 {#state-sync--omnitronsync-service}

마스터-슬레이브 복제 메커니즘입니다. 슬레이브는 메트릭, 로그, 트레이스 및 알림 이벤트를 로컬에 수집합니다. 마스터는 인증된 Netron 연결을 통해 15초마다 배치를 가져와 수집(ingest)한 뒤, 수락되었거나 중복되었거나 명시적으로 폐기된 ID에 대해 수신 확인(acknowledge)을 전송합니다. 실패한 항목은 대기 상태로 남습니다.

| 메서드 | 동작 |
| ------ | ------ |
| `drainBuffer({limit?})` | 슬레이브 측: 주기적 동기화를 기다리지 않고 대기 중인 데이터를 가져옵니다 |
| `ackDrained({ids, receipt?})` | ID를 원자적으로 해제하고 커밋됨, 폐기됨 또는 미검증 결과를 기록합니다 |
| `getSyncStatus()` | 측정된 큐 바이트/경과 시간, 내구성 있는 수신 영수증 이력, 연속 진행 상태 및 기록된 손실을 반환합니다 |

보존된 이력을 다루려면 [컨트롤러 대조](#reconcile-historical-metric-receipts)를 통해 `readUnverifiedMetrics` 및 `acknowledgeReconciliation`을 사용하세요. 머신 전용 메서드인 `issueAlertDrill`과 `inspectAlertDrill`은 [알림 전달 훈련](./observability.md#alert-drill)의 워커 측 기능을 제공합니다.

### 연결 자격 증명 {#connection-credentials}

등록된 노드의 경우 컨트롤러는 항상 데몬으로 Xec SSH 터널을 열고, 숫자 루프백 리스너에만 베어러 토큰을 제시합니다. 도달 가능한 공용 TCP 포트만으로는 활성 상태 프로브(liveness probe)만 허용됩니다. 내장 메시 다이얼러(mesh dialer)는 각 노드에 대해 5분 유효 기간의 `service_role` 자격 증명을 발급합니다. 만료 30초 전에 동일한 Netron 피어에서 해당 자격 증명을 갱신하며, 동시 호출과 하트비트 읽기를 병합 처리합니다. SSH 터널과 실행 중인 작업은 그대로 유지됩니다. 노드는 매 호출마다 서명된 신원과 만료 여부를 독립적으로 검사합니다.

자격 증명 갱신에는 10초의 데드라인이 적용됩니다. 갱신에 실패하면 대기 중인 작업의 디스패치를 막고 새 자격 증명으로 재연결하며, 애플리케이션 변경(mutation)을 재실행하지는 않습니다. 서명이 거부되면 캐시된 노드 서명 시크릿을 삭제하지만, 전송 타임아웃 발생 시에는 시크릿이 잘못되었다고 간주하지 않습니다. 메시 상태는 자격 증명 원문 없이 `credentialExpiresAt`, `credentialRefreshedAt` 및 `lastCredentialError`를 노출합니다. CLI와 Console은 만료된 신원과 정상적으로 인증된 연결을 구분하여 표시합니다.

호출별 토큰 만료를 도입할 때는 노드보다 마스터를 먼저 업데이트해야 합니다. 구버전 마스터는 승인된 피어의 신원을 갱신할 수 없기 때문입니다. 커스텀 다이얼러는 `refreshCredential` 및 `expiresAt`을 제공할 수 있으며, 갱신 불가능한 자격 증명은 만료 후 새 연결이 필요합니다. 인증되지 않은 일반 연결은 활성 상태 프로브는 수행할 수 있지만 복제는 수행할 수 없습니다.

메시 인증을 위해서는 원격 데몬이 유한한 만료 시간을 가진 `service_role` 주체(principal)를 확인해야 합니다. 핑(ping)은 도달 가능성을 검증합니다. 승인을 위한 릴리스 버전 조회, 아웃박스(outbox) 폴링 및 명령 발급은 모두 인증된 피어를 필요로 합니다. 동일한 데몬 주소를 가리키는 여러 노드 ID가 등록되어 있으면, 등록이 명확해질 때까지 해당 주소는 제어에 사용할 수 없습니다.

스택 배포는 메시와 동일한 등록된 데몬 호스트, 포트 및 선택적 노드 ID를 사용합니다. 레지스트리 또는 신뢰 저장소(trust-store) 오류가 발생하면 SSH 디스패치 전에 배포가 중단됩니다.

SSH 부트스트랩의 경우, 승인하기 전에 관측된 호스트 지문(fingerprint)을 독립적으로 신뢰할 수 있는 사본과 비교하세요. 자동화는 정확한 호스트, SSH 포트 및 사용자에 대해 등록된 핀(pin)을 사용합니다. 핀이 없는 경우 Xec은 컨트롤러 계정의 `known_hosts`에 일치하는 기존 항목이 있는지 요구합니다. 새 머신이 자격 증명을 받으려면 먼저 명시적인 신뢰 결정이 필요합니다. [호스트 키 검사 및 승인하기](./terminal.md#verify-the-host-before-connecting)

### 동기화 설정 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

**최종 일관성(eventually consistent)** 복제를 위해 설계되었습니다:
- 슬레이브는 활성화된 데이터 카테고리를 `synchronous=FULL` 설정의 로컬 SQLite WAL에 버퍼링합니다. 구성된 바이트 예산에 따라 전달되지 않은 가장 오래된 항목이 축출(evict)될 수 있으며, 이러한 손실은 기록됩니다.
- 인증된 재연결 후 마스터 가져오기가 재개되며, 실패한 항목은 버퍼에 남아 있습니다.
- 연결 재시도는 지수 백오프(exponential backoff)를 사용하며, 애플리케이션 프로세스는 독립적으로 계속 실행됩니다.
- 멱등성(idempotent) 배치를 사용하므로 재시도에 안전합니다.
- 충돌 해결: 설정에 대해서는 마스터 타임스탬프가 우선하며, 슬레이브 데이터는 추가 전용(append-only)입니다.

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

마스터가 오프라인이더라도 슬레이브 애플리케이션은 독립적으로 계속 동작합니다. 복제는 구성된 버퍼 예산까지 데이터를 보존합니다. 마스터가 복구되면 이후의 스위프(sweep) 주기에 대기 중인 데이터가 소진되며, 상태에는 발생한 손실에 대한 증거도 함께 보존됩니다.

### 연결, 백로그 및 전달 상태 분리 해석 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>`와 Console의 노드 세부 정보는 브라우저 안전(browser-safe) 진입점인 `@omnitron-dev/omnitron/sync-reading`을 통해 동일한 해석 방식을 사용합니다:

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

연결된 RPC 채널은 도달 가능성을 증명할 뿐 복제를 보장하지는 않습니다. 마스터가 진행 상태를 보고하려면 최신 상태가 필요합니다. 빈 큐는 소진됨(drained)을 의미하며, 최근 수신 확인과 함께 생성된 지 얼마 안 된 큐는 잘 따라가고 있음(keeping up)을 의미합니다. 오래된 대기 데이터는 따라잡는 중(catching up)이며, 최근 수신 확인이 없는 큐는 뒤처짐(behind) 상태입니다. 호스트 시계 오차(clock skew)로 인해 허위 지연이 계산되지 않도록 지속 시간은 소스 노드에서 측정됩니다.

새 노드는 정확한 UTF-8 페이로드 바이트를 보고합니다. `bufferSize`는 대기 중인 페이로드를 포함하며, `retainedBufferSize`는 보존 기간 만료를 기다리는 해제된 항목까지 포함합니다. 두 값 모두 SQLite 파일 자체나 인덱스, WAL의 파일 시스템 크기가 아닙니다. 트랜잭션 트리거와 인덱스 탐색(indexed seek)으로 유지되는 싱글톤이 매 폴링마다 전체 큐를 스캔하지 않고도 상태를 제공합니다. 레거시 스키마는 측정된 폴백(fallback)을 사용합니다.

선택적 `evidence` 객체는 데몬 교체 및 일반 보존 주기를 거쳐도 유지됩니다:

| 필드 | 의미 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 기록된 이력의 범위입니다. 이보다 이전 데이터에 대해서는 보장을 추론하지 않습니다 |
| `producedThrough` | 이 버퍼에서 생성된 가장 높은 로컬 시퀀스입니다 |
| `releasedThrough` | 더 이상 대기 중이 아닌 연속 시퀀스입니다. 폐기 또는 축출 항목을 포함할 수 있습니다 |
| `committedThrough` | `firstTrackedId`부터의 연속적이고 내구성 있는 페이로드 수신 영수증 범위입니다. 대기 중, 미검증 또는 손실 항목에서 멈춥니다 |
| `committedRows` | 초기 데이터베이스 커밋 또는 이후의 페이로드 기반 대조로 확인된 항목 수입니다 |
| `discardedRows` | 거부 사실을 기록한 후 해제된 영구 거부 항목 수입니다 |
| `unverifiedRows` | 내구성 있는 페이로드 증명이 없는 해제된 항목 수입니다 |
| `evictedRows` | 로컬 버퍼 한도로 인해 제거된 미전달 항목 수입니다 |
| `lastCommittedAt`, `lastLossAt` | 확인된 커밋 및 알려진 손실에 대한 영속화된 타임스탬프입니다 |
| `reconciliation` | 이후의 `verifiedRows`, `restoredRows`, `lastReconciledAt` 및 증명 범위(`master` 또는 `source`)입니다 |

`unverifiedRows` 카운트가 0이라는 것은 `firstTrackedId`부터 시작하는 현재 기록된 에포크(epoch)에 대해서만 적용됩니다. 오래된 버퍼 행은 수신기(receiver)가 영수증 회계(receipt accounting) 도입 이전 버전이었기 때문에 `syncOutcome = NULL`을 가질 수 있습니다. 이러한 부재는 영속성이나 손실 중 어느 쪽도 입증하지 않으며, 이 대조 경계(frontier) 바깥에 있으므로 암묵적으로 인증되지 않습니다.

이 시퀀스 필드들은 정수 정밀도를 유지하기 위해 문자열로 표현됩니다. 첫 번째 추적 항목 이전의 경계는 아직 연속된 수신 영수증이 입증되지 않았음을 의미합니다. 카운터는 명시된 추적 에포크에 적용됩니다. 큐가 비어 있더라도 손실 기록은 계속 표시되며, 재시작이나 보존 패스(retention pass)가 이를 지워서는 안 됩니다.

마스터는 데이터와 동일한 트랜잭션 내에서 각 영수증의 결과를 영속화합니다. 응답이 유실되어 배치가 반복되더라도 해당 결과는 유지되므로, 이전에 폐기된 항목이 커밋된 중복 항목이 되는 일은 없습니다. 폐기 기록에 실패하면 소스는 해당 항목을 대기 상태로 유지합니다. 마이그레이션 `015_persistent_metrics`부터 메트릭은 동일한 트랜잭션 내에서 Titan의 PostgreSQL 어댑터를 통해 기록됩니다. 따라서 성공적인 영수증은 페이로드와 원장 항목이 모두 커밋되었음을 증명합니다. 원래의 측정 타임스탬프와 인증된 소스 노드는 그대로 보존됩니다.

업데이트된 슬레이브 데몬에서는 Titan의 SQLite 어댑터가 차트 이력과 복제 아웃박스를 하나의 트랜잭션으로 기록합니다. 아웃박스 쓰기가 실패하면 둘 다 롤백되며, 동일한 샘플 ID로 재시도해도 중복이 큐에 추가되지 않습니다. 이는 지연된 샘플을 누락할 수 있었던 폴링 워터마크 방식을 대체합니다. 차트 보존 정책은 전달되지 않은 아웃박스 항목을 절대 제거하지 않습니다.

과거의 `unverifiedRows`는 업그레이드로 인해 자동으로 승격되지 않습니다. 이전의 인메모리 대상은 원본 샘플을 영속화하지 않은 채 값을 수신했을 수 있습니다. 구버전 노드도 새로운 내구성 있는 영수증을 즉시 받을 수는 있지만, 원자적 로컬 아웃박스를 사용하려면 자체 백엔드 업데이트가 필요합니다. 버퍼 한도와 알려진 손실 카운터는 계속 적용됩니다. 자세한 내용은 [메트릭 영속성 진단](./observability.md#metric-persistence-and-confirmation)을 참조하세요.

### 과거 메트릭 수신 영수증 대조 {#reconcile-historical-metric-receipts}

보존 및 해제된 메트릭 항목을 검사하려면 `omnitron --json node reconcile <node>`를 사용하세요. 식별된 이력을 복구하려는 경우 `--restore`를 추가합니다. 페이지는 항목 수와 바이트 수로 제한되며, 소스 에포크/경계를 고정하고 키셋 커서(keyset cursor)를 반환합니다. 일반 수집 및 복제는 독립적으로 계속 실행됩니다.

샘플은 메트릭 이름, 애플리케이션, 소스 노드, 레이블, 원본 타임스탬프 및 값이 모두 일치할 때만 일치하는 것으로 간주됩니다. 리샘플링된 차트는 정확한 소스 샘플이 아닙니다. 서로 다른 내용으로 동일 식별자를 재사용하면 트랜잭션이 실패합니다. 누락된 이력은 일반 수집과 동일한 안정적인 샘플 식별자 및 Titan PostgreSQL 어댑터를 사용하여 복원됩니다. 과거 시점을 복원하더라도 최신 게이지 값은 덮어쓰지 않습니다.

마스터의 `sync_reconciliations` 저널은 새로운 `present` 또는 `restored` 증명, 페이로드 해시, 샘플 식별자, 소스 에포크, 원래 원장 결과, 영수증 ID 및 검증 시간을 기록합니다. 복원된 샘플, 증명 및 요약 카운터는 함께 커밋됩니다. 원래의 `sync_ingested` 기록은 보존됩니다. 오늘 수행한 복구가 레거시 수신기가 최초 전달 시점에 데이터를 커밋했음을 증명하는 것은 아니기 때문입니다.

소스 측에서는 증명이 여전히 보존되어 있는 불변 페이로드 및 에포크와 일치해야 합니다. 소스 저널과 `unverifiedRows` 감소 및 `committedRows` 증가는 하나의 SQLite WAL/FULL 트랜잭션으로 커밋됩니다. 수신 확인은 소스 스냅샷을 읽기 전에 SQLite 쓰기 잠금을 예약하므로, 동시 실시간 수집이 지연된 읽기-쓰기 업그레이드를 무효화할 수 없습니다. 원래의 `syncOutcome`과 `syncedAt`은 변경되지 않습니다. 페이지 반복이나 응답 유실로 인해 항목이 두 번 계산되거나 복원될 수 없습니다. 실패 후에는 동일한 커서로 재시도하면 되며, 큐 재설정이나 데이터베이스 복원은 필요하지 않습니다. 다른 카테고리, 프루닝(pruned)된 페이로드, 거부된 항목, 충돌하는 콘텐츠 및 다른 에포크는 이 메트릭 복구 경로로 인증할 수 없습니다.

선택적 저널은 Titan/Kysera를 통해 공개 Omnitron 마이그레이션 러너를 사용하여 자체 체크섬된 `sync_reconciliation_migrations` 이력을 유지합니다. 두 개의 테이블을 추가하며 코어 레지스트리는 변경하지 않습니다. 동일한 코드로 빌드된 검토된 워커는 애플리케이션 소유권이나 서비스 유닛을 변경하지 않고도 실행 중인 데몬과 나란히 구버전 노드를 대조할 수 있습니다. 워커를 고정 및 검증하고, 노드의 기존 네이티브 종속성을 사용하며, 먼저 구버전 런타임으로 데이터베이스를 다시 여는 테스트를 수행하세요. 일반 CLI는 RPC를 사용하며 워커를 암묵적으로 설치하지 않습니다.

복원은 `monitoring.metrics.historyMaxAge`를 준수하며, 이미 커밋되었다가 보존 기간 만료로 사라진 데이터를 조용히 부활시키지 않습니다. 증명은 과거 커밋 사실을 기록할 뿐, 무기한 페이로드 보존이나 복제본/백업 가용성을 의미하지는 않습니다. 증명 저널은 전체 페이로드 없이 해시와 식별자만 차트 및 큐 보존 주기와 독립적으로 유지합니다. 미해결 과거 공백이나 기록된 손실이 남아 있는 동안 연속 경계는 보수적으로 동작하며 이전 경계에 머물 수 있습니다. 모든 공백이 해소되고 알려진 손실이 남아 있지 않을 때만 불확실성을 넘어 전진합니다. CLI와 Console은 검증/복원된 카운트와 미해결 이력을 구분하여 표시하며, 읽을 수 없는 증명 저널은 명시적 진단 오류로 남습니다.

### 전송 영수증 이전의 이력 {#history-before-delivery-receipts}

`firstTrackedId` 이전의 데이터에는 원본 지속 전송 증명(durable delivery proof)이 없습니다. 일반적인 `node reconcile` 명령은 의도적으로 추적된 경계(tracked frontier) 내부에만 머무릅니다. 별도의 보존 이력 감사(retained-history audit)를 수행하면 기존 주장을 다시 쓰거나 해당 경계를 뒤로 이동하지 않고도 현재 무엇이 존재하는지 확인할 수 있습니다.

레거시 이력을 복구할 때는 다음 순서를 따르십시오.

1. 큐 보존 정책으로 인해 더 많은 증거가 제거되기 전에 원본 노드에서 일관된 SQLite 스냅샷을 보존하십시오. 오래된 스냅샷과 PostgreSQL 백업의 목록을 작성하고, 검증 데이터베이스와 인위적인 스모크 테스트 레코드는 제외하십시오.
2. 중복되는 소스 ID를 전체 콘텐츠와 대조하여 검증하십시오. 반복된 스냅샷은 원본 버퍼 시퀀스 또는 로그 UUID를 기준으로 합집합(union)으로 병합하십시오. 소스 파일 해시, 정확한 시간 범위, 행 수 및 누락된 시퀀스 범위를 기록하십시오.
3. 대상(destination)과 대조하여 제한된 페이지를 검사하십시오. 메트릭은 원본 이름, 값, 타임스탬프 및 정규화된 레이블과 일치해야 합니다. 리샘플링된 게이지는 원본 측정값이 아닙니다. 이전 SQLite 로그는 전송된 마이크로초 시퀀스 대신 밀리초 단위를 보존했으므로, 모든 구조화된 필드와 동일한 레코드 수를 포함하여 보존된 정밀도 수준에서 비교하십시오.
4. 복구 대상에 해당하는 누락된 레코드만 복원하십시오. `reconcileHistoryPage`는 Titan의 PostgreSQL 트랜잭션 어댑터를 사용하며, 페이로드, 페이지 증명 및 진행률 카운터가 지속성 있는 PostgreSQL 설정과 함께 커밋됩니다. 검토된 유지보수 워커에서는 인증된 전송(authenticated transport), 네이티브 런타임 및 메모리/페이지 예산을 명시적으로 유지하십시오. 데몬은 이를 암묵적으로 설치하거나 실행하지 않습니다.
5. 복구 후 읽기 전용 콘텐츠 비교를 다시 수행하십시오. 해결되지 않은 범위나 정밀도 제한 사항을 포함하여 스냅샷과 감사 보고서를 보존하십시오.

원시 파일(raw file)은 데이터베이스 스냅샷에 없는 추가 이벤트를 제공할 수 있습니다. 활성 파일의 고정 바이트 범위를 포함하여 해당 호스트에 원본 파일을 보존하십시오. 신뢰할 수 있는 절대 타임스탬프와 모호하지 않은 이벤트 ID를 가진 레코드만 가져오십시오. 삽입하기 전에 전체 구조화된 콘텐츠와 기존 이벤트의 시간 및 메시지를 모두 확인하십시오. 메타데이터 불일치는 명시적으로 미해결 사례로 처리해야 하며, 중복을 추가하거나 이전 행을 덮어쓸 수 있는 근거가 되지 않습니다. 날짜가 없는 줄과 불완전한 여러 줄 레코드는 아카이브 상태로 유지하십시오. 물리적 줄 수는 손실된 이벤트 수가 아닙니다.

시간/메시지 충돌은 추가적인 ID 증거가 있을 때만 해결할 수 있습니다. 예를 들어, 인접한 두 수명 주기 레코드가 동일한 밀리초에 서로 다른 `workerId` 값을 지정할 수 있습니다. 이를 두 개의 별개 이벤트로 처리하기 전에 원본 줄, 해시 및 저장된 모든 필드를 비교하십시오. 메타데이터 값이 다르다는 이유만으로는 해당 이벤트가 누락되었는지 아니면 동일한 이벤트가 변환된 것인지 판단할 수 없습니다.

검토된 복구 작업은 `resolvesGap`을 포함한 새 `HistoryManifest`로 기록하십시오. 여기에는 `sourceId`, `gapIndex`, `gapDigest`(`historyGapDigest`에서 생성), `evidenceDigest` 및 간결한 `explanation`이 포함됩니다. 참조 대상은 동일한 노드 및 카테고리에서 이미 검증된 소스와 일치해야 하며, 알려진 양수의 공백(gap) 수가 새 소스의 예상 수와 같아야 합니다. 원본 매니페스트와 페이지 증명은 변경되지 않은 상태로 유지됩니다. 알 수 없는 수, 변경된 지문(fingerprint), 경합하는 복구 작업 및 만료된 레코드는 공백을 닫을 수 없습니다. 예상되는 모든 행과 올바른 해시 체인을 갖춘 최종 트랜잭션만이 별도의 복구 증명을 노출합니다. 이는 검토된 유지보수 작업이며, 임의의 해결 플래그를 수락하는 새로운 RPC가 아닙니다.

`sync_history_sources`는 불변 매니페스트와 진행 상태를 저장하고, `sync_history_pages`는 정렬된 페이지 해시와 커밋 결과를 저장합니다. 이들의 별도 체크섬 검증 마이그레이션 이력은 Omnitron/Titan/Kysera 러너를 사용합니다. 페이지는 해시 체인을 형성하며, 최종 다이제스트와 총 행 수는 소스 매니페스트와 일치해야 합니다. 응답이 손실된 경우 동일한 페이지를 다시 재생할 수 있지만, 변경된 데이터, 끊어진 체인 또는 충돌하는 ID가 있으면 트랜잭션이 실패합니다. 부분 가져오기는 명시적으로 부분 완료 상태로 남습니다. 일반 수집(ingestion), 라이브 게이지, 소스 카운터 및 애플리케이션 소유권은 영향을 받지 않습니다.

`omnitron node check <node>`로 적용 범위를 검사하거나 Console 노드 진단에서 **History before receipts · coverage and gaps**(영수증 이전 이력 · 적용 범위 및 공백)를 확장하여 확인하십시오. 두 방식 모두 동일한 `history` DTO를 읽으며, 여기에는 소스 시간 범위, 확인된/예상 행 수, 존재하는/복원된 수, 검증 시간, 보존된 타임스탬프 정밀도 및 명시적 공백이 포함됩니다. 복구된 공백은 `resolved` 아래에 설명, 검증 시간 및 별도의 소스 ID를 표시하며, 미해결 공백은 계속 표시됩니다. 검증된 소스 범위가 그 이전 이력까지 보증하지는 않습니다. 알 수 없는 수의 누락된 행은 계속 알 수 없는 상태로 남으며, 빈 큐가 이를 0으로 바꿀 수는 없습니다.

복구 중에는 구성된 보존 정책을 준수하십시오. 메트릭 복구는 이력 보존 기간(history horizon)을 벗어난 포인트를 거부합니다. 선택된 로그 보존 기간(log horizon)을 벗어난 누락 로그는 `expiredRows`로 계산되어 보존된 소스 아카이브에 남으며, 다시 삭제(prune)되기 위해 재삽입되지 않습니다. 커밋 증명은 특정 시점의 감사를 설명할 뿐 모든 페이로드의 영구 보존을 의미하지는 않습니다. 데이터베이스 백업은 라이브 테이블에 두 번째 복사본을 생성하지 않고도 기존 로그 UUID와 전체 콘텐츠를 독립적으로 증명할 수 있습니다.

### 재현 가능한 네이티브 노드 번들 {#reproducible-native-node-bundles}

네이티브 데몬 업데이트는 실행 중인 버전 옆에 준비하십시오. `package-lock.json`을 포함한 번들은 `npm ci --omit=dev`로 설치되며, 설치 프로그램은 후보 디렉터리를 게시하기 전에 해당 락 파일의 모든 변경을 거부합니다. 락 파일이 없는 이전 번들은 기존 설치 경로를 유지하지만, 전이적 의존성(transitive dependency) 버전이 고정되지 않습니다. 반복 가능한 플릿 롤아웃을 준비할 때는 락 파일을 포함하고 검증하십시오.

설치와 활성화는 분리되어 있습니다. 설치 단계에서는 아카이브 해시를 검증하고, 새로운 형제 디렉터리에 설치한 뒤, 해당 CLI를 실행하고 결과 의존성 트리를 기록합니다. 해당 버전을 재사용할 때는 전체 설치 영수증을 검증하며, 실행 중인 릴리스를 제자리에서(in place) 복구하지는 않습니다. 네이티브 의존성은 대상의 OS, 아키텍처 및 Node 런타임에 맞추어 빌드 및 테스트되어야 합니다. macOS용으로 동결된(frozen) 런타임은 Linux 번들이 아닙니다.

여전히 애플리케이션 프로세스를 소유하고 있는 데몬은 전체 노드 업데이트를 위해 제어된 재시작이 필요합니다. 먼저 실행 중이거나 중지된 정확한 애플리케이션 인벤토리, 프로젝트 부트 정책, 현재 프레임워크 버전, 서비스 유닛, 비공개 상태 및 복제 큐를 캡처하십시오. 각 애플리케이션은 의존성이 독립적인지 선언하거나 되돌릴 수 있는 프레임워크 바인딩 계약을 제공해야 합니다. 유지보수 전에 격리된 복사본에서 후보 바인딩과 이전 바인딩의 복원을 모두 검증하십시오. 롤백 중에는 애플리케이션 릴리스, 자격 증명 및 데이터를 보존하고, 백업 이후에 수집된 항목 위에 이전 복제 데이터베이스를 절대 복원하지 마십시오.

활성화하기 전에 Omnitron은 후보의 격리된 리더(reader), 서빙 중인 Node 실행 파일, 프리로드 인자, 작업 디렉터리 및 비공개 환경을 사용하여 이전에 온라인 상태였던 애플리케이션의 디스크상 부트스트랩 선언을 읽습니다. 읽기에 실패하면 프로세스를 중지하거나 의존성을 다시 바인딩하기 전에 전환이 거부되며, CLI와 Console은 동일한 업그레이드 실패 결과를 받습니다. 해당 환경은 노드에 남으며 인벤토리나 복구 영수증에 기록되지 않습니다. 동일한 부트스트랩 경로는 한 번만 확인하고, 오프라인 애플리케이션은 가져오지 않으며, 클래식 애플리케이션은 해당 바인딩 및 상태 계약의 적용을 그대로 받습니다. 읽기 작업에는 총 2분의 제한 시간이 있습니다. 이는 현재 애플리케이션 바인딩에 대해 로더를 검증하는 것이며, 격리된 복사본에서 후보 바인딩을 테스트하는 것을 대체하지는 않습니다.

선언 읽기가 모든 워커 모듈을 가져오는(import) 것은 아닙니다. 격리되거나 고정된(pinned) 애플리케이션 런타임을 전환하기 전에, 패키지 해시 및 네이티브 애드온뿐만 아니라 전체 물리적 npm 의존성 그래프도 검증하십시오. `process`, `buffer` 또는 `events`로 선언된 의존성은 Node에 동일한 이름의 내장 모듈이 있더라도 npm 패키지입니다. 내장 모듈로 대체하는 매니페스트는 해시 검사를 통과하더라도 `process/`와 같은 import에서 실패할 수 있습니다. 각 등록의 검증기(verifier)와 의존성 스냅샷을 해당 아티팩트와 함께 보관하고, 애플리케이션을 중지하기 전에 불완전한 스냅샷을 거부하십시오.

한 번에 하나의 노드만 업데이트하십시오. 다음 노드로 이동하기 전에 이전에 실행 중이던 모든 애플리케이션의 상태, RPC 인증 및 복제 진행 상황을 검증하십시오. 데몬이 실행 중이라는 사실만으로는 이 검사를 충족하지 않습니다. [백엔드 핸드오프 워크플로우](./backend-handoff.md)는 별도로 준비된 상주 소유자(resident-owner) 전환 이후에만 사용할 수 있으며, 일반 번들 업그레이드는 프로세스 소유권이나 시스템 계정을 암묵적으로 변경하지 않습니다.

### 롤링 업그레이드 및 데이터베이스 교체 {#rolling-upgrades-and-database-replacement}

마스터와 노드는 독립적으로 업그레이드하십시오. 새 마스터는 `committedIds`와 `discardedIds`가 포함된 버전 관리된 영수증을 첨부하며, 이전 노드는 추가 필드를 무시합니다. 새 노드는 여전히 이전 확인 응답(acknowledgement)을 수락하지만, 이를 미검증(unverified) 상태로 기록합니다. 커스텀 수신기로 푸시만 수행하는 워커는 컨트롤러를 업그레이드하기 전에 인증된 풀(authenticated pull)을 지원해야 합니다. 롤아웃을 계속 진행하기 전에 최신 메시 상태와 새 영수증을 확인하십시오.

SQLite 마이그레이션 중 기존 대기 ID는 변경되지 않은 상태로 유지됩니다. 새로 추가되는 항목은 전송 시(on the wire) 지속적인 무작위 버퍼 에포크(epoch)와 시퀀스를 사용합니다. 따라서 새 로컬 데이터베이스는 마스터 원장에서 이전 데이터베이스의 ID와 충돌할 수 없습니다. 다른 에포크에서 온 영수증은 거부됩니다. 데이터베이스 스냅샷을 복원하는 것은 새 데이터베이스를 생성하는 것과 같지 않습니다. 전체 상태를 함께 복원하고 마스터와 재생(replay)을 조율하십시오. 테이블을 수동으로 복사하거나 시퀀스를 재설정하지 마십시오.

SQLite 증거 저장소는 Titan과 Kysera가 지원하는 공개 Omnitron 마이그레이션 러너를 사용합니다. 스키마 변경과 마이그레이션 이력은 함께 커밋됩니다. 마이그레이션은 추가(additive) 방식이며 파괴적인 자동 롤백이 없습니다. 이전 버전의 마스터도 새 노드 배치를 확인 응답할 수 있지만, 해당 영수증은 미검증 상태로 남습니다. 노드가 에포크가 한정된(epoch-qualified) ID를 내보내기 시작한 후 바이너리를 다운그레이드하려면 명시적인 호환성 계획이 필요합니다. 이전 프로듀서는 숫자 ID로 되돌아가 대기 중인 항목을 다른 원장 키로 재전송할 수 있기 때문입니다. 백엔드 호환성 검사는 마스터와 로컬 노드 마이그레이션 레지스트리를 모두 포함합니다. 마스터 마이그레이션 `014_replication_receipts`는 이전 폐기(discard) 내역을 신뢰할 수 있게 추론할 수 없으므로 과거 결과를 미검증 상태로 표시합니다. 중복 제거 원장에는 보존 기간(retention window)이 있으며, 무제한 정확히 한 번(exactly-once) 아카이브가 아닙니다.

## Linux 시스템 업데이트 전달 {#linux-system-delivery}

등록된 Linux 호스트는 현재 서비스가 계속 실행되는 동안 검증된(qualified) 오퍼레이터와 호스트 플랜을 수신할 수 있습니다. 전달(delivery)과 활성화(activation)는 별도의 승인으로 취급합니다. 관리자 계정을 사용하고 각 호스트의 원본 인박스(inbox) ID, 매니페스트 다이제스트 및 리뷰를 보관합니다.

| 단계 | 명령 | 보관할 증빙 |
| --- | --- | --- |
| 호스트 식별 | `omnitron fleet rollout delivery-recipient <node>` | 고정된(pinned) 관리자 등록 정보입니다. 노드에 연결하지 않고 컨트롤러 레코드를 읽습니다. |
| 리시버 아카이브 승인 | `omnitron fleet rollout import-receiver-catalog <directory>` | 원본 아카이브의 로컬 카탈로그 리뷰 및 독립적인 검증(qualification) 증명입니다. |
| 리시버 바인딩 | `omnitron fleet rollout import-receiver <binding>` | 선택한 수신 대상(recipient)의 로컬 인박스 ID와 매니페스트입니다. |
| 리시버 설치 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review`는 다이제스트를 반환합니다. `install`과 `inspect`에는 해당 다이제스트와 원본 매니페스트가 필요합니다. 전송 전 및 압축 해제 후 볼륨 예산은 `/root` 및 `/root/.omnitron-maintenance/runtime/releases`에 `runtimeReserveBytes`(용량의 1/64, 1–8 GiB)와 아카이브, 검증기(verifier), 소스, 복사 및 반올림(rounding) 여유분을 예약합니다(전체 볼륨 측정값이 존재하는 경우 용량 부족 거부는 역할별 정확한 부족 바이트 수를 추가합니다). 확인된 복사 전 예약 거부는 `runtime-copy-refused`(`copy-refused.json`, 감사 항목 `refused-before-copy`)를 기록하며, 결과를 알 수 없는 빈 슬롯은 `passive-receiver-vacancy`(`replayAuthorized: false`)를 기록합니다. 원래 설치를 다시 실행(replay)하지 않고 미해결 패시브 리시버를 완료하려면 독립적으로 설치된 검사기(inspector)와 함께 `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...`를 사용합니다. 패시브 리시버 업로드를 폐기(retire)하면 영구적인 `upload-retired.json` 영수증이 기록되어 이후 카탈로그 스테이징이 일반 카탈로그 전송으로 폴백하기 전에 폐기된 슬롯에서만 `verify-tree`를 실행합니다. 설치는 런타임 선택을 변경하지 않습니다. |
| 오퍼레이터 또는 플랜 가져오기 | `omnitron fleet rollout delivery-import <binding>` | 각 전달마다 별도의 로컬 인박스 및 매니페스트입니다. |
| 입력 전달 | `omnitron fleet rollout delivery <operation> <inboxId>` | `review`에서 얻은 수신 대상 다이제스트를 보관합니다. 이를 `operator` 또는 `plan`과 이후의 `inbox-status` 또는 `inspect`에 사용합니다. 커널 카탈로그 스테이징(`stageCatalogRuntime`)은 동일한 바이트를 다시 업로드하지 않고 stdin을 통해 검증된 패시브 리시버가 보유한 `runtime.tgz`를 재사용합니다. |
| 전환 검토 | `omnitron fleet rollout system-transition prepare <inboxId>` | **플랜(plan)** 인박스, 해당 매니페스트, 수신 대상 리뷰 및 네이티브 선택 리비전을 사용합니다. 승인하기 전에 반환된 스택과 애플리케이션 및 컨테이너 수를 확인합니다. |
| 직접 전환 관찰, 봉인 또는 재검증 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview`는 보관된 런타임 프리뷰와 저장된 롤백 부트(`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`)를 검증합니다. `observe-prepare`는 prepare를 반복하지 않고 실패 시 제한된 단일 `refusal-<hostReview>-<uuid>.json` 진단을 표시합니다. `observe-external --review <sha256>`는 호스트의 승인된 `runtime update status --journal` 영수증 다이제스트를 사용하여 시도되지 않은 schema-5 플랜에서 독립적으로 완료된 직접 설치를 조정(reconcile)합니다. `system-seal`(또는 `xec update seal-deploy`)은 교체를 시작하지 않고 독립적인 검증된 오퍼레이터를 통해 미확인 직접 준비(preparation)를 봉인(seal)합니다. `system-revalidate`(또는 `xec update revalidate-deploy`)는 영구적인 시도/확인 응답/검증 항목(`node.system-transition.revalidate.<op>`)과 함께 독립적인 갱신 오퍼레이터를 통해 봉인된 보존 스택 실행 선택을 한 번 갱신합니다. |
| Linux user-manager 페어 | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 읽기 전용 등록 조회(`user-enrollment`, `schema: 1`, `activationAuthorized: false`), 검증된 user-manager 오퍼레이터 아카이브 배치(`xec host-operator --user-pair`), `userDeploymentPolicy` schema-1 플랜 관찰 및 전달, 그리고 승인된 상주(resident) user-pair 명령(`kind: 'user'`를 사용하는 `xec update deploy <policy>`) 실행 또는 관찰입니다. |

위 항목들은 명령 이름입니다. 필수 입력값은 고정된 CLI의 `--help`를 확인하세요. 검토된 전환을 요청할 수 있는 것은 전환의 `apply`뿐입니다. `apply`와 `recover` 모두 `--recipient-review`의 수신 대상 다이제스트 외에 `--review`의 원본 준비(preparation) 다이제스트가 필요합니다.

### 빈 Linux 호스트를 상주 슬레이브(resident slave)로 커미셔닝 {#commission-empty-linux-slave}

등록된 `root` SSH 엔드포인트(고정된 호스트 키 및 기본 리스(lease) 도구 `flock`, `timeout`, `sync` 포함 — Node, 전역 npm 또는 프로젝트 체크아웃 불필요)가 있는 깨끗한 **Debian 또는 Ubuntu x86-64** systemd 호스트의 경우, 컨트롤러에 검증된 Linux x64 `v24.10.0` 배포판을 한 번 게시한 뒤 [콘솔 → 노드](./console.md#nodes)에서 설치할 수 있습니다:

1. 컨트롤러(`$OMNITRON_HOME/runtime/releases/<readerArtifact>`에 있는 독립적으로 검증된 네이티브 SDK의 Node 버전으로 실행되며, 고정된 `@xec-sh/linux-fs` `0.13.10` tarball 포함)에서 정확한 릴리스를 검증하고 `$OMNITRON_HOME/initial-node-catalog/<artifact>`에 게시합니다(`0700` 디렉터리 내 `0600` 모드의 `inventory.json` 및 `verify-tree`; `activationAuthorized: false`를 반환하며 대상에 연결하지 않습니다):

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. 등록된 노드에서 **콘솔 → 노드 → Omnitron 설치**를 열고 확인합니다. 갱신 가능한 단일 Xec 배포 리스(lease) 하에서 컨트롤러는 OS/아키텍처/systemd/디스크 여유 공간 및 기존 Omnitron 유닛 부재를 검증하고, `apt-get`을 통해 누락된 기본 패키지를 설치하며, `0700` 홈 `/var/lib/omnitron-node` 및 systemd linger를 갖춘 잠긴 `omnitron` 계정을 생성합니다. 그런 다음 `bootstrapReceiver`를 통해 런타임을 전송 및 검증하고, 아래의 3단계 초기 system-pair 시퀀스를 실행하며, 세 가지 역할 PID(`ownerPid`, `guardianPid`, `backendPid`)와 데몬 상태를 모두 확인한 뒤, 관리형 업데이트를 위해 `/root/.omnitron/bin/node` 및 `config.json`을 등록하고, 재부팅을 위해 `omnitron-owner.service` 및 `omnitron-daemon.service`를 활성화하며, 검증기(verifier)는 유지하면서 임시 스테이징을 정리합니다.

서비스 계정에 대해 rootless Docker가 이미 실행 중인 경우(`/run/user/<uid>/docker.sock`), 첫 번째 시스템 준비 단계에서 검증된 `DOCKER_HOST`를 비공개 감독(supervision) 레코드 내부에 고정합니다. 워크로드가 없는 초기 슬레이브에 Docker가 전혀 설치되어 있지 않은 경우, Docker 또는 워크로드가 도입될 때까지 [`DockerHealthIndicator`](./observability.md#dockerhealthindicator)는 `healthy`(`source: 'not-required'`)를 보고합니다.

빈 Linux 호스트를 수동으로 커미셔닝하는 경우(시스템 및 사용자 systemd 관리자 모두 `omnitron-owner.service`와 `omnitron-daemon.service`가 없음을 보고하는 상태에서), 분리된 세 단계를 직접 실행합니다:

1. 전용 비-root(non-root) 서비스 계정(`OMNITRON_HOME`이 해당 계정의 `~/.omnitron`과 같음)에서 상주 슬레이브 정책(`executionHost.enabled: true`가 설정된 `config.json`, `runtime/initial-slave.json`으로 추적)만 검사하고 기록합니다:
   `omnitron --json service initialize-system-slave --check`를 실행한 뒤
   `omnitron --json service initialize-system-slave <review>`를 실행합니다.
2. 동일한 전용 계정에서 `omnitron service install --scope system --prepare`로 시스템 유닛을 준비한 다음, 첫 번째 비공개 감독 레코드(`supervision.json` 및 `execution/`, `runtime/initial-supervision.json`으로 추적)를 게시합니다:
   `omnitron --json service publish-initial-system-plan --check`를 실행한 뒤
   `omnitron --json service publish-initial-system-plan <review>`를 실행합니다.
3. 호스트 관리자(`root`, `HOME=/root`이고 `OMNITRON_HOME`, `NODE_OPTIONS` 또는 `NODE_PATH`가 없는 깨끗한 환경에서 독립적인 검증된 런타임 사용)로서 중지된 `/etc/systemd/system` 유닛 페어를 검토, 설치 또는 관찰합니다(`/var/lib/omnitron-system-pair` 아래에 마커를 기록하고 `partial` 시 `1`로 종료):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Linux systemd(리터럴 `systemd-run` 인수를 사용하는 systemd 249 포함)에서 세 가지 역할을 모두 무인 직접 콜드 A→C 교체하려면, 후보 C가 `directPairRestartProtocol: 1`을 알릴 때 `xec update deploy <policy>` 또는 `xec update host-auto <policy>`를 사용합니다(두 개의 연속 네이티브 빌드 영수증 `[A, C]`와 함께 Node `22.23.4` 또는 `24.10.0`에서 검증되며, 최소 30초 동안 3회 비정상 상태 확인 후 자동 롤백을 리허설함). `xec update deploy`는 다음 정책 등록을 위해 `operation.json`에 `acceptedUnits`(owner/guardian 유닛 SHA-256 지문)를 영구 저장하고, 스테이징 전, 승인 시 및 롤백 시 승인된 애플리케이션 트리 재배치(relocation)를 검증하기 위해 정책의 `releaseTrees`를 지원하며, 영구 승인 후 검증된 중복 인박스 `runtime.tgz` 파일만 정리합니다(반면 `receiverRetentionProtocol: 1`을 사용하는 일반 후속 리시버 설치는 충분한 RPC 예산이 남아 있을 때만 리스 하에 이전 업로드의 중복 `source/` 및 `runtime.tgz`만 폐기하며 `inspect`에서는 절대 수행하지 않습니다. 또한 확인된 Linux system- 또는 user-scope 콜드 업데이트 후에는 컨트롤러가 연속으로 승인된 롤아웃 엣지(edges)를 자동으로 도출하여 별도의 보존 리스(`service system-transition retire --retention <hex>` 또는 `service user-pair-retention --request <hex>`)를 디스패치하며, 대체된 런타임을 분리·제거하고 `node.runtime.retention`을 감사하기 전에 네 개의 로컬 SQLite 스토어, 활성 프로세스 및 current/rollback/bootstrap 아티팩트를 모두 검증합니다). 대용량 아티팩트를 전송하기 전에 `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`로 할당된 호스트 디스크 사용량을 검사합니다(제한된 유휴 우선순위(idle-priority) GNU `du` 또는 `--tree capacity` 지정 시 `/` 및 `/home`에 대한 `df` 용량/아이노드를 실행하기 전에 SSH 핀을 확인하는 읽기 전용 파이프라인을 생성합니다). Linux user-manager 호스트(`kind: 'user'`)의 경우, `omnitron --json fleet rollout user-enrollment <file>`로 등록된 호스트를 읽기 전용으로 검사하고, `xec host-operator <commit> ... --user-pair [--native-archive <file>]`로 `$OMNITRON_HOME/user-pair-operators/<review>` 아래에 검증된 오퍼레이터 아카이브를 등록한 다음, 단일 리뷰 백엔드 스테이징, 릴리스/수신 대상 고정 게이트웨이 보류/검증/해제(`omnitron stack maintenance --user-hold <hex>`), 상주 user-pair 핸드오프(`verifyManagedBoot`), 그리고 이전에 폐기된 비활성(dead) 설치 관리자의 게시되지 않은 `.install-<token>` 복사본 최대 하나에 대한 승인 후 폐기를 위해 `xec update deploy <policy>`를 실행합니다. 검토된 `NATIVE.json`을 기준으로 리더 잠금(reader locks)에서 아카이브 다운로드를 분리하거나 검증된 비공개 GitHub Actions ZIP을 재사용하려면 `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`를 사용하고, 미확인 직접 준비를 다시 실행하지 않고 봉인하려면 `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`를, 독립적인 갱신 오퍼레이터를 통해 봉인된 보존 스택 실행 선택을 한 번 갱신하려면 `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`를, 승인된 직접 설치 또는 검증된 과거 재배치(불확실한 apply는 절대 불가) 이후 로컬 저널에서 오래된 `pending: 'prepare'` 항목을 폐기하려면 `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`를 사용하며, 서비스 계정의 선택된 CLI를 위해 `runuser`를 통해 root 권한을 해제하는 `0700` 런처를 생성하려면 `xec host-client`를 사용합니다.

**응답이 유실된 경우**, 동일한 인박스를 유지하세요. 리시버 설치의 경우 `receiver inspect`를 사용합니다. 패시브 전달의 경우 `delivery inbox-status`와 `delivery inspect`를 비교합니다. 전환의 경우 복구를 고려하기 전에 `system-transition status` / `observe`와 원본 인스턴스 및 오퍼레이터 영수증을 확인합니다. 또 다른 apply 요청을 보내면 이미 진행 중인 전환이 중단될 수 있습니다.

### 호스트가 인계받는 영역 {#linux-host-operations}

수신 측에서는 `omnitron service system-delivery`가 파일을 수신하기 전에 등록된
엔드포인트, 계정 및 물리적 인스턴스를 확인하고,
`omnitron service receiver-completion`과 `omnitron service receiver-retention`이
수동 수신자 완료 처리 및 이전 업로드 정리를 담당합니다.
`omnitron service system-preview`는 서비스 계정 아래에서 보존된 런타임 미리보기와
저장된 롤백 부트 검사를 모두 읽으며,
`omnitron service system-transition`(`--retention <hex>`와 함께 `prepare`, `apply`,
`recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`,
`resume-forward`, `verify-forward`, `retire`)은 검토된
systemd 페어 전환을 감독합니다(이때 숨겨진 `omnitron service system-seal`은
미확인 직접 준비를 봉인하고, 숨겨진 `omnitron service system-revalidate`는
봉인된 보존 스택 실행 선택을 한 번 갱신합니다). 빈 호스트
커미셔닝의 경우 전용 계정이 `initialize-system-slave`와
`publish-initial-system-plan`을 실행하고, 루트 관리자가
`system-pair-initial`을 실행합니다. Linux user-manager 호스트에서는
`omnitron service user-enrollment`(읽기 전용), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair`(`execute`, `observe`),
숨겨진 `omnitron service user-pair-maintenance` 워커 및 숨겨진
`omnitron service user-pair-retention` 워커가 읽기 전용 등록,
임대된 오퍼레이터 배치, 플랜 바인딩, 게이트웨이 보류, 일회성 실행 및
대체된 런타임 폐기를 처리합니다. 호스트 측 조정(reconciliation)은 중단된 작업을 검사할 수 있습니다.
외부 교체 후 포워드 부팅에는 별도의 `review-forward` 다이제스트가
필요합니다. `omnitron service system-transition-worker`는 전환 메커니즘에 의해
실행되는 숨겨진 워커이므로 수동으로 호출하지 마십시오.

검증 입력, 수락 조건, 레플리카 용량 정책 및 복구 절차는
[0.4.51 호스트 업그레이드 가이드](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md),
[수신자 완료 가이드](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md),
[배포 가이드](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md) 및
[클러스터 용량 가이드](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md)를
참조하십시오.

### 클러스터 용량 및 롤링 수락 {#cluster-capacity-and-rolling-admission}

`omnitron.config.ts`의 스택에 선택적 `capacity`(`StackCapacity`)를 선언하면
필요한 레플리카(최대 연결 수, 초당 최대 요청 수 및 여유 용량으로부터
계산된 `serving + reserveNodes`)와 선택적 최소 호스트 비용을 계산할 수 있습니다.
롤링 클러스터 배포는 남아 있는 다른 준비된 호스트(관측 경과 시간이 `<= 30s`인 호스트)가
`required - 1`개 미만이면 자동으로 일시 중지되며, 마이그레이션 소유자를 우선시한 다음
확인된 빈 슬롯 또는 중지된 슬롯을 우선 배치하고, 노드별 선택 전에 스택 전체의
Redis 데이터베이스 할당을 고정합니다. 추가 사항은
`omnitron topology capacity <project> <stack> [--draft]`로 검사하고 스테이징할 수 있습니다.

## 다중 리전 패턴 {#multi-region-patterns}

독립된 리전마다 별도의 클러스터 ID와 권한 데이터베이스를 사용하십시오.
단일 리전 간 제어 평면을 구성하려면 모든 참여 노드가 리스 예산 시간 내에
동일한 쓰기 가능 프라이머리(primary)에 도달할 수 있어야 합니다.
독립적으로 관리되는 노드는 클러스터에 등록하지 않고도 플릿 인벤토리와
복제를 사용할 수 있습니다.

## 연결 손실 및 데이터베이스 장애 조치 {#connectivity-loss-and-database-failover}

네트워크가 분리된(partitioned) 컨트롤러는 갱신에 실패하거나 로컬 데드라인이 지나면
사용 가능한 권한을 상실합니다. 권한 있는 프라이머리를 읽을 수 없는 워커는
새로운 중지(stop) 효과를 거부합니다. 읽기 가능한 스탠바이(standby)는 중지를 인가할 수 없습니다.
데이터베이스 복구 후에는 복원된 리스 기록을 수신자가 수락한 에포크와
비교하십시오. 이전 에포크이거나 동일한 에포크에서 인카네이션(incarnation)이 충돌하는 경우
조정이 필요합니다. 부분적으로 완료된 작업을 다시 시도하기 전에 기존 애플리케이션 소유자를 유지하고
노드 영수증(receipt)을 검사하십시오.

## 운영 {#operations}

| 목표 | 명령 |
| ---- | ------- |
| 클러스터 상태 확인 | `omnitron cluster status` |
| 현재 리더십 해제(관리자) | `omnitron cluster step-down` |
| 노드 등록 | `omnitron node add --name N --host H ...` |
| 모든 노드 확인 | `omnitron node check` |
| 플릿 멤버 및 보류 상태 나열 | `omnitron fleet list` |
| 배치 보류 설정(드레인) | `omnitron fleet drain <member-id> [--apply]` |
| 드레인된 멤버 재개 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 오프라인 드레인 멤버 해제(관리자) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 노드별 연결 확인 | `omnitron node check <id>` |
| 알림 전달 훈련 | `omnitron node alert-drill <node> [--reconnect]` |
| 워커 메트릭 조정 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 플릿 상태 | `omnitron fleet status` |
| 플릿 건전성 | `omnitron fleet health` |
| 플릿 메트릭 | `omnitron fleet metrics` |

## 안티패턴 {#anti-patterns}

- **관측된 리더를 이후 효과에 대한 인가로 취급하는 경우.** 데이터베이스
  트랜잭션 또는 원격 수신자에서 현재 에포크를 요구하십시오.
- **단일 조정 네임스페이스 내 컨트롤러에 독립적인 데이터베이스를 사용하는 경우.**
  모든 경합자는 복구 시에도 에포크가 보존되는 하나의 쓰기 가능 권한 데이터베이스를 사용해야 합니다.
- **레거시 피어 투표를 PostgreSQL 리스와 혼용하는 경우.** 조정된 작업을
  수락하기 전에 검토된 플랜을 통해 활성화된 모든 참여 노드를 전환하십시오.
- **만료된 리스 행을 삭제하는 경우.** 이는 펜싱(fencing) 에포크를 초기화하므로
  기록을 삭제하지 말고 소유권만 해제하십시오.
- **무제한 풀/잠금 대기.** 유한한 풀 획득 데드라인을 구성하십시오.
  리스 작업은 이미 SQL 문과 잠금 대기에 상한을 두고 있습니다.
- **`OmnitronSync`를 저지연 RPC로 취급하는 경우.** 이는 명목상 15초 주기의
  마스터 풀(pull) 방식을 사용하는 배치 복제입니다. 실시간 데몬 간 조정이 필요하면
  해당 서비스에 직접 RPC를 사용하십시오.
- **슬레이브의 `data/daemon-state.db`를 편집하고 전파되기를 기대하는 경우.**
  슬레이브는 마스터 구성의 하위(downstream)에 있으므로 편집 내용은 다음 동기화 시
  덮어씌워집니다.

## 관련 문서 {#see-also}

- [아키텍처](./architecture.md#cluster-subsystem) — 클러스터가 속하는 위치
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [서비스 레퍼런스](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [데몬](./daemon.md#daemon-configuration) — 클러스터 구성 필드
