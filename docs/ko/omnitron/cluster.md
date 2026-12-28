---
sidebar_position: 9
id: "ko/omnitron/cluster"
slug: "/ko/docs/omnitron/cluster"
title: "클러스터 + 플릿"
description: "멀티 노드 Omnitron — 리더 선출, 상태 복제, 플릿 운영."
locale: "ko"
canonicalId: "omnitron/cluster"
canonicalSha256: "77271699e9f22892"
---

# 클러스터 + 플릿 {#cluster-fleet}

두 개 이상의 노드에서 Omnitron을 실행하면 **클러스터**(리더 선출, 컨트롤 플레인 일관성)와 **플릿**(노드 인벤토리, 노드 간 쿼리)이라는 두 가지 하위 시스템이 노드들을 조율합니다.

이 페이지에서는 이 두 가지를 모두 다룹니다. 단일 노드 운영자는 건너뛰셔도 됩니다 — `cluster.enabled: true` 설정이나 등록된 플릿 노드가 없으면 이 기능들은 실행되지 않습니다.

`apps/omnitron/src/cluster/` 및 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 기준으로 검증되었습니다.

오너(owner), 가디언(guardian), 노드 토폴로지 및 Console 용어에 대한 시각적 소개는 [아키텍처 가이드](./architecture.md)에서 시작해 보세요.

## 두 가지 역할, 두 개의 계층 {#two-roles-two-layers}

| 계층 | 개념 | 서비스 ID |
| ---- | ---- | --------- |
| 클러스터 | 소규모 데몬 집합 간의 리더 / 팔로워 | `OmnitronCluster` |
| 플릿 | 노드 인벤토리, 노드 간 플릿 작업 | `OmnitronFleet`, `OmnitronNodes` |
| 상태 동기화 | 데몬 간 일괄 복제 | `OmnitronSync` |

`role: master`의 데몬은 컨트롤 플레인입니다. `role: slave`의 데몬은 자율적으로 실행되며 `OmnitronSync`를 통해 마스터로 다시 동기화합니다. 선택적 클러스터 조율은 `OmnitronCluster`를 통해 현재 데이터베이스 리스(lease) 보유자를 관찰하며, 애플리케이션 소유권을 자동으로 이전하지는 않습니다.

## 상황별 선택 기준 {#when-to-use-what}

| 구성 | 권장 방식 |
| ---- | --------- |
| 단일 머신, HA 불필요 | 둘 다 불필요 — 기본 `role: master`, 클러스터 미사용 |
| 여러 머신, 리더 개념 불필요(각 데몬 독립 실행) | 플릿 — 노드 등록 및 노드 간 쿼리 수행 |
| 공유 권한 관찰이 필요한 다중 컨트롤러 | 선택적 PostgreSQL 리스 조율; 외부 부수 효과에는 여전히 수신자 펜싱(recipient fencing) 필요 |
| 중앙 마스터와 동기화하는 자율 엣지가 있는 멀티 리전 | 플릿 + master-slave 역할 패턴(클러스터 불필요) |

## PostgreSQL 권위 기반 조율 {#postgresql-authoritative-coordination}

`LeaderElection`은 이제 선택적 `@omnitron-dev/titan-database/coordination` 프로바이더를 사용합니다. `titan_database_leases`의 한 행에는 컨트롤러 ID, 각 프로세스 수명 주기마다 새로 발급되는 인카네이션(incarnation), 영속적인 십진 에포크(epoch), 그리고 PostgreSQL이 측정한 만료 시각이 기록됩니다. `016_cluster_lease` 마이그레이션이 Omnitron의 마이그레이션 파사드를 통해 이 테이블을 생성합니다. 프로바이더는 시작 시 테이블을 생성하지 않습니다.

이는 기존의 피어 선출(peer-election) 구현을 대체합니다. `requestVote`와 `leaderHeartbeat`는 더 이상 RPC 메서드가 아닙니다. 원격 호출자는 스스로를 리더로 선언하거나 텀(term)을 변경하거나 선출을 억제할 수 없습니다. 나머지 모든 클러스터 RPC 메서드는 인증된 권한이 필요합니다.

획득(acquisition)과 갱신(renewal)은 동기적으로 커밋됩니다. 경합 대상들은 동일한 데이터베이스 행을 통해 직렬화되며, 리스를 해제해도 에포크가 삭제되지 않고 보존됩니다. 새 소유자는 더 높은 에포크를 받습니다. 만료된 그랜트(grant)는 갱신할 수 없으며, 이전 소유자는 후임자의 리스를 해제할 수 없습니다. 십진 문자열을 사용하여 JavaScript의 안전한 정수 범위를 넘는 에포크도 보존합니다.

PostgreSQL은 [충돌 인식 삽입(conflict-aware insertion)](https://www.postgresql.org/docs/current/sql-insert.html), [행 잠금(row locking)](https://www.postgresql.org/docs/current/explicit-locking.html) 및 [데이터베이스 클록(database clock)](https://www.postgresql.org/docs/current/functions-datetime.html)을 제공합니다. 모든 경합 대상은 동일한 쓰기 가능 데이터베이스를 사용해야 합니다. 해당 데이터베이스의 복구/장애 조치(failover) 정책은 커밋된 에포크를 보존해야 합니다. 이는 데이터베이스 기반 조율이며, 독립적인 Raft 쿼럼이나 복제된 Omnitron 명령 로그가 아닙니다.

### 권한 및 부수 효과 펜싱(fencing) {#authority-and-effect-fencing}

워커는 컨트롤러의 Ed25519 서명을 검증하고 쓰기 가능한 PostgreSQL 프라이머리에서 현재 리스를 읽은 후에만 관리형 스택 중지를 허용합니다. 서명된 계획(plan)에는 등록된 클러스터 및 노드, 소스 프로젝트 및 스택, 오너 리비전(revision), 애플리케이션 세대(generation), 불변 컨테이너 ID, 만료 시각이 바인딩됩니다. 워커는 영속 상태에 수락된 최고 에포크를 기억합니다. 또한 애플리케이션 종료, 인프라 회수(retirement), 컨테이너 제거 사이마다 권한을 다시 확인합니다. 리스를 상실하면 부분 중지 상태가 남을 수 있습니다. 계속하기 전에 노드별 결과를 점검하고 현재 리더로부터 새 계획을 받아야 합니다. 권한 이전 전에 수락된 작업은 완료될 수 있습니다. 연결할 수 없는 노드는 미확인 상태로 남습니다.

동일한 PostgreSQL 트랜잭션 내부의 부수 효과에는 `PostgresLeaseStore.withLease`를 사용합니다. 수신자 프로토콜은 `stack.stop`과 `stack.resume-installed`를 지원합니다. 복구 과정에서는 마지막 노드 중지, 애플리케이션 세대, 보존된 릴리스, 실행 구성 및 배치를 새로운 서명된 작업에 바인딩합니다. 각 노드는 오너를 열기 전과 각 실행을 디스패치하기 전에 활성 리스를 확인합니다. 이미 수락된 실행은 리더십 이전 중에도 완료될 수 있습니다. 이후의 실행에는 현재 권한이 필요합니다. 복구 계획의 수락 가능 시간은 5분입니다. 새 배포와 인프라 프로비저닝에는 별도의 수신자 어댑터가 필요합니다. [설치된 애플리케이션 재개](./projects.md#resume-installed-applications)를 참조하세요. 상태 저장(stateful) 장애 조치에는 데이터 서비스가 강제하는 펜싱이 추가로 필요합니다. [배포 게이트(delivery gates)](./release-readiness.md)를 참조하세요.

컨트롤러는 호스트 일시 중지(suspension)에 대비해 단조 시간(monotonic time)과 벽시계(wall-clock) 만료 가드를 사용하여 데이터베이스 요청 **이전**부터 로컬 유효성(freshness)을 제한합니다. 지연된 응답으로 새로운 전체 수명 주기를 시작할 수 없습니다. 데이터베이스 장애, 갱신 실패 또는 확인 만료가 발생하면 컨트롤러는 팔로워가 됩니다. 종료 후나 운영자가 요청한 스텝다운(step-down) 이후에는 대기 중인 요청으로 컨트롤러를 되살릴 수 없습니다.

### 컨트롤러 또는 워커 등록 {#enroll-a-controller-or-worker}

공유 권한 데이터베이스에 Omnitron 마이그레이션 `016_cluster_lease`를 적용합니다. 데몬 서비스 환경에 `OMNITRON_CLUSTER_DATABASE_URL`을 구성합니다. 컨트롤러에는 `titan_database_leases`에 대한 `SELECT`, `INSERT`, `UPDATE` 권한을 부여합니다. 워커에는 `SELECT`만 필요합니다. 원격 연결에는 `sslmode=verify-full`이 필요합니다. 확인된 리스 쓰기를 보존하는 데이터베이스 장애 조치 정책을 사용하세요.

인스턴스의 비공개 `$OMNITRON_HOME/config.json`에 다음 필드를 설정합니다. 참여자 간에는 동일한 클러스터 ID를 사용하고, 설치마다 고유하고 안정적인 수신자 ID를 사용하세요. 스택 토폴로지에는 각 대상의 일치하는 `nodeId`를 고정합니다. 노드의 주소는 할당을 수락한 ID와 독립적으로 변경될 수 있습니다.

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

두 타이밍 필드는 선택 사항입니다. 각 리스는 최소 세 번의 하트비트 간격을 포함해야 합니다. 컨트롤러에는 선출을 위한 로컬 플릿 ID도 필요합니다. 워커의 영속 등록은 재시작 시 구성이 누락되거나 다른 ID가 지정되면 이를 거부합니다. 일반적인 단일 컨트롤러 플릿에서는 기본 비활성화 모드를 사용할 수 있습니다.

## `OmnitronCluster` RPC 서비스 {#omnitroncluster-rpc-service}

| 메서드 | 권한 | 동작 |
| ------ | ---- | ---- |
| `getClusterState()` | viewer/operator/admin 또는 컨트롤 플레인 서비스 | 조율 방식, 권한 사유, 에포크, 관찰된 리더 및 리스 유효성 |
| `stepDown()` | administrator | 로컬에서 강등하고 이 에포크를 해제한 뒤, 다시 경합하기 전에 한 리스 간격만큼 대기 |
| `isLeader()` | viewer/operator/admin 또는 컨트롤 플레인 서비스 | 이 컨트롤러가 현재 확인된 유효 그랜트를 보유하고 있는지 여부 |

```bash
omnitron cluster status
omnitron cluster step-down
```

상태에는 `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` 및 이 백엔드가 지원하는 수신자 작업을 담은 `fencedOperations`가 포함됩니다. 자동화에는 `omnitron --json cluster status`를 사용하세요. `participant`는 컨트롤러, 등록된 워커 및 독립 실행형 데몬을 구분합니다. 워커는 등록된 ID를 보고합니다. 진단 서비스가 없는 레거시 피어는 알 수 없는 참여 상태(unknown participation)와 0이 아닌 CLI 종료 상태를 반환합니다. 복구 사전 점검(preflight)은 프로세스 오너의 기능과 보존된 증거를 별도로 확인합니다. `term`은 십진 에포크 문자열이며, 관찰된 권한이 없으면 `null`입니다. 만료된 관찰 결과에는 `leaderId`가 없습니다. 기존의 `votedFor` 필드는 제거되었습니다. CLI는 Console의 노드 진단에 반환되는 것과 동일한 권한 및 사유를 보고합니다.

리스 해제를 확인할 수 없으면 스텝다운은 실패를 보고하며, 로컬 컨트롤러는 강등된 상태로 유지되고 데이터베이스 리스는 정상적으로 만료됩니다. 다른 컨트롤러가 이미 인계받았다고 주장하지는 않습니다. 프로세스 종료 역시 권한을 해제하기 전에 대기 중인 획득/갱신 결과를 무효화합니다.

### 업그레이드 경계 {#upgrade-boundary}

백엔드를 교체하기 전에 추가 스키마 확장을 준비하고 검증된 롤백 아티팩트를 보관하세요. 기존 master/slave 프로세스에는 클러스터 조율을 활성화할 필요가 없습니다. 활성화된 컨트롤 플레인에서 레거시 피어 선출 컨트롤러와 리스 컨트롤러를 혼합하지 마세요. 새 조율 모드를 도입하기 전에 모든 참여자에서 레거시 선출을 비활성화해야 합니다. 이 변경만으로는 실행 중인 워크로드가 이전되지 않으며 상태 저장 장애 조치의 안전성도 입증되지 않습니다.

## 구성 동기화 — `ConfigSyncService` {#config-sync--configsyncservice}

컨트롤러에서 클러스터 시작이 성공하면 데몬이 구성 해시 추적기를 생성합니다. 이 추적기는 비교 및 동기화 헬퍼를 제공합니다. 컨트롤러 간의 에코시스템 파일 자동 배포는 데몬 시작에 연결되어 있지 않습니다. 검토된 선언을 모든 컨트롤러에 독립적으로 프로비저닝하세요.

## `OmnitronFleet` RPC 서비스 — 노드 인벤토리 {#omnitronfleet-rpc-service--node-inventory}

클러스터와는 별개의 개념입니다. 플릿은 등록된 노드들의 집합이며, 리더 선출이 필요하지 않습니다.

| 메서드 | 권한 | 동작 |
| ------ | ---- | ---- |
| `listNodes()` | viewer | 등록된 모든 플릿 노드 조회 |
| `getNode({nodeId})` | viewer | ID로 단일 노드 조회 |
| `getSummary()` | viewer | 전체 상태 요약 및 개수 조회 |
| `registerNode(registration)` | operator | 플릿에 노드 추가 |
| `removeNode({nodeId})` | operator | 노드 제거 |
| `setRole({nodeId, role})` | operator | 승격 / 강등 |
| `drainNode({nodeId})` | operator | 이 노드의 워크로드 드레인(drain) |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### 플릿 활성 상태(liveness) {#fleet-liveness}

마스터 스케줄러는 구성된 상태 확인 간격마다 자체 등록 행을 업데이트합니다. 원격 상태 및 연결 여부는 등록된 노드에 대한 점검과 인증된 메시(mesh) 관찰을 통해 얻습니다. 호출자가 ID를 전달하여 임의 노드의 활성 상태를 업데이트할 수는 없습니다.

플릿의 오프라인 감지 임계값은 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`(기본값 `90_000 ms`)에 의해 결정됩니다.

## `OmnitronNodes` — 확장 노드 관리 {#omnitronnodes--extended-node-management}

플릿 서비스는 라이브 레지스트리를 보관하고, `OmnitronNodes`는 **등록된 인벤토리**(선언된 노드, SSH 자격 증명, 상태 기록)를 보관합니다. 두 서비스는 겹치는 부분이 있지만 서로 다른 목적을 수행합니다.

주요 메서드 범주:

- **인벤토리**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **연결성**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **기록**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **점검 구성**: `getCheckConfig`, `setCheckConfig`(ping/SSH/omnitron 타임아웃).

### 가동 시간 막대(Uptime bars) {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})`는 시간 구간별 버킷으로 나뉜 과거 상태 기록을 반환합니다. 웹 앱은 이를 녹색/노란색/빨간색 가용성 막대 표시에 사용합니다.

| 매개변수 | 기본값(RPC 메서드) |
| -------- | ------------------ |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`(버킷당 5분) |

각 버킷은 ping / omnitron 가동률을 `0.0–1.0` 비율로 보고합니다. (데몬의 상태 모니터 워커는 `retentionDays: 90`, `uptimeIntervalMs: 86_400_000`의 더 긴 보존 기간을 유지하지만, 이는 점검 데이터 저장에 적용되며 이 메서드의 기본 구간 설정에는 적용되지 않습니다.)

## 상태 동기화 — `OmnitronSync` 서비스 {#state-sync--omnitronsync-service}

마스터-슬레이브(master-slave) 복제 메커니즘입니다. 슬레이브는 로컬에서 메트릭, 로그, 트레이스 및 알림 이벤트를 수집합니다. 마스터는 인증된 Netron 연결을 통해 15초마다 배치를 가져와 수집(ingest)한 뒤, 수락되었거나 중복되었거나 명시적으로 폐기된 ID에 대해 수신 확인(acknowledge)을 보냅니다. 실패한 항목은 대기 상태로 남습니다.

| 메서드 | 동작 |
| ------ | ------ |
| `drainBuffer({limit?})` | 슬레이브 측: 주기적 동기화를 기다리지 않고 대기 중인 데이터를 가져옵니다 |
| `ackDrained({ids, receipt?})` | ID를 원자적으로 해제하고 커밋됨, 폐기됨 또는 미검증 결과를 기록합니다 |
| `getSyncStatus()` | 측정된 큐 바이트/경과 시간, 내구성 있는 수신 확인 이력, 연속 진행 상태 및 기록된 손실 |

보존된 이력의 경우 [컨트롤러 조정](#reconcile-historical-metric-receipts)을 통해 `readUnverifiedMetrics`와 `acknowledgeReconciliation`을 사용합니다. 머신 전용 메서드인 `issueAlertDrill`과 `inspectAlertDrill`은 [알림 전달 훈련](./observability.md#alert-drill)의 워커 측 기능을 제공합니다.

### 연결 자격 증명 {#connection-credentials}

등록된 노드의 경우 컨트롤러는 항상 데몬으로 Xec SSH 터널을 열고 숫자형 루프백 리스너에만 베어러 토큰(bearer token)을 제시합니다. 도달 가능한 공개 TCP 포트만으로는 활성 상태 프로브(liveness probe)만 허용됩니다. 내장 메시 다이얼러(mesh dialer)는 각 노드에 대해 5분 유효 기간의 `service_role` 자격 증명을 발급합니다. 만료 30초 전에 동일한 Netron 피어에서 해당 자격 증명을 갱신하며, 동시 호출과 하트비트(heartbeat) 읽기를 병합(coalesce)합니다. SSH 터널과 실행 중인 작업은 그대로 유지됩니다. 노드는 모든 호출마다 서명된 신원과 만료 시간을 독립적으로 검사합니다.

자격 증명 갱신에는 10초의 제한 시간이 있습니다. 갱신에 실패하면 대기 중인 작업의 전달을 중단하고 새 자격 증명으로 재연결하며, 애플리케이션 변경(mutation) 작업을 재실행하지는 않습니다. 서명이 거부되면 캐시된 노드 서명 시크릿을 삭제하지만, 전송 시간 초과(timeout)의 경우에는 시크릿이 잘못되었다고 간주하지 않습니다. 메시 상태는 자격 증명 원문 없이 `credentialExpiresAt`, `credentialRefreshedAt`, `lastCredentialError`를 노출합니다. CLI와 Console은 만료된 신원을 정상적인 인증 연결과 구분하여 표시합니다.

호출별 토큰 만료를 도입할 때는 노드보다 먼저 마스터를 업데이트해야 합니다. 이전 버전의 마스터는 허용된 피어의 신원을 갱신할 수 없습니다. 커스텀 다이얼러는 `refreshCredential`과 `expiresAt`을 제공할 수 있으며, 갱신 불가능한 자격 증명은 만료 후 새 연결이 필요합니다. 인증되지 않은 일반 연결은 활성 상태 프로브만 수행할 수 있고 복제는 수행할 수 없습니다.

메시 인증에서는 원격 데몬이 유한한 만료 시간을 가진 `service_role` 주체(principal)를 확인해야 합니다. 핑(ping)은 도달 가능성만 증명합니다. 허용(admission)을 위해 릴리스 버전을 읽거나, 아웃박스(outbox)를 폴링하거나, 명령을 발행하는 작업은 모두 인증된 피어가 필요합니다. 동일한 데몬 주소를 가리키는 여러 노드 ID가 등록되어 있으면 등록이 모호하지 않게 정리될 때까지 해당 주소는 제어할 수 없는 상태로 남습니다.

스택 배포는 메시와 동일한 등록된 데몬 호스트, 포트 및 선택적 노드 ID를 사용합니다. 레지스트리 또는 신뢰 저장소(trust store) 오류가 발생하면 SSH 전달 전에 배포가 중단됩니다.

SSH 부트스트랩의 경우, 관찰된 호스트 지문(fingerprint)을 승인하기 전에 독립적으로 신뢰할 수 있는 사본과 비교하십시오. 자동화에서는 정확한 호스트, SSH 포트 및 사용자에 대해 등록된 핀(pin)을 사용합니다. 핀이 없는 경우 Xec은 컨트롤러 계정의 `known_hosts`에 일치하는 기존 항목이 있어야 합니다. 새 머신은 자격 증명을 받기 전에 명시적인 신뢰 결정이 필요합니다. [호스트 키를 검사하고 승인하십시오.](./terminal.md#verify-the-host-before-connecting)

### 동기화 설정 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

**최종 일관성(eventually consistent)** 복제를 위해 설계되었습니다:
- 슬레이브는 활성화된 데이터 카테고리를 `synchronous=FULL` 모드의 로컬 SQLite WAL에 버퍼링합니다. 설정된 바이트 한도에 도달하면 가장 오래된 미전달 항목이 축출(evict)될 수 있으며, 이러한 손실은 기록됩니다.
- 인증된 재연결 이후 마스터 풀(pull)이 재개되며, 실패한 항목은 버퍼에 그대로 남아 있습니다.
- 연결 재시도는 지수 백오프(exponential backoff)를 사용하며, 애플리케이션 프로세스는 독립적으로 계속 실행됩니다.
- 멱등성(idempotent) 배치 — 안전하게 재시도할 수 있습니다.
- 충돌 해결: 설정(config)은 마스터 타임스탬프가 우선하며, 슬레이브 데이터는 추가 전용(append-only)입니다.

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

마스터가 오프라인 상태여도 슬레이브 애플리케이션은 독립적으로 계속 동작합니다. 복제 기능은 설정된 버퍼 한도까지 데이터를 보존합니다. 마스터가 복귀하면 대기 중인 데이터가 이후 주기에서 순차적으로 비워지며(drain), 상태 정보에는 손실이 발생한 경우 그 근거도 함께 보존됩니다.

### 연결, 백로그 및 전달 상태 분리해서 읽기 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>`와 Console의 노드 상세 화면은 브라우저 호환 `@omnitron-dev/omnitron/sync-reading` 엔트리 포인트를 통해 동일한 해석 로직을 사용합니다:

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

연결된 RPC 채널은 도달 가능성을 증명할 뿐 복제를 보장하지 않습니다. 마스터가 진행 상황을 보고하려면 최신 상태 정보가 필요합니다. 큐가 비어 있으면 비워진 상태(drained)이며, 최근 수신 확인이 있고 큐의 대기 시간이 짧으면 따라가는 중(keeping up)입니다. 오래된 대기 데이터가 있으면 따라잡는 중(catching up)이고, 최근 수신 확인 없이 큐가 남아 있으면 지연된 상태(behind)입니다. 경과 시간은 소스 노드에서 측정되므로 호스트 시계 편차(clock skew)로 인해 지연 시간이 왜곡되지 않습니다.

새 노드는 정확한 UTF-8 페이로드 바이트를 보고합니다. `bufferSize`는 대기 중인 페이로드를 포함하며, `retainedBufferSize`는 보존 기간을 기다리는 해제된 항목까지 포함합니다. 둘 다 SQLite, 인덱스 또는 WAL의 파일 시스템 크기를 의미하지는 않습니다. 트랜잭션 트리거로 유지되는 싱글톤과 인덱스 탐색을 통해 매 폴링마다 전체 큐를 스캔하지 않고도 상태를 제공합니다. 레거시 스키마는 실측 기반 폴백(fallback)을 사용합니다.

선택적 `evidence` 객체는 데몬 교체와 일반적인 보존 주기 이후에도 유지됩니다:

| 필드 | 의미 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 기록된 이력의 범위. 이전 데이터에 대해서는 보장을 추론하지 않습니다 |
| `producedThrough` | 이 버퍼에서 생성된 가장 높은 로컬 시퀀스 |
| `releasedThrough` | 더 이상 대기 중이지 않은 연속 시퀀스. 폐기 또는 축출을 포함할 수 있습니다 |
| `committedThrough` | `firstTrackedId`부터의 연속적이고 내구성 있는 페이로드 수신 확인. 대기 중이거나 미검증되었거나 손실된 항목에서 멈춥니다 |
| `committedRows` | 초기 데이터베이스 커밋 또는 이후 페이로드 바인딩 조정을 통해 확인된 항목 수 |
| `discardedRows` | 거부 사유를 기록한 뒤 해제되어 영구적으로 거부된 항목 수 |
| `unverifiedRows` | 내구성 있는 페이로드 증명이 없는 해제된 항목 수 |
| `evictedRows` | 로컬 버퍼 제한으로 인해 제거된 미전달 항목 수 |
| `lastCommittedAt`, `lastLossAt` | 확인된 커밋 및 알려진 손실에 대해 영구 저장된 타임스탬프 |
| `reconciliation` | 이후의 `verifiedRows`, `restoredRows`, `lastReconciledAt` 및 증명 범위(`master` 또는 `source`) |

0인 `unverifiedRows` 카운트는 `firstTrackedId`부터의 이 기록된 에포크(epoch)를 다룹니다. 수신 확인 집계가 도입되기 이전의 수신자에서 처리된 오래된 버퍼 행은 `syncOutcome = NULL`일 수 있습니다. 이 값이 없다고 해서 영속성이나 손실 여부가 확정되는 것은 아니며, 해당 행은 이 조정 경계(frontier) 밖에 있으므로 암묵적으로 인증되지 않습니다.

이 시퀀스 필드들은 정수 정밀도를 유지하기 위해 문자열입니다. 첫 번째 추적 항목 이전의 경계는 아직 연속된 수신 확인이 증명되지 않았음을 의미합니다. 카운터는 명시된 추적 에포크에 적용됩니다. 큐가 비더라도 손실은 계속 표시되며, 재시작이나 보존 정리(retention pass)로 인해 지워져서는 안 됩니다.

마스터는 각 수신 확인 결과를 해당 데이터와 동일한 트랜잭션에 영구 저장합니다. 응답이 손실되어 배치가 반복되더라도 그 결과는 유지되므로, 이전에 폐기된 항목이 커밋된 중복 항목으로 바뀌지 않습니다. 폐기 기록에 실패하면 소스는 해당 항목을 대기 상태로 유지합니다. 마이그레이션 `015_persistent_metrics`부터 메트릭은 동일한 트랜잭션 내에서 Titan의 PostgreSQL 어댑터를 통해 기록됩니다. 따라서 성공적인 수신 확인은 페이로드와 원장(ledger) 항목이 모두 커밋되었음을 증명합니다. 원래 측정 타임스탬프와 인증된 소스 노드는 그대로 보존됩니다.

업데이트된 슬레이브 데몬에서는 Titan의 SQLite 어댑터가 차트 이력과 복제 아웃박스를 하나의 트랜잭션으로 기록합니다. 아웃박스 쓰기가 실패하면 두 작업 모두 롤백되며, 동일한 샘플 ID로 재시도해도 중복이 큐에 추가되지 않습니다. 이는 지연된 샘플을 건너뛸 수 있었던 기존의 폴링 워터마크(watermark) 방식을 대체합니다. 차트 보존 정리는 전달되지 않은 아웃박스 항목을 절대 삭제하지 않습니다.

과거의 `unverifiedRows`는 업그레이드로 자동 승격되지 않습니다. 이전의 인메모리 대상은 원본 샘플을 영구 저장하지 않고 값을 수신했을 수 있습니다. 구형 노드는 새로운 내구성 있는 수신 확인을 즉시 받을 수 있지만, 원자적 로컬 아웃박스를 사용하려면 자체 백엔드 업데이트가 필요합니다. 버퍼 제한과 알려진 손실 카운터는 계속 적용됩니다. [메트릭 영속성 진단](./observability.md#metric-persistence-and-confirmation)을 참고하세요.

### 과거 메트릭 수신 확인 조정 {#reconcile-historical-metric-receipts}

보존되어 있는 해제된 메트릭 항목을 검사하려면 `omnitron --json node reconcile <node>`를 사용하십시오. 식별된 이력을 복구하려는 경우 `--restore`를 추가하십시오. 페이지는 항목 수와 바이트 단위로 제한되며, 소스 에포크/경계를 고정하고 키셋 커서(keyset cursor)를 반환합니다. 일반 수집 및 복제는 독립적으로 계속 실행됩니다.

샘플은 메트릭 이름, 애플리케이션, 소스 노드, 레이블, 원본 타임스탬프 및 값이 모두 일치할 때만 매칭됩니다. 리샘플링된 차트는 정확한 원본 샘플이 아닙니다. 다른 내용으로 동일한 식별자를 재사용하면 트랜잭션이 실패합니다. 누락된 이력은 일반 수집과 동일한 안정적인 샘플 식별자와 Titan PostgreSQL 어댑터를 사용하여 복원됩니다. 과거 시점의 데이터를 복원하더라도 최신 게이지 값은 덮어쓰지 않습니다.

마스터의 `sync_reconciliations` 저널에는 새로운 `present` 또는 `restored` 증명, 페이로드 해시, 샘플 식별자, 소스 에포크, 원래 원장 결과, 수신 확인 ID 및 검증 시간이 기록됩니다. 복원된 샘플, 증명 및 요약 카운터는 함께 커밋됩니다. 원래의 `sync_ingested` 선언은 보존됩니다. 즉, 현재 시점의 복구가 레거시 수신자가 원래 전달 시점에 데이터를 커밋했음을 증명하는 것은 아닙니다.

소스 측에서는 증명이 여전히 보존되어 있는 불변 페이로드 및 에포크와 일치해야 합니다. 소스 저널과 `unverifiedRows` 감소 및 `committedRows` 증가는 하나의 SQLite WAL/FULL 트랜잭션으로 커밋됩니다. 수신 확인은 소스 스냅샷을 읽기 전에 SQLite 라이터(writer)를 먼저 예약하므로, 동시 진행 중인 실시간 수집이 지연된 읽기-쓰기 승격을 무효화할 수 없습니다. 원래의 `syncOutcome`과 `syncedAt`은 변경되지 않습니다. 페이지 반복이나 응답 손실이 발생해도 항목이 중복 집계되거나 두 번 복원되지 않습니다. 실패 후에는 동일한 커서를 다시 시도하면 되며, 큐 초기화나 데이터베이스 복원은 필요하지 않습니다. 다른 카테고리, 정리(prune)된 페이로드, 거부된 항목, 충돌하는 내용 및 다른 에포크의 데이터는 이 메트릭 복구 경로를 통해 인증할 수 없습니다.

선택적 저널은 Titan/Kysera를 통한 공개 Omnitron 마이그레이션 러너를 사용하여 체크섬이 적용된 자체 `sync_reconciliation_migrations` 이력을 가집니다. 이 저널은 두 개의 테이블을 추가하며 핵심 레지스트리는 변경하지 않습니다. 동일한 코드로 빌드되어 검토를 거친 워커는 애플리케이션 소유권이나 서비스 유닛을 변경하지 않고도 실행 중인 데몬과 나란히 구형 노드를 조정할 수 있습니다. 워커를 고정(pin) 및 검증하고, 노드의 기존 네이티브 의존성을 사용하며, 먼저 구형 런타임으로 데이터베이스를 다시 여는 테스트를 수행하십시오. 일반 CLI는 RPC를 사용하며 암묵적으로 워커를 설치하지 않습니다.

복원은 `monitoring.metrics.historyMaxAge`를 준수하므로, 보존 기간 경과 후 누락된 이미 커밋된 데이터는 암묵적으로 되살리지 않습니다. 증명은 과거의 커밋을 기록할 뿐, 무기한 페이로드 보존이나 복제본/백업 가용성을 보장하지는 않습니다. 증명 저널은 전체 페이로드 없이 차트 및 큐 보존 주기와 독립적으로 해시와 식별자를 보존합니다. 미해결 과거 공백이나 기록된 손실이 남아 있는 동안에는 연속 경계가 보수적으로 유지되어 이전 경계에 머무를 수 있습니다. 모든 공백이 해결되고 알려진 손실이 남아 있지 않을 때만 그 불확실성을 넘어 전진합니다. CLI와 Console은 검증/복원된 수치를 미해결 이력과 구분하여 표시하며, 읽을 수 없는 증명 저널은 명시적인 진단 오류로 남습니다.

### 전송 영수증 이전의 이력 {#history-before-delivery-receipts}

`firstTrackedId` 이전의 데이터에는 원본 지속 전송 증명(durable delivery proof)이 없습니다. 일반적인 `node reconcile` 명령은 의도적으로 추적된 경계(tracked frontier) 내부에만 머무릅니다. 별도의 보존 이력 감사를 통해 원본 클레임을 다시 쓰거나 해당 경계를 뒤로 이동하지 않고도 현재 존재하는 항목을 확인할 수 있습니다.

레거시 이력을 복구할 때는 다음 순서를 따릅니다.

1. 큐 보존 정책이 더 많은 증거를 제거하기 전에 원본 노드에서 일관된 SQLite 스냅샷을 보존합니다. 오래된 스냅샷과 PostgreSQL 백업의 목록을 작성하고, 검증용 데이터베이스와 합성 스모크 테스트 레코드는 제외합니다.
2. 겹치는 소스 식별자를 전체 콘텐츠와 대조하여 검증합니다. 원본 버퍼 시퀀스 또는 로그 UUID를 기준으로 반복된 스냅샷을 병합(union)합니다. 소스 파일 해시, 정확한 시간 범위, 행 수 및 누락된 시퀀스 범위를 기록합니다.
3. 제한된 페이지(bounded pages)를 대상과 대조하여 검사합니다. 메트릭은 원본 이름, 값, 타임스탬프 및 정규화된 레이블과 일치해야 합니다. 리샘플링된 게이지는 원본 측정값이 아닙니다. 이전 SQLite 로그는 전송된 마이크로초 시퀀스 대신 밀리초 단위를 보존했으므로, 모든 구조화된 필드와 동일한 레코드 수를 포함하여 보존된 정밀도 수준에서 비교합니다.
4. 누락된 적격 레코드만 복원합니다. `reconcileHistoryPage`는 Titan의 PostgreSQL 트랜잭션 어댑터를 사용하며, 페이로드, 페이지 증명 및 진행 카운터는 지속성 PostgreSQL 설정과 함께 커밋됩니다. 검토된 유지보수 워커에서는 인증된 전송(authenticated transport), 네이티브 런타임 및 메모리/페이지 예산을 명시적으로 유지합니다. 데몬은 이를 암묵적으로 설치하거나 실행하지 않습니다.
5. 복구 후 읽기 전용 콘텐츠 비교를 반복합니다. 해결되지 않은 범위나 정밀도 제한 사항을 포함하여 스냅샷과 감사 보고서를 보존합니다.

원시 파일은 데이터베이스 스냅샷에 없는 추가 이벤트를 제공할 수 있습니다. 활성 파일의 고정 바이트 범위를 포함하여 호스트에 원본 파일을 보존합니다. 신뢰할 수 있는 절대 타임스탬프와 모호하지 않은 이벤트 식별자를 가진 레코드만 가져옵니다. 삽입하기 전에 전체 구조화된 콘텐츠와 기존 이벤트의 시간 및 메시지를 모두 확인합니다. 메타데이터 불일치는 명시적인 미해결 사례이며, 중복을 추가하거나 이전 행을 덮어쓸 수 있는 허용 조건이 아닙니다. 날짜가 없는 줄과 불완전한 여러 줄 레코드는 아카이브로 보관합니다. 물리적 줄 수는 손실된 이벤트의 수가 아닙니다.

시간/메시지 충돌은 추가적인 식별 증거가 있을 때만 해결할 수 있습니다. 예를 들어, 인접한 두 수명 주기 레코드가 동일한 밀리초에 서로 다른 `workerId` 값을 지정할 수 있습니다. 두 개의 이벤트로 처리하기 전에 원본 줄, 해시 및 저장된 모든 필드를 비교합니다. 메타데이터 값이 다르다는 사실만으로는 이벤트가 누락된 것인지 동일한 이벤트가 변환된 것인지 단정할 수 없습니다.

검토된 복구 작업은 `resolvesGap`(`sourceId`, `gapIndex`, `historyGapDigest`에서 생성한 `gapDigest`, `evidenceDigest` 및 간결한 `explanation` 포함)을 갖춘 새로운 `HistoryManifest`로 기록합니다. 이 참조는 동일한 노드와 카테고리에서 이미 검증된 소스와 일치해야 하며, 알려진 양수 갭 개수가 새 소스의 예상 개수와 같아야 합니다. 원본 매니페스트와 페이지 증명은 변경되지 않은 상태로 유지됩니다. 알 수 없는 개수, 변경된 지문(fingerprint), 경합하는 복구 작업 및 만료된 레코드는 갭을 닫을 수 없습니다. 예상되는 모든 행과 올바른 해시 체인을 포함하는 최종 트랜잭션만이 별도의 복구 증명을 노출합니다. 이는 검토된 유지보수 작업이며, 임의의 해결 플래그를 수락하는 새로운 RPC가 아닙니다.

`sync_history_sources`는 불변 매니페스트와 진행 상태를 저장하며, `sync_history_pages`는 순서가 지정된 페이지 해시와 커밋 결과를 저장합니다. 이들의 별도 체크섬 마이그레이션 이력은 Omnitron/Titan/Kysera 러너를 사용합니다. 페이지는 해시 체인을 형성하며, 최종 다이제스트와 총 행 수는 소스 매니페스트와 일치해야 합니다. 응답이 손실되면 동일한 페이지를 재생할 수 있지만, 변경된 데이터, 끊어진 체인 또는 충돌하는 식별자는 트랜잭션을 실패시킵니다. 부분 가져오기는 명시적으로 부분 상태로 유지됩니다. 일반 수집(ingestion), 라이브 게이지, 소스 카운터 및 애플리케이션 소유권은 영향을 받지 않습니다.

`omnitron node check <node>`로 커버리지를 검사하거나 Console 노드 진단에서 **History before receipts · coverage and gaps**를 펼칩니다. 둘 다 동일한 `history` DTO를 읽습니다. 여기에는 소스 시간 범위, 확인된/예상 행 수, 존재/복원된 개수, 검증 시간, 보존된 타임스탬프 정밀도 및 명시적 갭이 포함됩니다. 복구된 갭은 `resolved` 아래에 설명, 검증 시간 및 별도의 소스 ID를 표시하며, 미해결 갭은 계속 표시됩니다. 검증된 소스 범위가 그 이전의 이력을 보증하지는 않습니다. 알 수 없는 수의 누락된 행은 알 수 없는 상태로 남으며, 빈 큐가 이를 0으로 바꿀 수는 없습니다.

복구 중에는 구성된 보존 정책을 준수합니다. 메트릭 복구는 이력 보존 기간(history horizon)을 초과하는 포인트를 거부합니다. 선택된 로그 보존 기간을 벗어난 누락 로그는 `expiredRows`로 집계되어 보존된 소스 아카이브에 남으며, 다시 정리(prune)될 목적으로 재삽입되지 않습니다. 커밋 증명은 특정 시점의 감사를 기술하는 것이지 모든 페이로드의 영구 보존을 의미하지는 않습니다. 데이터베이스 백업은 라이브 테이블에 두 번째 사본을 만들지 않고도 기존 로그 UUID와 전체 콘텐츠를 독립적으로 증명할 수 있습니다.

### 재현 가능한 네이티브 노드 번들 {#reproducible-native-node-bundles}

네이티브 데몬 업데이트는 실행 중인 버전 옆에 나란히 준비합니다. `package-lock.json`이 포함된 번들은 `npm ci --omit=dev`로 설치되며, 설치 프로그램은 후보 디렉터리를 게시하기 전에 해당 잠금 파일에 대한 모든 변경을 거부합니다. 잠금 파일이 없는 이전 번들은 기존 설치 경로를 유지하지만 전이적(transitive) 종속성 버전이 고정되지 않습니다. 반복 가능한 플릿 롤아웃을 준비할 때는 잠금 파일을 포함하고 검증합니다.

설치와 활성화는 분리되어 있습니다. 설치 단계에서는 아카이브 해시를 검증하고, 새로운 형제(sibling) 디렉터리에 설치한 뒤 CLI를 실행하여 결과 종속성 트리를 기록합니다. 해당 버전을 재사용할 때는 전체 설치 영수증을 검증합니다. 실행 중인 릴리스를 제자리에서(in place) 복구하지는 않습니다. 네이티브 종속성은 대상의 OS, 아키텍처 및 Node 런타임에 맞추어 빌드하고 테스트해야 합니다. macOS용으로 동결된 런타임은 Linux 번들이 아닙니다.

여전히 애플리케이션 프로세스를 소유하고 있는 데몬은 전체 노드 업데이트를 위해 제어된 재시작이 필요합니다. 먼저 실행 중이거나 중지된 정확한 애플리케이션 인벤토리, 프로젝트 부팅 정책, 현재 프레임워크 버전, 서비스 유닛, 비공개 상태 및 복제 큐를 캡처합니다. 각 애플리케이션은 종속성이 독립적인지 여부를 선언하거나 가역적인 프레임워크 바인딩 계약을 제공해야 합니다. 유지보수 전에 격리된 사본에서 후보 바인딩과 이전 바인딩의 복원을 모두 검증합니다. 롤백 중에는 애플리케이션 릴리스, 자격 증명 및 데이터를 보존하며, 백업 이후에 수집된 항목 위로 이전 복제 데이터베이스를 복원해서는 안 됩니다.

활성화 전에 Omnitron은 후보의 격리된 리더(isolated reader), 서비스 중인 Node 실행 파일, 프리로드 인수, 작업 디렉터리 및 비공개 환경을 사용하여 이전에 온라인 상태였던 애플리케이션의 디스크 내 부트스트랩 선언을 읽습니다. 읽기에 실패하면 프로세스를 중지하거나 종속성을 다시 바인딩하기 전에 전환을 거부하며, CLI와 Console은 동일한 업그레이드 실패를 수신합니다. 환경 변수는 노드에 유지되며 인벤토리나 복구 영수증에 기록되지 않습니다. 동일한 부트스트랩 경로는 한 번만 확인되고, 오프라인 애플리케이션은 임포트되지 않으며, 클래식 애플리케이션은 해당 바인딩 및 상태 계약의 적용을 받습니다. 읽기 작업에는 총 2분의 제한 시간이 있습니다. 이는 현재 애플리케이션 바인딩에 대해 로더를 검증하는 것이며, 격리된 사본에서 후보 바인딩을 테스트하는 것을 대체하지는 않습니다.

선언을 읽는 것만으로는 모든 워커 모듈을 임포트하지는 않습니다. 격리되거나 고정된(pinned) 애플리케이션 런타임을 전환하기 전에 패키지 해시 및 네이티브 애드온뿐만 아니라 완전한 물리적 npm 종속성 그래프를 검증합니다. `process`, `buffer` 또는 `events`로 선언된 종속성은 Node에 동일한 이름의 내장 모듈이 있더라도 npm 패키지입니다. 내장 모듈로 대체하는 매니페스트는 해시 검사를 통과하더라도 `process/`와 같은 임포트에서는 실패할 수 있습니다. 각 등록의 검증기와 종속성 스냅샷을 아티팩트와 함께 보관하고, 애플리케이션을 중지하기 전에 불완전한 스냅샷을 거부합니다.

한 번에 하나의 노드씩 업데이트합니다. 다음 노드로 이동하기 전에 이전에 실행 중이던 모든 애플리케이션의 상태, RPC 인증 및 복제 진행 상황을 검증합니다. 실행 중인 데몬만으로는 이 검사를 충족하지 않습니다. [백엔드 핸드오프 워크플로우](./backend-handoff.md)는 별도로 준비된 상주 소유자(resident-owner) 전환 이후에만 사용할 수 있으며, 일반 번들 업그레이드는 프로세스 소유권이나 시스템 계정을 조용히 변경하지 않습니다.

### 롤링 업그레이드 및 데이터베이스 교체 {#rolling-upgrades-and-database-replacement}

마스터와 노드는 독립적으로 업그레이드합니다. 새 마스터는 `committedIds`와 `discardedIds`가 포함된 버전 지정 영수증을 첨부하며, 이전 노드는 이 추가 필드를 무시합니다. 새 노드는 이전 확인 응답(acknowledgement)도 계속 수락하되 미검증 상태로 기록합니다. 사용자 지정 수신기(receiver)로 푸시만 수행하는 워커는 컨트롤러를 업그레이드하기 전에 인증된 풀(authenticated pull)을 지원해야 합니다. 롤아웃을 진행하기 전에 최신 메시 상태와 새 영수증을 확인합니다.

SQLite 마이그레이션 중에도 기존 보류 중 ID는 변경되지 않습니다. 새로 추가되는 항목은 전송(wire) 시 영구적인 무작위 버퍼 에포크(epoch)와 시퀀스를 사용합니다. 따라서 새 로컬 데이터베이스는 마스터 원장에서 이전 데이터베이스의 ID와 충돌할 수 없습니다. 다른 에포크의 영수증은 거부됩니다. 데이터베이스 스냅샷을 복원하는 것은 새 데이터베이스를 생성하는 것과 같지 않습니다. 전체 상태를 함께 복원하고 마스터와 재생(replay)을 조율해야 합니다. 테이블을 복사하거나 시퀀스를 수동으로 재설정하지 마십시오.

SQLite 증거는 Titan과 Kysera가 지원하는 공개 Omnitron 마이그레이션 러너를 사용합니다. 스키마 변경과 마이그레이션 이력은 함께 커밋됩니다. 마이그레이션은 추가(additive) 방식이며 파괴적인 자동 롤백이 없습니다. 이전 마스터도 새 노드 배치를 확인 응답할 수 있지만 영수증은 미검증 상태로 남습니다. 노드가 에포크가 한정된(epoch-qualified) ID를 내보내기 시작한 후에는 바이너리를 다운그레이드하려면 명시적인 호환성 계획이 필요합니다. 이전 프로듀서는 숫자 ID로 되돌아가 다른 원장 키로 보류 중인 항목을 다시 보낼 수 있기 때문입니다. 백엔드 호환성 검사는 마스터와 로컬 노드 마이그레이션 레지스트리를 모두 포함합니다. 마스터 마이그레이션 `014_replication_receipts`는 이전 폐기(discard) 내역을 안정적으로 추론할 수 없기 때문에 과거 결과를 미검증으로 표시합니다. 중복 제거 원장에는 보존 기간(retention window)이 있으며, 무제한 정확히 한 번(exactly-once) 아카이브가 아닙니다.

## Linux 시스템 업데이트 전달 {#linux-system-delivery}

등록된 Linux 호스트는 현재 서비스가 계속 실행 중인 상태에서 검증된 오퍼레이터와 호스트 플랜을 수신할 수 있습니다. 전달과 활성화는 별도의 승인으로 취급하세요. 관리자 계정을 사용하고, 각 호스트의 원본 인박스 ID, 매니페스트 다이제스트 및 리뷰를 보관하세요.

| 단계 | 명령 | 보관할 증빙 자료 |
| --- | --- | --- |
| 호스트 식별 | `omnitron fleet rollout delivery-recipient <node>` | 고정된(pinned) 관리자 등록 정보입니다. 노드에 연결하지 않고 컨트롤러 레코드를 읽습니다. |
| 수신기 아카이브 승인 | `omnitron fleet rollout import-receiver-catalog <directory>` | 원본 아카이브에 대한 로컬 카탈로그 리뷰 및 독립적인 검증(qualification) 증빙입니다. |
| 수신기 바인딩 | `omnitron fleet rollout import-receiver <binding>` | 선택한 수신 대상(recipient)의 로컬 인박스 ID 및 매니페스트입니다. |
| 수신기 설치 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review`는 다이제스트를 반환합니다. `install` 및 `inspect`에는 해당 다이제스트와 원본 매니페스트가 필요합니다. 설치해도 런타임 선택 상태는 변경되지 않습니다. |
| 오퍼레이터 또는 플랜 가져오기 | `omnitron fleet rollout delivery-import <binding>` | 각 전달마다 별도의 로컬 인박스와 매니페스트를 사용합니다. |
| 입력 파일 전달 | `omnitron fleet rollout delivery <operation> <inboxId>` | `review`에서 얻은 수신 대상 다이제스트를 보관하세요. 이를 `operator` 또는 `plan`과 이후의 `inbox-status` 또는 `inspect`에 사용합니다. |
| 전환 리뷰 | `omnitron fleet rollout system-transition prepare <inboxId>` | **plan** 인박스, 해당 매니페스트, 수신 대상 리뷰 및 네이티브 선택 리비전을 사용합니다. 승인하기 전에 반환된 스택과 애플리케이션 및 컨테이너 수를 확인하세요. |

위 항목들은 명령 이름입니다. 필요한 입력값은 고정된 CLI의 `--help`를 참고하세요. 전환의 `apply`만 리뷰된 전환을 요청할 수 있습니다. `apply`와 `recover` 모두 `--recipient-review`의 수신 대상 다이제스트에 더해 `--review`에 원본 준비(preparation) 다이제스트를 요구합니다.

**응답이 유실된 경우**에도 동일한 인박스를 유지하세요. 수신기 설치의 경우 `receiver inspect`를 사용합니다. 수동(passive) 전달의 경우 `delivery inbox-status`와 `delivery inspect`를 비교합니다. 전환의 경우 복구를 고려하기 전에 원본 인스턴스와 오퍼레이터 영수증(receipt)을 확인하세요. 또 다른 apply 요청을 보내면 이미 진행 중인 전환이 중단될 수 있습니다.

### 호스트가 작업을 이어받는 시점 {#linux-host-operations}

수신 대상 측에서는 `omnitron service system-delivery`가 파일을 수신하기 전에 등록된 엔드포인트, 계정 및 물리 인스턴스를 확인합니다. `omnitron service system-transition`은 리뷰된 systemd 페어 전환을 감독합니다. 호스트 측 조정(reconciliation)은 중단된 작업을 검사할 수 있습니다. 외부 교체 이후의 포워드 부트(forward boot)에는 별도의 `review-forward` 다이제스트가 필요합니다. `omnitron service system-transition-worker`는 전환 메커니즘에 의해 실행되는 숨겨진 워커입니다. 수동으로 호출하지 마세요.

검증 입력값, 승인 조건 및 복구 절차는 [0.4.42 호스트 업그레이드 가이드](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md)를 참고하세요.

## 멀티 리전 패턴 {#multi-region-patterns}

독립적인 리전마다 고유한 클러스터 ID와 권한 데이터베이스를 사용하세요. 단일 크로스 리전 컨트롤 플레인을 구성하려면 모든 참여 노드가 리스(lease) 시간 예산 내에 동일한 쓰기 가능 프라이머리에 도달할 수 있어야 합니다. 독립적으로 관리되는 노드는 클러스터에 등록하지 않고도 플릿 인벤토리와 복제 기능을 사용할 수 있습니다.

## 연결 끊김 및 데이터베이스 장애 조치 {#connectivity-loss-and-database-failover}

네트워크가 분리된 컨트롤러는 갱신에 실패하거나 로컬 마감 시간이 지나면 사용 가능한 권한을 잃습니다. 권한 있는 프라이머리를 읽을 수 없는 워커는 새로운 중지(stop) 효과를 거부합니다. 읽기 전용 스탠바이(standby)는 중지를 인가할 수 없습니다. 데이터베이스 복구 후에는 복원된 리스 이력을 수신 대상이 수락한 에포크(epoch)와 비교하세요. 이전 에포크이거나 동일한 에포크에서 인카네이션(incarnation)이 충돌하는 경우 조정이 필요합니다. 부분적으로 수행된 작업을 재시도하기 전에 기존 애플리케이션 소유자(owner)를 유지하고 노드 영수증을 검사하세요.

## 운영 명령 {#operations}

| 작업 | 명령 |
| ---- | ------- |
| 클러스터 상태 확인 | `omnitron cluster status` |
| 현재 리더십 해제 (관리자) | `omnitron cluster step-down` |
| 노드 등록 | `omnitron node add --name N --host H ...` |
| 모든 노드 확인 | `omnitron node check` |
| 노드 드레인(drain) | `omnitron --json` 후 `OmnitronFleet.drainNode` (아직 CLI 단축 명령 없음) |
| 노드별 연결 확인 | `omnitron node check <id>` |
| 플릿 상태 | `omnitron fleet status` |
| 플릿 헬스 | `omnitron fleet health` |
| 플릿 메트릭 | `omnitron fleet metrics` |

## 안티패턴 {#anti-patterns}

- **관측된 리더 상태를 이후 효과에 대한 인가로 간주하는 것.** 데이터베이스 트랜잭션이나 원격 수신 대상에서 현재 에포크를 요구해야 합니다.
- **하나의 조정 네임스페이스 내 컨트롤러들이 독립적인 데이터베이스를 사용하는 것.** 모든 경합 컨트롤러는 복구 시에도 에포크가 보존되는 단일 쓰기 가능 권한 데이터베이스를 사용해야 합니다.
- **레거시 피어 투표와 PostgreSQL 리스를 혼용하는 것.** 조정된 작업을 승인하기 전에 리뷰된 플랜을 통해 활성화된 모든 참여자를 전환하세요.
- **만료된 리스 행을 삭제하는 것.** 이는 펜싱(fencing) 에포크를 초기화하므로, 이력을 삭제하지 않고 소유권만 해제하세요.
- **무제한 풀/락 대기.** 유한한 풀 획득 마감 시간을 설정하세요. 리스 작업은 이미 SQL 문과 락 대기에 상한을 두고 있습니다.
- **`OmnitronSync`를 저지연 RPC로 취급하는 것.** 이는 공칭 15초 주기의 마스터 풀(pull) 간격을 가지는 배치 복제입니다. 데몬 간 실시간 조정이 필요하다면 해당 서비스로 직접 RPC를 사용하세요.
- **슬레이브의 `data/daemon-state.db`을 편집하고 전파되기를 기대하는 것.** 슬레이브는 마스터 설정의 다운스트림입니다. 편집 내용은 다음 동기화 시 덮어써집니다.

## 관련 문서 {#see-also}

- [아키텍처](./architecture.md#cluster-subsystem) — 클러스터가 속하는 위치
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [서비스 레퍼런스](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [데몬](./daemon.md#daemon-configuration) — 클러스터 설정 필드
