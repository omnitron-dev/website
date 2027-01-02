---
sidebar_position: 2
id: "ko/omnitron/architecture"
slug: "/ko/docs/omnitron/architecture"
title: "아키텍처"
description: "Omnitron 노드의 구조, owner와 guardian의 역할, 프라이빗 플릿(fleet) 관리, 데이터 흐름 및 업데이트 경계를 도해와 함께 안내합니다."
locale: "ko"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# 노드 내부에서 플릿 전체까지 {#inside-a-node-across-your-fleet}

**노드(node)**는 Omnitron 인스턴스를 실행하는 머신입니다. **스택(stack)**은 프로젝트를 위해 선택된 애플리케이션과 인프라의 집합입니다. 워크스테이션에서 자체 스택과 원격 노드를 관리할 수 있으며, 전용 관리 서버를 사용하면 노트북을 열어 두지 않고도 동일한 작업을 수행할 수 있습니다.

제어 평면(control plane)은 사용자의 설치 환경에 속하며, 사용자와 대상 머신 사이에 Omnitron이 운영하는 클라우드가 개입할 필요가 없습니다. 운영 데이터의 저장 위치는 [프라이버시 및 소유권](../foundations/privacy.md)을, 슈퍼바이저 주변에 Titan, Netron, Prism, Lumen이 어떻게 배치되는지는 [풀스택 구성도](../foundations/architecture.md)를 참고하세요.

## 하나의 노드, 세 가지 고유한 역할 {#component-map}

**레지던트 모드(resident mode)**에서는 backend가 관리 요청을 수락하고, owner가 애플리케이션을 감독하며, guardian이 backend를 감독합니다. 이렇게 역할을 분리하면 호환되는 backend 업데이트 시 실행 중인 애플리케이션 프로세스를 유지할 수 있습니다.

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

다이어그램의 상태 실린더는 여러 저장소를 묶어 표현한 것이며, 하나의 공유 트랜잭션이 아닙니다. 각 구성 요소는 자체적인 영속 레코드를 소유합니다. Docker, PostgreSQL, 애플리케이션 데이터는 각각 독립적인 수명 주기를 가집니다.

| 구성 요소 | 핵심 역할 | 오해하지 말아야 할 점 |
| --- | --- | --- |
| **Backend** | 명령을 수신하고 권한을 검사하며 프로젝트, 릴리스, 진단을 관리 | 모든 애플리케이션의 부모 프로세스가 되어야 하는 프로세스가 아님 |
| **Owner** | 애플리케이션 프로세스, 워커, 풀 및 개발용 파일 감시(watch)를 유지 | 관리자 계정이나 프로젝트 소유자(person)가 아님 |
| **Guardian** | 선택된 backend 세대(generation)를 감독하고 교체를 조율 | 보조 머신이나 고가용성 클러스터가 아님 |
| **OS 서비스 관리자** | 호스트에서 owner와 guardian을 독립적으로 감독 | 호스트 자체나 디스크 손실에 대한 보호 수단이 아님 |
| **Console** | backend의 관측 결과를 표시하고 인가된 요청을 전송 | 애플리케이션 상태의 독립적인 원본(source of truth)이 아님 |

기본값인 **결합 모드(coupled mode)**는 backend 프로세스 내부에서 실행을 유지하므로, 레지던트 모드가 제공하는 애플리케이션 유지형 backend 교체 기능을 지원하지 않습니다. 레지던트 모드를 처음 활성화할 때는 애플리케이션 재시작이 필요합니다. 관리형 레지던트 감독은 현재 macOS와 Linux를 대상으로 합니다. 업데이트 경로를 선택하기 전에 [핸드오프 규약](./backend-handoff.md)을 먼저 읽어 보세요.

## 장애 경계 살펴보기 {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="ko" />

이는 개념 설명을 위한 시나리오이며 실제 머신에 대한 실시간 연결이 아닙니다. 제어 연결이 끊겼다는 것은 프로세스가 중지되었음이 아니라 **상태를 알 수 없음(unknown)**을 의미합니다. owner 교체는 backend만 교체하는 작업과는 별개의 작업이며 애플리케이션 유지보수 시간대(maintenance window)가 필요합니다.

## Console의 실행 카드 읽기 {#console-execution-card}

`Owner PID 12871 · epoch 134 · active`와 같은 카드를 볼 때는 다음과 같이 해석합니다.

| 필드 | 의미 | 활용 방법 |
| --- | --- | --- |
| **Owner PID** | 해당 머신에서의 owner 프로세스 ID | 해당 프로세스를 진단할 때 사용합니다. PID 자체만으로는 영속적인 식별자가 아닙니다 |
| **Epoch** | 로컬 owner/컨트롤러 권한 부여(authority grant)의 세대 번호 | 이전 권한과 현재 수락된 권한을 구분하는 데 사용합니다. 패키지 버전이나 애플리케이션 재시작 횟수가 아닙니다 |
| **Active** | 해당 실행 제어 권한 부여의 현재 단계 | 모든 애플리케이션이 정상(healthy)임을 증명하지는 않습니다 |
| **Independent OS supervision** | owner와 guardian이 호스트에서 별도의 서비스 감독을 받음 | backend를 재시작하더라도 애플리케이션 프로세스 트리를 종료할 필요가 없습니다 |
| **Guardian PID** | backend 세대를 감독하는 로컬 프로세스 ID | 애플리케이션 감독과 분리하여 backend 감독 상태를 진단할 때 사용합니다 |
| **Last owner observation** | backend가 마지막으로 owner 관측 정보를 수집한 시각 | 데이터의 최신성을 판단할 때 사용합니다. 오래된 관측 정보라고 해서 프로세스가 중지되었다는 증거는 아닙니다 |

애플리케이션과 스택 이름은 각 프로젝트에서 지정하며, 이 다이어그램의 추가적인 역할(role)이 아닙니다. 애플리케이션 상태, 릴리스 확인, 컨트롤러 연결성은 각각 별개의 관측 항목입니다.

## 워크스테이션에서 프라이빗 플릿으로 {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

위는 배치 옵션들을 나타낸 것이며, 서로 경쟁하는 두 개의 컨트롤러를 만들라는 의미가 아닙니다. 하나의 컨트롤러 토폴로지와 권한 정책을 선택하세요. DMZ에 위치한 컨트롤러에는 등록된 노드로 향하는 명시적 방화벽 경로가 필요하며, 호스트를 DMZ에 둔다고 해서 그 자체로 보안 경계가 형성되지는 않습니다.

**플릿(Fleet)**은 인벤토리와 원격 작업을 제공합니다. **클러스터 코디네이션(Cluster coordination)**은 선택적으로 PostgreSQL 기반의 권한 임대(authority lease)를 제공합니다. 두 기능 모두 데이터베이스를 자동으로 이동하거나, 실행 중인 프로세스를 다른 호스트로 마이그레이션하거나, 네트워크 분할 상황에서도 모든 작업을 안전하게 보장하지는 않습니다. 모든 작업에는 수신 측의 권한 검사와 관측된 결과가 필요합니다. 구현된 규약은 [클러스터 가이드](./cluster.md)에서 설명합니다.

브라우저를 닫거나 워크스테이션 연결이 끊어지더라도 그 자체로 원격 노드의 레지던트 애플리케이션이 중지되지는 않습니다. 실시간 관리와 관측을 재개하려면 연결이 복구되어야 합니다. 또한 애플리케이션은 여전히 자체 데이터 및 네트워크 종속성의 영향을 받습니다.

## 실행 요청의 흐름 따라가기 {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

오케스트레이터는 선택된 애플리케이션 그래프를 해석하고 해당 프로세스를 실행합니다. 개발 모드에서는 소스를 빌드하고 변경 사항을 감시할 수 있으며, 선택된 릴리스는 보존된 아티팩트를 실행합니다. 프로세스 포크(fork) 성공, 헬스 프로브 통과, 릴리스 확정은 각각 다른 사실입니다. 제출한 명령을 곧바로 성공으로 간주하지 말고 그에 따른 관측 결과를 확인하세요.

## 노드로의 연결 {#the-three-planes}

Netron은 RPC 규약을 제공합니다. 클라이언트가 규약에 도달하는 방식은 전송 계층(transport)과 호출자 신원에 따라 결정되며, 애플리케이션 RPC 서비스와 관리 API는 별도의 권한 경계를 가집니다.

### 로컬 관리 소켓 {#1-management-plane--unixomnitrondaemonsock}

로컬 관리 경로는 일반적으로 `~/.omnitron/daemon.sock`입니다. 파일시스템 권한을 통해 인스턴스 계정으로 접근이 제한됩니다. 로컬 소켓 접근은 높은 권한을 가지므로, 단순히 로컬 프로세스라는 이유만으로 신뢰할 수 없는 프로세스와 공유하지 마세요.

### 원격 RPC {#2-public-tcp-plane--tcp00009700}

구성된 TCP 리스너는 인증된 원격 클라이언트에 서비스를 제공합니다. `host`를 생략하면 `effectiveBindHost()`는 기본 역할인 `master`에서는 `127.0.0.1`로, `slave`에서는 `0.0.0.0`으로 기본 설정됩니다. 실제로 사용 가능한 원격 배포 환경을 구축하려면 의도적인 리스너 설정과 네트워크 정책이 필요합니다. RPC 인증은 전송 암호화가 아니므로, 배포 환경에 적합한 보안 네트워크나 전송 계층을 구성하세요.

### 브라우저 RPC {#3-http--ws-plane--http00009800}

표준 호스팅 Console 구성에서는 nginx가 웹 번들을 서빙하고 Netron HTTP 및 WebSocket 요청을 backend로 프록시합니다. `httpPort: 9800`을 사용하면 공개 Console은 `9800` 포트에서 동작하며 backend 브리지 포트는 `9801`과 `9802`가 됩니다. 선택한 호스트 및 포트 설정은 [구성 가이드](./configuration.md)를 참고하세요. 이 포트 번호들이 퍼블릭 인터넷 노출을 권장하는 것은 아닙니다.

### 인증 및 역할 {#auth-model--three-roles}

데몬의 `viewer`, `operator`, `admin` 역할은 관리 메서드를 제어합니다. 인증 엔드포인트는 자체 정책을 따릅니다. 요청이 CLI, Console 또는 에이전트 어댑터 중 어디에서 시작되었든 동일한 backend 검사가 적용됩니다. 자세한 내용은 [인증 및 RBAC](./auth-rbac.md)를 참고하세요.

## 시작, 교체 및 복구 {#daemon-lifecycle}

레지던트 모드의 시작 과정에서는 owner, guardian, 선택된 backend를 구성하고, 영속화된 프로젝트 의도(intent)를 조정(reconcile)한 뒤 애플리케이션을 관측합니다. 호환 가능한 backend 핸드오프는 owner가 살아 있는 상태에서 후보 프로세스를 검사하고, 체크포인트를 기록하며, 제어권을 이전한 뒤 복구를 검증합니다.

**owner 업데이트**는 애플리케이션 실행 호스트를 중지하고 새로 생성합니다. 업데이트 계획에는 재시작할 스택, 중지 상태로 둘 스택, 유지할 인프라, 그리고 복구에 필요한 이전 아티팩트가 명시되어야 합니다. backend 롤백으로는 애플리케이션 데이터베이스 마이그레이션을 되돌릴 수 없습니다. 전체 호스트 장애가 발생하면 Console을 다시 연결하는 것뿐만 아니라 호스트와 영속 데이터를 복구해야 합니다.

### 프로세스 식별 {#pid-manager}

PID 파일과 내부 런타임 레코드는 로컬 프로세스를 식별합니다. 또한 작업은 owner 신원, 권한 세대(authority generation) 및 런타임 증거에 바인딩됩니다. 재사용된 PID를 이전 프로세스가 계속 살아 있다는 증거로 간주해서는 안 됩니다.

### 영속 상태 {#state-store--statejson}

제어 상태는 SQLite를 기반으로 저장됩니다. backend의 `data/daemon-state.db`는 레지스트리와 의도(intent)를 저장하며, 레지던트 실행은 자체 `execution/state.db`를 가집니다. 런타임 선택기는 별도의 `runtime/state.db`를 사용합니다. 로그 전달에는 별도의 저널이 사용됩니다. 기존의 `state.json` 설정은 레거시 상태를 가져오기(import) 위한 경로일 뿐, 현재의 공식 저장 모델이 아닙니다.

영속화된 의도는 무엇이 실행되어야 하는지를 나타냅니다. 프로세스 관측 정보는 실제로 확인된 상태를 나타냅니다. 저장된 관측 정보만으로는 현재 프로세스가 살아 있음을 증명할 수 없습니다. 알 수 없는(unknown) 결과를 해결하기 위해 제어 상태를 삭제하지 마세요.

### 예약된 작업 {#daemon-scheduler}

예약된 진단, 백업 및 조정(reconciliation) 작업에는 각자의 실행 비용과 리소스 비용이 따릅니다. 업데이트 승인(admission) 절차는 컨트롤러를 퇴역시키기 전에 진행 중인 작업을 확인합니다. 장기 실행 작업에는 제한된 실행 범위와 기록된 결과가 필요하며, 주기적인 타이머만으로는 영속적인 스케줄링이 되지 않습니다.

## 독립적인 수명 주기를 유지하는 인프라 {#infrastructure-subsystem}

backend는 선언된 리소스를 해석하고 해당 인프라 공급자(provider)를 호출합니다. Docker는 컨테이너와 볼륨을 관리하며, 데이터베이스는 자체 영속 레코드를 관리합니다. 애플리케이션 owner는 애플리케이션 실행을 관리합니다.

검토된 애플리케이션 재시작은 기존 컨테이너와 데이터를 유지할 수 있습니다. 반면 인프라 선언이 변경되면 별도의 컨테이너 업데이트가 필요할 수 있습니다. 모든 재시작이 동일한 효과를 낸다고 가정하지 말고 계획에서 네이티브 리소스 식별자, 볼륨 보존 여부, 백업 복구 방안을 확인하세요. 자세한 내용은 [인프라](./infrastructure.md)와 [릴리스 준비 상태](./release-readiness.md)를 참고하세요.

## 운영자 서비스와 Console {#built-in-rpc-services}

프로젝트, 릴리스, 백업, 파일, 터미널 및 모니터링 서비스는 범위가 지정된 backend 작업을 노출합니다. 메서드 규약 목록은 [서비스 레퍼런스](./services-reference.md)에서 확인할 수 있으며, 사용 가능 여부는 데몬 역할과 구성에 따라 달라집니다.

### Console 호스팅 {#webapp-host}

Console은 Prism/React 클라이언트입니다. 프론트엔드는 애플리케이션 릴리스와 무관하게 독립적으로 교체할 수 있지만, 프론트엔드와 backend 간의 규약은 계속 호환되어야 합니다. Console의 테이블과 상태 카드는 관측 정보의 최신성 여부를 포함하여 backend의 관측 결과를 표시합니다.

## 운영 데이터 흐름 따라가기 {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

전달 컨슈머(consumer)는 자신의 진행 상황을 스스로 확인 응답(acknowledge)합니다. 필수 컨슈머가 전달을 확인할 때까지 레코드는 유지되어야 합니다. 따라서 수집기(collector) 연결이 끊어지면 백로그가 쌓여 디스크 공간을 차지할 수 있습니다. 이는 공급업체의 필수 분석 피드가 아니라 사용자의 스토리지 정책에 따라 관리되는 운영 데이터입니다.

### 메트릭 {#data-flow--metrics-aggregation}

프로세스 관측 결과는 로컬 이력과 복제 아웃박스(replication outbox)에 기록됩니다. 컨트롤러는 대기 중인 레코드를 가져와 결과 이력을 영속 저장합니다. 차트는 누락된 샘플과 정상적인 0 값을 구분해 표시해야 합니다. 수집, 보존 및 스토리지 진단에 관한 내용은 [관측성 가이드](./observability.md)에서 다룹니다.

### 클러스터 권한 {#data-flow--leader-election-cluster-mode}

활성화되면 PostgreSQL이 컨트롤러 임대(lease)의 획득과 갱신을 직렬화합니다. 이 임대의 epoch는 클러스터 권한에 속하며, Console에 표시되는 로컬 owner epoch와는 구분됩니다. 이를 지원하는 수신 측(recipient)은 보호된 효과(protected effect)를 수행하기 전에 권한을 검증합니다. 이는 독립적인 합의 쿼럼(consensus quorum)이나 일반적인 자동 페일오버 보장이 아닙니다. 자세한 내용은 [권한 및 효과 펜싱(fencing)](./cluster.md#authority-and-effect-fencing)을 참고하세요.

### 제어 스토리지와 애플리케이션 스토리지 {#database-and-diagnostics-boundaries}

제어 평면 데이터베이스는 작업과 관측 정보를 저장합니다. 애플리케이션 데이터베이스는 해당 애플리케이션의 레코드를 저장합니다. 데이터베이스를 진단할 때는 대상 프로젝트와 스택을 선택하세요. 컨트롤러 데이터베이스가 정상(녹색)이라고 해서 프로젝트 데이터베이스에 연결할 수 있다거나 정상 상태이거나 백업되었음을 의미하지는 않습니다.

## 전체 구성 정리 {#putting-it-together}

[구성](./configuration.md) 및 [프로젝트/스택 모델](./projects.md)부터 시작한 다음 [릴리스 워크플로](./releases.md)를 선택하세요. 컨트롤러 업데이트에는 [backend 교체](./backend-handoff.md)를 사용하고, 실행 호스트를 변경해야 할 때는 별도의 owner 전환 절차를 사용하세요. [복원력 있는 제어 평면 설계](./resilient-control-plane.md)는 제안 사항과 기능 격차(capability gap)를 명시적으로 표시하며, 모든 설치 환경에서 이미 제공되는 보장 목록이 아닙니다.
