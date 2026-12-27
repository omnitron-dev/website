---
sidebar_position: 4
id: "ko/omnitron/daemon"
slug: "/ko/docs/omnitron/daemon"
title: "데몬"
description: "장기 실행 슈퍼바이저 — 수명 주기, 상태 및 RPC 인터페이스."
locale: "ko"
canonicalId: "omnitron/daemon"
canonicalSha256: "b30f0cebbd1a4b26"
---

# 데몬 {#daemon}

백엔드는 CLI, Console 및 메시(mesh)에 서비스를 제공합니다. 기본 결합(coupled) 모드에서는 애플리케이션 프로세스도 직접 소유합니다. 선택적 상주(resident) 실행 모드에서는 이러한 프로세스를 별도의 소유자(owner)에게 유지하므로, 애플리케이션을 재시작하지 않고도 백엔드를 교체할 수 있습니다. 초기 유지보수 기간, 지원 환경, 아티팩트 검증 및 복구에 대해서는 [백엔드 교체](./backend-handoff.md)를 참조하세요.

아래의 수명 주기는 결합 모드를 기준으로 설명합니다. 상주 모드에서는 백엔드가 종료되어도 소유자는 유지되지만, 명시적인 종료 명령을 실행하면 애플리케이션도 중지됩니다.

`src/daemon/` 기준 검증됨:

:::filetree{title="daemon/"}
- `daemon.ts` — 메인 데몬 클래스
- `daemon.rpc-service.ts` — Netron 연동 서비스
- `daemon.module.ts` — Titan 모듈 연결
- `daemon-client.ts` — 타입이 지정된 RPC 클라이언트(CLI에서 사용)
- `daemon-entry.ts` — 독립 실행형 진입점
- `daemon-scheduler.ts` — 주기적 작업 스케줄러
- `pid-manager.ts` — PID 파일 잠금 + 활성 상태 점검(liveness sweep)
- `daemon-state-store.service.ts` — 트랜잭션 기반 SQLite 상태 저장소
- `state-store.ts` — 애플리케이션 스냅샷 및 실행 의도
- `execution-owner.ts` — 독립 애플리케이션 소유자
- `backend-supervisor.ts` — 백엔드 가디언(guardian)
- `backend-upgrade.ts` — 검증된 백엔드 핸드오프
:::

## 수명 주기 {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## 시작 및 노드 진단 {#startup-and-node-diagnostics}

마스터는 Titan이 프로바이더를 즉시(eagerly) 초기화하기 전에 제어 평면 데이터베이스를 준비합니다. 포그라운드 CLI, 분리된(detached) CLI 및 네이티브 슈퍼비전(native supervision)은 모두 이 경로를 공유합니다. `OMNITRON_DATABASE_URL`이 설정되어 있으면 로컬 PostgreSQL 컨테이너를 생성하지 않고 지정된 데이터베이스를 사용합니다. `--no-infra`는 Docker 프로비저닝을 건너뛰지만, 공유 Kysera 마이그레이션 러너를 통해 마스터 스키마는 계속 초기화합니다. 슬레이브는 자체 SQLite 수명 주기를 유지하며 PostgreSQL에 연결하지 않습니다.

백엔드 핸드오프 중에는 이 단계에서 스키마 호환성만 검증하며 프로비저닝이나 마이그레이션은 수행하지 않습니다. 데이터베이스 또는 마이그레이션 실패가 발생하면 상주 소유자를 점유하거나 리스너를 게시하기 전에 시작을 중단하고, 구체적인 원인을 부트 진단에 보존합니다. 백엔드를 교체하기 전에 스키마 변경을 미리 준비하세요.

`omnitron up`은 분리된 데몬을 실행하고 자식 프로세스와 IPC 이벤트 루프 참조를 모두 해제합니다. CLI는 준비 상태 확인을 마친 후 종료되며 데몬은 계속 실행됩니다. RPC가 사용 가능해지기 전에 발생한 실패를 포함하여 시작 시의 stderr 출력은 명령이 보고하는 부트 로그에 추가됩니다.

Nodes API는 등록된 모든 노드에 대해 `getNodeDaemonStatus`, `getNodeDaemonHealth` 및 `getNodeDaemonMetrics`를 제공합니다. 로컬 요청은 CLI와 동일한 실시간 데몬 리더를 사용하며, 원격 요청은 인증된 메시를 사용합니다. `reachable: false`에는 실패 이유가 포함되며 응답 데이터는 없습니다. 이는 상태(health) 판정이 아니며, 원격 요청 실패 시 로컬 노드의 데이터로 폴백하지 않습니다.

### 시작 중 종료 {#shutdown-during-startup}

데몬은 Titan이 시그널 핸들러를 설치하기 전에 정리(cleanup) 작업을 등록합니다. 시작 중에 `SIGTERM` 또는 `SIGINT`가 수신되면 새로운 시작 단계와 활성화된 스택의 시작을 중단합니다. Titan의 첫 번째 종료 작업은 정리가 리소스를 닫기 전에 현재 진행 중인 시작 작업과 실행 중인 상태 모니터의 생성 또는 재시작이 완료될 때까지 대기합니다. 기존의 Titan 종료 제한 시간(deadline)은 여전히 적용되므로, 완료할 수 없는 작업은 정상 정리가 아닌 종료 실패로 보고됩니다.

중단된 시작 과정에서는 `daemon.started`나 교체 백엔드의 준비 완료 신호를 알리지 않습니다. 종료가 대기 중인 동안 실제 작업이 실패한 경우 시작 진단은 오류 상태로 유지됩니다. 백엔드만 종료될 때는 상주 소유자의 애플리케이션이 계속 실행되며, 명시적인 `omnitron down` 명령을 실행하면 애플리케이션 종료를 요청합니다. 이벤트 루프 모니터링과 리로드 시그널 핸들러는 백엔드와 함께 정리됩니다.

## PID 관리자 — `pid-manager.ts` {#pid-manager--pid-managerts}

데몬 잠금 파일 `~/.omnitron/daemon.pid`를 소유합니다. 주요 역할은 다음과 같습니다:

- 부팅 시 **획득(Acquire)**: 배타적 열기(exclusive open) 모드로 파일에 `process.pid`를 씁니다. 파일이 이미 존재하고 내부의 PID가 여전히 살아 있으면 중단합니다.
- **서명 검증(Signature verification).** 파일에는 프로세스 시작 서명(PID + 시작 시간 지문)이 저장됩니다. 재활용된 새 프로세스와 동일한 숫자 값을 가진 오래된(stale) PID는 감지되어 종료된 프로세스로 처리됩니다.
- **활성 상태 점검(Liveness sweep).** 주기적인 검사를 통해 잠금 소유자가 여전히 살아 있는지 확인하며, 소유자가 잠금을 해제하지 않고 비정상 종료된 경우 잠금을 회수합니다.
- `SIGTERM` / `SIGINT` / 정상 종료 시 **해제(Release)**.

`omnitron up`이 "daemon already running"을 보고할 때 동작하는 것이 바로 이 검사입니다.

## 상태 저장소 — `state-store.ts` {#state-store--state-storets}

데몬의 실행 의도를 다른 데몬 상태 표면(PID 잠금, 프로젝트 레지스트리, 노드 레지스트리, 백업 인덱스)과 같은 위치에 있는 **SQLite 기반** 키/값 행(`DaemonStateStore`, `state_kv` 키 `orchestrator:persisted-state`)에 영속화합니다. SQLite WAL 모드 트랜잭션은 기존 `fsync` + 원자적 이름 변경(atomic-rename) JSON 방식이 방지하려던 불완전 쓰기(torn-write) 위험을 제거합니다. 쓰기 작업은 내부 프로미스 체인을 통해 직렬화되므로 연속적인 `save()` 호출이 겹치지 않으며, 호출자는 동기 API를 사용하고 실제 쓰기는 백그라운드에서 대기 처리됩니다.

영속화된 각 앱 항목에는 `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts` 및 `port`가 기록됩니다:

| 모드 | 시점 | 구조 |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic` | 클래식 런처(단일 포크)를 통해 앱이 실행된 경우 | 앱당 하나의 PID + 상태 |
| `bootstrap` | PM 슈퍼바이저(프로세스별)를 통해 앱이 실행된 경우 | 프로세스별 PID + 상태, 상위 앱이 이를 집계 |

**레거시 마이그레이션.** SQLite 기반 코드의 첫 번째 부팅 시 기존 `~/.omnitron/state.json` 파일이 존재하면 한 번 읽어서 SQLite 행으로 마이그레이션한 뒤 연결을 해제(unlink)합니다. 이후에는 해당 JSON 파일이 다시 생성되지 않습니다.

상태는 모든 상태 전이(시작, 중지, 충돌, 재시작) 시마다 영속화됩니다. 데몬 자체가 비정상 종료되더라도 행은 일관된 상태로 유지되며, 다음 부팅 시 데몬이 상태를 복원(rehydrate)하여 실행 중이던 항목을 다시 시작합니다.

### 파일 권한 및 SQLite 잠금 {#file-permissions-and-sqlite-locks}

상태, 복구 인증서 및 로그 저널은 POSIX 시스템에서 소유자 전용 디렉터리(`0700`)와 파일(`0600`)을 사용합니다. 열려 있는 SQLite 데이터베이스에 대한 권한 검사는 다른 파일 디스크립터를 열거나 닫지 않고 메타데이터를 확인합니다. 권한을 강화하기 위해 연 경우를 포함하여 동일한 inode에 대한 어떤 디스크립터라도 닫으면 프로세스의 SQLite 잠금이 해제될 수 있습니다([SQLite 잠금 가이드](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

기존 권한을 복구해야 하는 경우 Omnitron은 심볼릭 링크를 따라가지 않고(no-follow) 소유자를 확인하는 작업을 별도의 단명(short-lived) Node 프로세스에서 수행한 뒤 결과를 검증합니다. 이미 비공개 상태인 데이터베이스는 서브프로세스가 필요하지 않습니다. 심볼릭 링크와 추가 하드 링크는 거부됩니다. Windows에서의 동등한 보호는 OS ACL에 의존하며, POSIX 모드는 Windows 접근 제어를 설정하지 않습니다.

실행 중인 데이터베이스에는 SQLite의 온라인 백업 API를 사용하세요. 실행 중인 데이터베이스의 WAL/SHM 파일을 복사, 교체 또는 삭제하지 마세요. 메모리에 보관된 복구 상태만으로는 활성화 근거로 충분하지 않습니다. 스키마 전환에는 실행 중인 백엔드와 소유자를 식별하는 최신의 영속적으로 읽을 수 있는 인증서가 필요합니다. `pnpm --filter @omnitron-dev/omnitron test:private-storage`는 컴파일된 런타임에 대해 프로세스 간 쓰기 배제, 반복 읽기, 커밋 가시성 및 파일 권한을 검증하며, CI 빌드는 변경 사항을 수락하기 전에 이 테스트를 실행합니다.

## 데몬 스케줄러 — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler`에 등록되어 데몬의 수명 주기에 연결된 소규모 주기적 작업 집합입니다. `registerDaemonJobs()`는 다음을 연결합니다:

| 작업 | 주기 | 비고 |
| -------------------- | -------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (기본값 5초) | 앱 상태를 폴링하고 `titan-metrics`를 통해 기록 |
| `log-rotation` | 60초 | `LogManager.checkRotation` |
| `session-cleanup` | 5분 | 마스터 전용 (인증 서비스 / PG 필요) |
| `alert-evaluation` | `monitoring.healthCheck.interval` (기본값 15초) | 마스터 전용 (PG 필요) |
| `fleet-heartbeat` | `monitoring.healthCheck.interval` (기본값 15초) | 마스터 전용 (PG 필요) |

인증 / 알림 / 플릿(fleet) 서비스가 연결되지 않은 독립 실행형 단일 노드 구성에서는 마스터 전용 작업이 건너뛰어집니다.

## 데몬 구성 {#daemon-configuration}

데몬 자체의 구성(프로젝트 / 에코시스템 구성이 아님)은 `DEFAULT_DAEMON_CONFIG` 객체에 정의되어 있으며, 대부분의 운영자는 이를 수정할 필요가 없습니다. 구성 값은 다음과 같습니다:

| 필드 | 기본값 |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath` | `~/.omnitron/daemon.sock` |
| `port` (TCP) | `9700` |
| `host` (TCP) | `127.0.0.1` |
| `httpPort` | `9800` |
| `pidFile` | `~/.omnitron/daemon.pid` |
| `stateFile` | `~/.omnitron/state.json` |
| `logDir` | `~/.omnitron/logs` |
| `role` | `master` |
| `cluster.enabled` | `false` |
| `cluster.discovery` | `postgres` |
| `cluster.leaseTtlMs` | `15 000 ms` |
| `cluster.heartbeatInterval` | `2 000 ms` |
| `secrets.provider` | `file` |
| `secrets.path` | `~/.omnitron/secrets.enc` |
| `healthMonitor.intervalMs` | `60 000` (분당 1회) |
| `healthMonitor.concurrency` | `20` |
| `healthMonitor.offlineTimeoutMs` | `90 000` |
| `healthMonitor.retentionDays` | `90` (가동 시간 이력) |
| `healthMonitor.uptimeIntervalMs` | `86 400 000` (막대 세그먼트당 24시간) |

`omnitron up`의 CLI 플래그 또는 데몬 구성 파일을 통해 재정의할 수 있습니다(고급 설정 — 프로젝트 에코시스템 구성의 일부가 아닙니다).

### Console 요청 제한 {#console-request-limits}

데몬은 HTTP와 WebSocket 전반에서 하나의 Netron 제한기(limiter)를 공유합니다. 데몬 설정에서 `requestRateLimit`을 구성하세요. 기본값은 60초 윈도우당 클라이언트별 3,000회 요청 및 전체 6,000회 요청입니다. 전송 프로토콜을 전환하거나 다른 탭을 열어도 동일한 허용량을 소모합니다. 기존 `httpRateLimit` 설정도 두 리스너 모두에 적용됩니다. 두 설정이 모두 존재하는 경우 `requestRateLimit`이 우선 적용됩니다.

Console 게이트웨이는 HTTP 및 WebSocket에서 `X-Forwarded-For`와 `X-Real-IP`를 덮어씁니다. 기본값인 `trustProxy: false`에서는 동일한 프록시 뒤에 있는 클라이언트들이 해당 프록시의 소켓 주소 허용량을 공유합니다. 업스트림 리스너에 대한 접근이 해당 신뢰할 수 있는 프록시로 제한된 경우에만 `trustProxy: true`로 설정하세요. 로컬 관리용 Unix 소켓에는 자체 OS 접근 경계가 있습니다. [Netron 요청 예산](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC 표면 — `OmnitronDaemon` 서비스 {#rpc-surface--omnitrondaemon-service}

데몬은 Netron 버스에 `@Service({ name: 'OmnitronDaemon' })`을 등록합니다. [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/src/daemon/daemon.rpc-service.ts)에서 확인할 수 있습니다.

데몬은 각 요청에 대해 다음 역할을 확인합니다.

| 역할 | 구성원 | 메서드 |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 컨트롤 플레인 읽기 | `viewer`, `operator`, `admin`, 인증된 `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus` |
| 컨트롤 플레인 작업 | `operator`, `admin`, 인증된 `service_role` | `getEnv` (마스킹된 값), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch` |
| `admin`      | `admin` 전용                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| 익명         | 소켓 접근 권한이 있는 모든 사용자    | `ping` (allowAnonymous) |

### 의도별 메서드 {#methods-by-intent}

#### 앱 수명 주기 (`operator`) {#app-lifecycle-operator}

| 메서드 | 반환값 |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale`은 명시적으로 선언된 풀 프로세스와 양의 안전 정수를 필요로 합니다. 기존 `ProcessInfoDto`를 반환하며, 선택한 풀의 관측된 `instances`와 변경되지 않은 `declaredInstances`는 `processes`에서 확인할 수 있습니다. 크기 조정은 재시작 전까지 유지되며 자동 스케일링도 계속 활성화된 상태로 남습니다. 소유자는 풀에 설정된 범위를 적용하며 `processPoolResize@1`을 광고해야 합니다. 이전 버전의 소유자는 변경 전에 요청을 거부합니다. 이 선택적 기능은 소유자가 변경되지 않을 때 백엔드 업데이트를 방해하지 않습니다.

`restartAfterChange`는 SDK 감시 모드에서 사용하는 자동 소스 새로 고침 작업입니다. `getWatchStatus()`에서 관측된 정규 애플리케이션 이름, 세대 및 선언 리비전을 전달합니다. 실행 소유자는 `sourceRefresh@1`을 광고해야 하며, 재시작하기 전에 오래된 바인딩, 비활성화된 감시 및 고정된 릴리스 애플리케이션을 거부합니다. 응답은 소유자의 정확한 `SourceRefreshReceipt`인 `{ process, source }`입니다. `process`는 새로운 온라인 세대를 확인해 주고, `source`는 동일한 세대와 함께 `name`, `directory`, `definitionRevision`을 포함합니다. 이후의 인벤토리 조회로 이 확인 응답을 대체해서는 안 됩니다. 빌드 성공만으로는 애플리케이션이 해당 빌드를 로드했음을 증명할 수 없습니다. 애플리케이션 헬스 프로브는 새로 고침 확인증과 별개로 유지됩니다.

#### 검사 (`viewer`) {#inspection-viewer}

| 메서드 | 반환값 |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | 애플리케이션별 설치된 아티팩트 증빙 |
| `getDependencyGraph({ name })`                                  | 그래프 객체 |
| `inspectSourceWatch({ name })` | 애플리케이션의 현재 소스 관측 상태 및 마지막 소유자 확인증 |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 소유자 및 환경 검사 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })`는 관측된 소유자의 클린 빌드 스탬프를 반환합니다. 노드는 활성 컨트롤러 리스(lease)를 확인합니다. 레거시 소유자의 경우 슈퍼바이저가 관리하는 프로세스와 봉인된 런타임을 검증한 후 리스를 다시 확인합니다. 일반 상태 폴링에서는 디스크 스캔을 수행하지 않습니다. [애플리케이션 릴리스 승인](./releases.md#build-and-inspect)을 참조하세요.

`getEnv({ name })`는 마스킹된 환경 변수 값을 반환합니다. `revealEnv({ name })`은 관리자 권한이 필요하며 감사 데이터베이스에 기록이 확인된 후에만 평문 값을 반환합니다. 감사 저장소가 없는 노드도 마스킹된 값은 계속 반환할 수 있습니다.

#### 감시 제어 (`operator`) {#watch-control-operator}

| 메서드 | 반환값 |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | 하나의 애플리케이션에 대한 관측을 일시 중지하고 확인증을 반환 |
| `resumeSourceWatch` | 해당 확인증으로 식별된 등록을 복원 |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 관리자 (`admin`) {#admin-admin}

| 메서드 | 반환값 |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### 하트비트 (익명) {#heartbeat-anonymous}

| 메서드 | 반환값 |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC 배관 (`admin`) {#rpc-plumbing-admin}

| 메서드 | 반환값 |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (호출된 메서드가 반환하는 모든 값) |

`exec`는 `omnitron exec api users findById u_42` 명령이 라우팅되는 경로입니다. 이 메서드는 **관리자 권한으로 제한**되어 있으며, 관리되는 앱에서 임의의 메서드를 호출하는 것은 권한이 필요한 작업입니다.

## 인증 흐름 {#auth-flow}

인증은 전송 계층에 따라 의도적으로 분리되어 있습니다:

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

Unix 소켓 인증 우회는 **의도된 설계**입니다. 파일 모드 `0o600`은 데몬의 UID만 소켓을 열 수 있음을 의미합니다. OS가 소켓에 쓰기 권한을 신뢰한다면 데몬도 해당 요청을 신뢰합니다. TCP와 HTTP는 항상 JWT를 요구합니다.

## 데몬 클라이언트 — `daemon-client.ts` {#daemon-client--daemon-clientts}

오퍼레이터 API는 `@omnitron-dev/omnitron/operations`를 통해 타입이 지정된 로컬 클라이언트를 제공합니다. 데몬 소유자의 Unix 소켓에 연결되며 로컬 CLI와 동일한 권한을 가집니다. 브라우저 코드가 아닌 오퍼레이터 호스트에서만 사용하세요.

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

로컬 클라이언트와 플릿 TCP 클라이언트는 연결 수명 주기 처리를 공유합니다. 동시 호출은 하나의 연결 시도를 공유하며, 유지된 서비스 핸들은 백엔드 교체 후 다시 연결됩니다. 연결, 도달 가능성 및 종료에는 각각 별도의 제한 시간이 적용됩니다. 진행 중인 응답이 유실되면 호출을 재시도하지 않고 거부합니다. 백엔드 교체 전반에 걸쳐 클라이언트를 유지하는 애플리케이션을 업그레이드하기 전에 [장기 실행 RPC 클라이언트](./backend-handoff.md#long-lived-rpc-clients)를 참조하세요.

## 자동 재시작 및 백오프 {#auto-restart-and-backoff}

애플리케이션은 에코시스템의 `supervision` 설정을 상속합니다. 단일 앱에 대해 이를 재정의하려면 `apps[].restartPolicy`를 사용하세요. 기본적으로 60초의 이동 시간 창(rolling window) 내에서 최대 5회까지 자동 재시작을 시도할 수 있습니다. 첫 번째 재시도는 1초를 대기하며, 같은 시간 창 내의 이후 재시도는 최대 30초까지 지수 백오프를 사용합니다. 자동 재시도를 비활성화하려면 앱의 재시작 정책에서 `maxRestarts: 0` 또는 `enabled: false`를 설정하세요.

클래식 스크립트가 재시도 횟수를 모두 소진하고 다시 실패하면 소유자는 해당 앱을 `crashed` 상태로 표시하고 `app:escalated` 이벤트를 발생시킨 뒤, 새로운 재시도 예산을 부여하여 다시 시도하기 전까지 10분간 대기합니다. Titan이 관리하는 자식 프로세스의 경우, 예산이 소진되면 해당 자식에 대한 자동 복구가 종료됩니다. 치명적인 자식 프로세스 장애는 상위 슈퍼바이저로 에스컬레이션됩니다.

백오프 또는 쿨다운 중에 대기 중인 실행을 취소하려면 `omnitron stop <app>`을 사용하세요. 새로운 시작 요청이 있을 때까지 앱은 중지 상태로 유지됩니다. 준비가 되면 `omnitron start <app>`을 실행하세요. 중지된 스택의 경우 `omnitron stack start <project> <stack>`을 사용하여 해당 스택의 애플리케이션을 함께 복원하세요.

## 장애 시나리오 {#failure-scenarios}

| 시나리오 | 데몬의 동작 |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 요청된 중지 도중 클래식 앱이 종료됨 | 앱을 중지됨으로 표시 |
| 클래식 앱이 예기치 않게 종료됨 | 종료를 기록하고 구성된 재시작 정책을 적용 |
| 자식 프로세스가 응답 없음(하트비트 없음) | 헬스 프로브 실패, 유예 기간 후 재시작 |
| 데몬 자체가 크래시됨 | systemd / launchd가 재실행하고 영구 저장된 SQLite 상태 복원 |
| 잠금 파일 PID는 살아 있으나 데몬이 멈춤 | `omnitron kill`로 잠금을 강제 제거 |
| 두 개의 `omnitron up`이 경합함 | 두 번째 프로세스가 PID 잠금 획득에 실패하여 오류와 함께 종료 |
| 상태 영구 저장 중 스토리지 오류 발생 | error 레벨로 로그를 남기고 인메모리 상태는 유지하며 다음 플러시 시 재시도 |
| 디스크 가득 참 | 상태 영구 저장 및 로그 기록이 명확한 오류와 함께 실패 |
| 클러스터 분할 (cluster.enabled) | 양쪽 모두 리더를 선출할 수 있으며 수동 `step-down`으로 해결 |

## 운영 런북 {#operating-runbook}

| 목표                                  | 명령                                          |
| ------------------------------------- | ------------------------------------------------ |
| 데몬이 실행 중인가요?                 | `omnitron ping`                                  |
| 현재 무엇이 실행 중인가요?            | `omnitron status` / `omnitron --json status`    |
| 강제 종료                             | `omnitron down` (정상 종료) 또는 `omnitron kill` (강제 종료) |
| 변경된 데몬 시작 정책 적용            | [백엔드 교체](./backend-handoff.md)를 준비 및 검토하거나 재시작을 예약합니다 |
| 잠금 보유자 확인                      | `cat ~/.omnitron/daemon.pid`                     |
| 교체/복구 상태 점검                   | `omnitron backend status` |

`daemon-state.db`를 삭제하여 프로세스를 초기화하지 마십시오. 이 파일에는 프로젝트 및 노드 등록 정보, 실행 의도, 백업 인덱스도 함께 저장되어 있습니다. `secrets.enc`를 삭제하면 파일 프로바이더 볼트(vault)가 파괴됩니다. 이러한 저장소는 검토된 데이터 손실 및 롤백 계획이 포함된 검증된 백업을 통해서만 복구하십시오. 프로세스 변경에는 일반적인 애플리케이션 및 스택 라이프사이클 명령을 사용합니다.

## 안티패턴 {#anti-patterns}

- **데몬 상태 DB를 수동으로 편집하기.** 영구 상태는 수동으로 편집할 수 있는 JSON 파일이 아니라 SQLite DB(`~/.omnitron/data/daemon-state.db`)에 저장됩니다. 스키마는 변경될 수 있으며, 직접 수정하면 다음 재시작 시 문제가 발생할 위험이 있습니다. 상태 변경에는 CLI를 사용하는 것이 좋습니다.
- **동일한 `~/.omnitron/`에 대해 두 개의 데몬을 실행하기.** 두 데몬이 잠금(lock)을 두고 충돌하게 됩니다. 여러 데몬을 실행하려면 서로 다른 홈 디렉터리가 필요합니다.
- **JWT 시크릿 없이 TCP 포트를 노출하기.** 해당 포트에 접근할 수 있는 누구나 최소한 조회(inspect)가 가능하며, 기본 역할로 운영(operate) 및 관리(admin)까지 수행할 수 있습니다. `9700` 포트를 열기 전에 인증을 구성하십시오.
- **`kill`을 일상적인 명령처럼 취급하기.** 강제 종료는 정상 종료 절차를 건너뛰므로 대기 중인 로그가 손실되거나 자식 프로세스가 init의 하위로 재할당될 수 있습니다. 먼저 `down`을 사용하십시오.
- **데몬이 실행 중인 상태에서 잠금 파일을 제거하기.** 이후 두 개의 데몬이 동시에 시작될 수 있는 비일관적 상태를 유발합니다.

## 소스 런타임 업데이트 {#updating-a-source-runtime}

결합(coupled) 모드에서는 데몬이 애플리케이션 프로세스를 직접 감독합니다. 따라서 데몬을 교체하려면 제어된 유지보수 기간(maintenance window)이 필요합니다. 상주(resident) 소유자는 백엔드 업데이트 중에도 실행 중인 애플리케이션을 유지할 수 있습니다. [핸드오프 절차](./backend-handoff.md)를 선택하기 전에 보고된 실행 모드를 확인하십시오.

1. 활성 빌드, 활성화된 스택, 애플리케이션 상태 및 원격 노드 프로세스 ID를 기록합니다. 롤백에 필요한 데몬 구성, 계정 데이터베이스, 프로젝트 레지스트리, 런타임 의존성 및 빌드를 저장합니다. 영구 데이터 볼륨과 기존 실험 등록 정보는 보존하십시오.
2. 대상 리비전을 별도로 빌드하고 검증합니다. 리포지토리의 정확한 `packageManager` 버전을 사용하고, 설치된 서비스가 사용하는 Node 실행 파일로 네이티브 의존성을 테스트하십시오. 패키지 관리자는 해당 서비스에서 접근할 수 있는 영구 경로에 유지하십시오.
3. 감시 중인 체크아웃을 교체하기 전에 OS 슈퍼바이저를 언로드합니다. 소유된 애플리케이션 프로세스가 중지될 때까지 기다리십시오. 깨끗한 작업 사본(clean working copy)을 fast-forward하고 검증된 락파일(lockfile)에서 설치하며, 다른 브랜치와 로컬 구성은 보존하십시오.
4. 각 소스 애플리케이션의 어댑터와 Titan을 해당 고정 락파일(frozen lockfile)에서 설치합니다. 이들은 하나의 물리적 Titan 패키지로 해석되어야 합니다. 데몬은 자체 SDK를 사용할 수 있습니다. 이전 설치를 업그레이드할 때는 활성 소유자의 기능을 확인하십시오. 게시된 배포는 고정된 프레임워크 아티팩트를 사용합니다.
5. 동일한 리비전에서 데몬과 Console을 빌드한 다음 OS 감독(supervision)을 복원합니다. 활성화된 각 스택과 해당 자식 프로세스를 저장된 기준선(baseline)과 대조하여 확인하십시오. 데몬이 응답한다고 해서 애플리케이션의 시작이 완료된 것은 아닙니다.
6. Console을 다시 로드하고 [접근 제어](./access.md), [SSH 호스트 ID 및 세션](./terminal.md), 애플리케이션 상태 및 감사 기록을 검증합니다. 로컬 업그레이드의 경우 원격 노드 프로세스가 변경되지 않았는지 확인하십시오.

기록된 패키지 트리를 사용할 수 없는 경우 변경 불가능한(immutable) 실험 매니페스트를 그대로 유지하십시오. 원래 환경을 복구하거나 별도로 등록된 실험을 생성하십시오. 이전 해시를 변경하면 재현성이 무효화됩니다.


### 실행 핸드오프: 아키텍처 경계 {#execution-handoff-architecture-boundary}

결합 모드에서 제어 데몬은 Titan PM 슈퍼바이저, fork IPC 채널, 워커 스레드 및 애플리케이션 라우팅을 소유합니다. fork 워커는 부모 연결이 끊어지면 종료되며, parent-death 워치독과 cold-start janitor가 이러한 소유권을 강제합니다. 단순히 `stopAll`을 비활성화하거나 PID를 재사용하면 인프로세스 워커가 손실되거나 관리되지 않는 프로세스가 생성됩니다.

상주 모드에서는 별도로 감독되는 실행 소유자가 Titan PM을 사용하여 백엔드 교체 전반에 걸쳐 애플리케이션 프로세스, 스레드, 재시작 정책, 로그 캡처, 메트릭 및 자식 레지스트리를 관리합니다. Omnitron은 프로젝트 오케스트레이션과 RBAC를 유지하며 인증된 로컬 Netron RPC를 통해 통신합니다. 컨트롤러가 연결되기 전에 프라이빗 소켓과 영구 호스트 ID를 반드시 검증해야 하며, PID의 존재만으로는 신원 증명이 되지 않습니다.

소유권 이전에는 단조 증가하는(monotonic) 펜싱 에포크(fencing epoch)와 단일 활성 라이터(active writer)가 필요합니다. 새 컨트롤러를 준비하고 원하는 구성을 호스트의 실제 레지스트리와 조정(reconcile)한 다음, 라이터 리스(writer lease)를 원자적으로 이전하십시오. 명령에는 에포크와 작업 ID가 포함되며, 호스트는 이전 라이터를 거부하고 재시도를 중복 제거합니다. 컨트롤러 장애가 발생해도 기존 작업은 계속 감독되며, 권한 부여와 소유권을 검증할 수 있을 때까지 새로운 변경(mutation)은 중지됩니다. 텔레메트리는 크기가 제한되고 관측 가능한(observable) 버퍼를 가지며, 조용히 유실되는 대신 수신 확인(acknowledgement)과 함께 재개됩니다.

기능 점검, 후보 준비, 컨트롤러 전환 및 롤백 검증을 수행하려면 [백엔드 핸드오프 절차](./backend-handoff.md)를 사용하십시오. 기존 결합 워커를 마이그레이션하려면 한 번의 제어된 재시작이 필요하며, 이미 실행 호스트가 소유하고 있는 워커만 이후의 제어 데몬 업데이트에서 유지될 수 있습니다. 변경 불가능한 애플리케이션 런타임과 실험 등록 정보는 컨트롤러 업그레이드와 분리된 상태로 유지해야 합니다.

## 참고 자료 {#see-also}

- [아키텍처](./architecture.md) — 전체 구조에서 데몬이 차지하는 위치
- [오케스트레이터](./orchestrator.md) — 데몬이 애플리케이션을 넘기는 대상
- [서비스 레퍼런스](./services-reference.md) — 19개 전체 RPC 서비스
- [CLI](./cli.md) — 이 데몬과 통신하는 모든 명령
