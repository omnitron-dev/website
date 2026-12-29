---
sidebar_position: 4
id: "ko/omnitron/daemon"
slug: "/ko/docs/omnitron/daemon"
title: "데몬"
description: "장기 실행 슈퍼바이저의 수명 주기, 상태 및 RPC 인터페이스입니다."
locale: "ko"
canonicalId: "omnitron/daemon"
canonicalSha256: "1a378c6ff4b6e53f"
---

# 데몬 {#daemon}

백엔드는 CLI, Console 및 메시(mesh)에 서비스를 제공합니다. 기본 결합(coupled) 모드에서는 애플리케이션 프로세스도 직접 소유합니다. 선택적(opt-in) 상주 실행 모드는 이러한 프로세스를 별도의 소유자(owner)에 유지하므로 애플리케이션을 재시작하지 않고도 백엔드를 교체할 수 있습니다. 초기 유지보수 기간, 지원 환경, 아티팩트 검증 및 복구에 대한 자세한 내용은 [백엔드 교체](./backend-handoff.md)를 참조하세요.

아래의 수명 주기는 결합 모드를 기준으로 설명합니다. 상주(resident) 모드에서는 백엔드가 종료되어도 소유자는 유지되지만, 명시적 종료 시에는 여전히 애플리케이션이 중지됩니다.

`src/daemon/` 기준으로 검증되었습니다:

:::filetree{title="daemon/"}
- `daemon.ts` — 메인 데몬 클래스
- `daemon.rpc-service.ts` — Netron 연동 서비스
- `daemon.module.ts` — Titan 모듈 연결(wiring)
- `daemon-client.ts` — 타입이 지정된 RPC 클라이언트 (CLI에서 사용)
- `daemon-entry.ts` — 독립 실행형 엔트리포인트
- `daemon-scheduler.ts` — 주기적 작업 스케줄러
- `pid-manager.ts` — PID 파일 잠금 + 활성 상태 점검(liveness sweep)
- `daemon-state-store.service.ts` — 트랜잭션 기반 SQLite 상태 저장소
- `state-store.ts` — 애플리케이션 스냅샷 및 실행 의도(execution intent)
- `execution-owner.ts` — 독립 실행형 애플리케이션 소유자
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

마스터는 Titan이 프로바이더를 즉시(eager) 초기화하기 전에 컨트롤 플레인 데이터베이스를 준비합니다. 포그라운드 CLI, 분리된(detached) CLI 및 네이티브 슈퍼비전 모두 이 경로를 공유합니다. `OMNITRON_DATABASE_URL`이 설정된 경우 로컬 PostgreSQL 컨테이너를 생성하지 않고 지정된 데이터베이스를 사용합니다. `--no-infra`는 Docker 프로비저닝을 건너뛰지만, 공유 Kysera 마이그레이션 러너를 통해 마스터 스키마는 여전히 초기화합니다. 슬레이브는 자체 SQLite 수명 주기를 유지하며 PostgreSQL에 연결하지 않습니다.

백엔드 핸드오프 중에는 이 단계에서 스키마 호환성만 검증하며 프로비저닝이나 마이그레이션은 수행하지 않습니다. 데이터베이스 또는 마이그레이션에 실패하면 상주 소유자를 확보하거나 리스너를 게시하기 전에 시작을 중단하고 부팅 진단 정보에 구체적인 원인을 보존합니다. 백엔드를 교체하기 전에 스키마 변경을 미리 준비하세요.

`omnitron up`은 분리된 데몬을 실행하고 자식 프로세스 및 IPC 이벤트 루프 참조를 모두 해제합니다. CLI는 준비 상태 확인 후 종료되지만 데몬은 계속 실행됩니다. RPC가 사용 가능해지기 전에 발생한 실패를 포함하여 시작 시의 stderr 출력은 명령이 보고하는 부팅 로그에 추가됩니다.

Nodes API는 등록된 모든 노드에 대해 `getNodeDaemonStatus`, `getNodeDaemonHealth` 및 `getNodeDaemonMetrics`를 노출합니다. 로컬 요청은 CLI와 동일한 실시간 데몬 리더를 사용하며, 원격 요청은 인증된 메시를 사용합니다. `reachable: false`에는 실패 사유가 포함되며 응답 데이터는 포함되지 않습니다. 이는 상태(health) 판정이 아니며, 원격 요청 실패 시 로컬 노드의 데이터로 폴백하지 않습니다.

### 시작 중 종료 {#shutdown-during-startup}

데몬은 Titan이 시그널 핸들러를 설치하기 전에 정리(cleanup) 작업을 등록합니다. 시작 중에 `SIGTERM` 또는 `SIGINT`가 수신되면 새로운 시작 단계와 활성화된 스택의 시작을 중단합니다. Titan의 첫 번째 종료 작업은 정리가 리소스를 닫기 전에 현재 진행 중인 시작 작업과 실행 중인 상태 모니터 스폰 또는 재시작이 완료될 때까지 대기합니다. 기존의 Titan 종료 제한 시간은 동일하게 적용되며, 완료되지 못한 작업은 정상적인 정리가 아니라 종료 실패로 보고됩니다.

중단된 시작 과정에서는 `daemon.started`나 교체 백엔드의 준비 상태를 알리지 않습니다. 종료가 대기 중인 상태에서 실제 작업이 실패한 경우 시작 진단 상태는 오류로 유지됩니다. 백엔드만 종료될 때는 상주 소유자의 애플리케이션이 계속 실행되지만, 명시적 `omnitron down`을 실행하면 여전히 애플리케이션 종료를 요청합니다. 이벤트 루프 모니터링과 리로드 시그널 핸들러는 백엔드와 함께 해제(dispose)됩니다.

## PID 관리자 — `pid-manager.ts` {#pid-manager--pid-managerts}

데몬 잠금 파일 `~/.omnitron/daemon.pid`를 소유합니다. 주요 역할:

- 부팅 시 **획득(Acquire)**: 배타적 열기(exclusive open)로 파일에 `process.pid`를 기록합니다. 파일이 이미 존재하고 내부 PID가 아직 살아 있으면 중단합니다.
- **서명 검증(Signature verification):** 파일에는 프로세스 시작 서명(PID + 시작 시간 지문)이 저장됩니다. 재사용된 새 프로세스와 숫자 값이 같은 오래된(stale) PID는 감지되어 죽은 것으로 처리됩니다.
- **활성 상태 점검(Liveness sweep):** 주기적인 점검을 통해 잠금 소유자가 여전히 살아 있는지 확인하며, 소유자가 잠금을 해제하지 않고 비정상 종료(crash)한 경우 잠금을 회수합니다.
- `SIGTERM` / `SIGINT` / 정상 종료 시 **해제(Release)**.

`omnitron up`이 "daemon already running"을 보고할 때 바로 이 검사가 동작한 것입니다.

## 상태 저장소 — `state-store.ts` {#state-store--state-storets}

데몬의 실행 의도를 다른 데몬 상태 저장 영역(PID 잠금, 프로젝트 레지스트리, 노드 레지스트리, 백업 인덱스)과 함께 배치된 **SQLite 기반** 키/값 행(`DaemonStateStore`, `state_kv` 키 `orchestrator:persisted-state`)에 영속화합니다. SQLite WAL 모드 트랜잭션은 기존의 `fsync` + 원자적 이름 바꾸기(atomic-rename) JSON 방식이 방지하려 했던 불완전한 쓰기(torn-write) 위험을 제거합니다. 쓰기는 내부 프로미스 체인을 통해 직렬화되므로 연속적인 `save()` 호출이 겹치지 않으며, 호출자는 동기 API를 사용하고 실제 쓰기는 백그라운드에서 비동기로 대기 처리됩니다.

영속화되는 각 앱 항목에는 `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts`, 그리고 `port`가 기록됩니다:

| 모드 | 시점 | 구성 |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic` | 클래식 런처(단일 fork)로 앱이 실행된 경우 | 앱당 하나의 PID + 상태 |
| `bootstrap` | PM 슈퍼바이저(프로세스별)로 앱이 실행된 경우 | 프로세스별 PID + 상태, 상위 앱이 이를 집계 |

**레거시 마이그레이션:** SQLite 기반 코드의 첫 번째 부팅 시 기존 `~/.omnitron/state.json`이 존재하면 한 번 읽어 SQLite 행으로 마이그레이션한 뒤 연결을 해제(unlink)합니다. 이후에는 해당 JSON 파일이 다시 생성되지 않습니다.

상태는 모든 상태 전이(시작, 중지, 크래시, 재시작)마다 영속화됩니다. 데몬 자체가 비정상 종료되더라도 해당 행은 일관된 상태로 유지되며, 다음 부팅 시 데몬은 상태를 복원(rehydrate)하고 실행 중이던 항목을 다시 실행합니다.

### 파일 권한 및 SQLite 잠금 {#file-permissions-and-sqlite-locks}

상태, 복구 인증서 및 로그 저널은 POSIX 시스템에서 소유자 전용 디렉터리(`0700`)와 파일(`0600`)을 사용합니다. 열려 있는 SQLite 데이터베이스의 권한 검사는 다른 파일 디스크립터를 열거나 닫지 않고 메타데이터만 검사합니다. 권한을 강화하기 위해서만 연 경우를 포함하여 동일한 inode에 대한 디스크립터를 하나라도 닫으면 해당 프로세스의 SQLite 잠금이 취소될 수 있습니다([SQLite 잠금 가이드](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

기존 권한을 복구해야 하는 경우 Omnitron은 심볼릭 링크를 따라가지 않고(no-follow) 소유자를 확인하는 작업을 별도의 단기 실행 Node 프로세스에서 수행하고 결과를 검증합니다. 이미 비공개로 설정된 데이터베이스에는 하위 프로세스가 필요하지 않습니다. 심볼릭 링크와 추가 하드 링크는 거부됩니다. Windows에서의 동등한 보호는 OS ACL에 의존하며, POSIX 모드는 Windows 접근 제어를 설정하지 않습니다.

실행 중인 데이터베이스에는 SQLite의 온라인 백업 API를 사용하세요. 실행 중인 데이터베이스의 WAL/SHM 파일을 복사, 교체 또는 삭제하지 마세요. 메모리에 유지된 복구 상태만으로는 활성화 근거로 충분하지 않으며, 스키마 전환에는 실행 중인 백엔드와 소유자를 식별하는 최신의 영구적으로 읽을 수 있는 인증서가 필요합니다. `pnpm --filter @omnitron-dev/omnitron test:private-storage`는 컴파일된 런타임을 대상으로 프로세스 간 쓰기 배타성, 반복 읽기, 커밋된 가시성 및 파일 권한을 검증하며, CI 빌드는 변경 사항을 수락하기 전에 이를 실행합니다.

## 데몬 스케줄러 — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler`에 등록되어 데몬의 수명 주기에 연결되는 소규모 주기적 작업 집합입니다. `registerDaemonJobs()`는 다음 작업을 연결합니다:

| 작업 | 주기 | 비고 |
| -------------------- | -------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (기본값 5초) | 앱 상태를 폴링하고 `titan-metrics`를 통해 기록 |
| `log-rotation` | 60초 | `LogManager.checkRotation` |
| `session-cleanup` | 5분 | 마스터 전용 (인증 서비스 / PG 필요) |
| `alert-evaluation` | `monitoring.healthCheck.interval` (기본값 15초) | 마스터 전용 (PG 필요) |
| `fleet-heartbeat` | `monitoring.healthCheck.interval` (기본값 15초) | 마스터 전용 (PG 필요) |

인증 / 알림 / 플릿(fleet) 서비스가 연결되지 않은 독립형 단일 노드 구성에서는 마스터 전용 작업이 건너뛰어집니다.

## 데몬 구성 {#daemon-configuration}

데몬 자체의 구성(프로젝트/에코시스템 구성이 아님)은 `DEFAULT_DAEMON_CONFIG` 객체에 정의되어 있으며, 대부분의 운영자는 이를 직접 수정할 필요가 없습니다. 구성 값:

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
| `cluster.clusterId` | `'default'` |
| `cluster.leaseTtlMs` | `15 000 ms` |
| `cluster.heartbeatInterval` | `2 000 ms` |
| `secrets.provider` | `file` (SQLite `daemon-state.db`의 라이브 볼트) |
| `secrets.path` | `~/.omnitron/secrets.enc` (레거시 가져오기 경로) |
| `healthMonitor.intervalMs` | `60 000` (1회/분) |
| `healthMonitor.concurrency` | `20` |
| `healthMonitor.offlineTimeoutMs` | `90 000` |
| `healthMonitor.startupTimeoutMs` | `120 000` |
| `healthMonitor.pingEnabled` | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays` | `90` (가동 시간 기록) |
| `healthMonitor.uptimeIntervalMs` | `86 400 000` (막대 세그먼트당 24시간) |

`omnitron up`의 CLI 플래그 또는 데몬 구성 파일을 통해 재정의할 수 있습니다(고급 설정 — 프로젝트 에코시스템 구성의 일부가 아님).

### Console 요청 제한 {#console-request-limits}

데몬은 HTTP와 WebSocket 전반에 걸쳐 하나의 Netron 리미터를 공유합니다. 데몬 설정에서 `requestRateLimit`을 구성하세요. 기본값은 60초 윈도우당 클라이언트별 3,000회, 전체 6,000회 요청입니다. 전송 프로토콜을 전환하거나 다른 탭을 열어도 동일한 허용량이 소모됩니다. 레거시 `httpRateLimit` 설정도 두 리스너를 모두 포괄합니다. 두 설정이 모두 존재하는 경우 `requestRateLimit`이 우선 적용됩니다.

Console 게이트웨이는 HTTP와 WebSocket에서 `X-Forwarded-For`와 `X-Real-IP`를 덮어씁니다. 기본값인 `trustProxy: false`에서는 동일한 프록시 뒤의 클라이언트들이 해당 프록시의 소켓 주소 허용량을 공유합니다. 업스트림 리스너에 대한 접근이 신뢰할 수 있는 해당 프록시로 제한된 경우에만 `trustProxy: true`를 설정하세요. 로컬 관리용 Unix 소켓에는 자체 OS 접근 경계가 적용됩니다. [Netron 요청 예산](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC 인터페이스 — `OmnitronDaemon` 서비스 {#rpc-surface--omnitrondaemon-service}

데몬은 Netron 버스에 `@Service({ name: 'OmnitronDaemon' })`를 등록합니다. [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts)에서 확인할 수 있습니다.

데몬은 각 요청에 대해 다음 역할을 확인합니다.

| 역할         | 구성원                               | 메서드                                                                  |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 컨트롤 플레인 읽기 | `viewer`, `operator`, `admin`, 인증된 `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| 컨트롤 플레인 작업 | `operator`, `admin`, 인증된 `service_role` | `getEnv` (마스킹된 값), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | `admin` 전용                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| 익명         | 소켓 접근 권한이 있는 누구나         | `ping` (allowAnonymous) |

### 목적별 메서드 {#methods-by-intent}

#### 앱 수명 주기 (`operator`) {#app-lifecycle-operator}

| 메서드                                                          | 반환값                           |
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

`scale`에는 명시적으로 선언된 풀 프로세스와 양의 안전 정수가 필요합니다.
이 메서드는 기존 `ProcessInfoDto`를 반환하며, 선택한 풀에서 관측된 `instances`와 변경되지 않은 `declaredInstances`를 확인하려면 `processes`를 읽어야 합니다. 크기 조정은 재시작 시까지 유지되며 자동 스케일링은 계속 활성화된 상태로 남습니다. 소유자는 풀에 설정된 상하한을 강제하며 `processPoolResize@1`을 광고해야 합니다. 이전 버전의 소유자는 변경 전에 요청을 거부합니다. 소유자가 그대로 유지되는 경우에는 이 선택적 기능이 백엔드 업데이트를 막지 않습니다.

`restartAfterChange`는 SDK 감시(watch) 모드에서 사용하는 자동 소스 새로고침 작업입니다. `getWatchStatus()`에서 관측된 정규 애플리케이션 이름, 세대(generation), 선언 리비전을 전달합니다. 실행 소유자는 `sourceRefresh@1`을 광고해야 하며, 재시작 전에 오래된 바인딩, 비활성화된 감시, 고정된 릴리스 애플리케이션을 거부합니다. 응답은 소유자의 정확한 `SourceRefreshReceipt`인 `{ process, source }`입니다. `process`는 새로운 온라인 세대를 확인해 주며, `source`는 동일한 세대와 함께 `name`, `directory`, `definitionRevision`을 포함합니다. 이후의 인벤토리 조회로 이 확인 응답을 대체해서는 안 됩니다. 빌드 성공만으로는 애플리케이션이 해당 빌드를 로드했음을 증명하지 않습니다. 애플리케이션 상태 프로브는 새로고침 영수증과 별개로 유지됩니다.

#### 검사 (`viewer`) {#inspection-viewer}

| 메서드                                                          | 반환값                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | 애플리케이션별 설치된 아티팩트 증적 |
| `getDependencyGraph({ name })`                                  | 그래프 객체                      |
| `inspectSourceWatch({ name })` | 애플리케이션의 현재 소스 관측 상태 및 마지막 소유자 영수증 |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 소유자 및 환경 변수 검사 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })`는 관측된 소유자의 클린 빌드 스탬프를 반환합니다. 노드는 활성 컨트롤러 리스(lease)를 확인합니다. 레거시 소유자의 경우 리스를 다시 확인하기 전에 감독 대상 프로세스와 봉인된 런타임을 검증합니다. 일반 상태 폴링에서는 디스크 스캔을 수행하지 않습니다. [애플리케이션 릴리스 승인](./releases.md#build-and-inspect)을 참조하세요.

`getEnv({ name })`는 마스킹된 환경 변수 값을 반환합니다. `revealEnv({ name })`은 관리자 권한이 필요하며, 감사 데이터베이스가 기록을 확인한 후에만 평문 값을 공개합니다. 감사 스토리지가 없는 노드에서도 마스킹된 값은 계속 반환할 수 있습니다.

#### 감시 제어 (`operator`) {#watch-control-operator}

| 메서드                                                          | 반환값                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | 단일 애플리케이션의 관측을 일시 중지하고 해당 영수증을 반환 |
| `resumeSourceWatch` | 해당 영수증으로 식별되는 등록을 복원 |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 관리자 (`admin`) {#admin-admin}

| 메서드                                                          | 반환값                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### 하트비트 (익명) {#heartbeat-anonymous}

| 메서드                                                          | 반환값                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC 배관 (`admin`) {#rpc-plumbing-admin}

| 메서드                                                          | 반환값                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (호출된 메서드가 반환하는 값) |

`exec`는 `omnitron exec api users findById u_42` 명령이 라우팅되는 경로입니다. 이 메서드는 **관리자 권한으로 제한**됩니다 — 관리 대상 앱에서 임의의 메서드를 호출하는 것은 특권 작업이기 때문입니다.

## 인증 흐름 {#auth-flow}

인증은 전송 계층에 따라 의도적으로 분리되어 있습니다.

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

Unix 소켓에서의 인증 우회는 **의도된 설계**입니다. 파일 모드 `0o600`은 데몬의 UID만 해당 소켓을 열 수 있음을 의미합니다. OS가 소켓에 쓰기를 허용할 정도로 신뢰한다면 데몬도 해당 요청을 신뢰합니다. TCP와 HTTP는 항상 JWT를 요구합니다.

## 데몬 클라이언트 — `daemon-client.ts` {#daemon-client--daemon-clientts}

운영자 API는 `@omnitron-dev/omnitron/operations`를 통해 타입이 지정된 로컬 클라이언트를 제공합니다. 이 클라이언트는 데몬 소유자의 Unix 소켓에 연결되며 로컬 CLI와 동일한 권한을 가집니다. 브라우저 코드가 아닌 운영자 호스트에서만 사용하세요.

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

로컬 클라이언트와 플릿 TCP 클라이언트는 연결 수명 주기 처리를 공유합니다. 동시 호출은 하나의 연결 시도를 공유하며, 유지된 서비스 핸들은 백엔드 교체 후 다시 연결됩니다. 연결, 도달 가능성, 종료에는 각각 별도의 제한 시간이 적용됩니다. 처리 중 응답이 유실되면 호출을 재실행하지 않고 거부합니다. 백엔드 교체 전반에 걸쳐 클라이언트를 유지하는 애플리케이션을 업그레이드하기 전에 [장기 실행 RPC 클라이언트](./backend-handoff.md#long-lived-rpc-clients)를 참조하세요.

## 자동 재시작 및 백오프 {#auto-restart-and-backoff}

애플리케이션은 에코시스템의 `supervision` 설정을 상속합니다. 단일 앱에 대해 이를 재정의하려면 `apps[].restartPolicy`를 사용하세요. 기본적으로 슬라이딩 60초 윈도우 내에서 최대 5회까지 자동 재시작을 시작할 수 있습니다. 첫 번째 재시도는 1초 대기합니다. 같은 윈도우 내의 후속 재시도는 최대 30초까지 지수 백오프를 사용합니다. 자동 재시도를 비활성화하려면 앱의 재시작 정책에서 `maxRestarts: 0` 또는 `enabled: false`로 설정하세요.

클래식 스크립트가 할당된 재시도 횟수를 모두 소진하고 다시 실패하면 소유자는 해당 앱을 `crashed`로 표시하고 `app:escalated` 이벤트를 발생시킨 뒤 10분간 대기한 후 새 할당량으로 다시 시도합니다. Titan이 감독하는 자식 프로세스의 경우 할당량이 소진되면 해당 자식에 대한 자동 복구가 종료됩니다. 핵심 자식의 장애는 상위 감독자에게 에스컬레이션됩니다.

백오프 또는 쿨다운 도중에 대기 중인 시작을 취소하려면 `omnitron stop <app>`을 사용하세요. 새 시작 요청이 들어올 때까지 앱은 중지된 상태로 유지됩니다. 준비가 되면 `omnitron start <app>`을 실행하세요. 중지된 스택의 애플리케이션을 한꺼번에 복구하려면 `omnitron stack start <project> <stack>`을 사용하세요.

## 장애 시나리오 {#failure-scenarios}

| 시나리오                                  | 데몬의 동작                                                       |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 요청된 중지 도중 클래식 앱이 종료됨        | 앱을 중지됨으로 표시                                              |
| 클래식 앱이 예기치 않게 종료됨            | 종료를 기록하고 구성된 재시작 정책을 적용                         |
| 자식 프로세스가 응답 없음 (하트비트 없음) | 상태 프로브 실패, 유예 기간 후 재시작                             |
| 데몬 자체가 비정상 종료됨                 | systemd / launchd가 재시작하며, 영속화된 SQLite 상태를 복원       |
| 잠금 파일의 PID는 살아 있지만 데몬이 멈춤 | `omnitron kill`이 잠금을 강제 제거                                |
| 두 개의 `omnitron up` 경합                | 두 번째 프로세스가 PID 잠금 획득에 실패하고 오류와 함께 종료      |
| 상태 영속화 중 스토리지 오류 발생         | 오류 수준으로 로그를 기록하고 인메모리 상태로 계속 동작하며 다음 플러시 시 재시도 |
| 디스크 가득 참                            | 상태 영속화와 로그 기록이 명시적 오류와 함께 실패                 |
| 클러스터 분할 (cluster.enabled)           | 양쪽 모두 리더를 선출할 수 있으며, 수동 `step-down`으로 해결      |

## 운영 런북 {#operating-runbook}

| 목표                                  | 명령어                                           |
| ------------------------------------- | ------------------------------------------------ |
| 데몬이 실행 중입니까?                 | `omnitron ping`                                  |
| 현재 무엇이 실행 중입니까?            | `omnitron status` / `omnitron --json status`    |
| 강제 종료                             | `omnitron down` (정상 종료) 또는 `omnitron kill` (강제 종료) |
| 변경된 데몬 시작 정책 적용            | [백엔드 교체](./backend-handoff.md) 준비 및 검토 또는 재시작 예약 |
| 잠금 보유자 확인                      | `cat ~/.omnitron/daemon.pid`                     |
| 교체/복구 상태 점검                   | `omnitron backend status` |

프로세스를 초기화하기 위해 `daemon-state.db`를 삭제하지 마십시오. 이 파일에는 프로젝트 및 노드 등록 정보, 암호화된 시크릿 볼트(`state_kv`), 실행 의도(execution intent), 백업 인덱스가 저장되어 있습니다(기존 `secrets.enc` 파일은 첫 로드 시 `daemon-state.db`로 가져온 뒤 제거됩니다). 이러한 저장소는 데이터 손실 및 롤백 계획을 검토한 후 검증된 백업에서만 복구해야 합니다. 프로세스 변경에는 일반적인 애플리케이션 및 스택 수명 주기 명령어를 사용하십시오.

## 안티패턴 {#anti-patterns}

- **데몬 상태 DB를 수동으로 편집하는 행위.** 영구 상태는 수동으로 편집할 수 있는 JSON 파일이 아니라 SQLite DB(`~/.omnitron/data/daemon-state.db`)에 저장됩니다. 스키마는 변경될 수 있으며, 직접 수정하면 다음 재시작 시 오류가 발생할 수 있습니다. 상태 변경에는 CLI를 사용하는 것이 좋습니다.
- **동일한 `~/.omnitron/` 경로에 대해 두 개의 데몬을 실행하는 행위.** 두 데몬이 잠금을 두고 충돌하게 됩니다. 여러 데몬을 실행하려면 서로 다른 홈 디렉터리를 사용해야 합니다.
- **JWT 시크릿 없이 TCP 포트를 노출하는 행위.** 해당 포트에 접근할 수 있는 누구나 최소한 상태를 조회할 수 있으며, 기본 역할이 적용된 경우 운영 및 관리자 작업까지 수행할 수 있습니다. `9700` 포트를 열기 전에 인증을 먼저 구성하십시오.
- **`kill`을 일상적으로 사용하는 행위.** 강제 종료는 정상 종료 절차를 건너뛰므로 대기 중인 로그가 유실되거나 자식 프로세스가 init 프로세스로 재할당(reparent)될 수 있습니다. 먼저 `down`을 사용하십시오.
- **데몬이 실행 중인 상태에서 잠금 파일을 제거하는 행위.** 이후 두 개의 데몬이 동시에 시작될 수 있는 일관성 없는 상태가 발생합니다.

## 소스 런타임 업데이트 {#updating-a-source-runtime}

결합(coupled) 모드에서는 데몬이 애플리케이션 프로세스를 직접 감독합니다. 따라서 데몬을 교체하려면 제어된 유지보수 시간(maintenance window)이 필요합니다. 반면 상주(resident) 소유자는 백엔드 업데이트 중에도 실행 중인 애플리케이션을 유지할 수 있습니다. [인계 절차](./backend-handoff.md)를 선택하기 전에 보고된 실행 모드를 먼저 확인하십시오.

1. 활성 빌드, 활성화된 스택, 애플리케이션 상태 및 원격 노드 프로세스 ID를 기록하십시오. 롤백에 필요한 데몬 구성, 계정 데이터베이스, 프로젝트 레지스트리, 런타임 의존성 및 빌드를 저장하십시오. 영구 데이터 볼륨과 기존 실험 등록 정보는 보존하십시오.
2. 대상 리비전을 별도로 빌드하고 검증하십시오. 저장소에 지정된 정확한 `packageManager` 버전을 사용하고, 설치된 서비스에서 사용하는 Node 실행 파일로 네이티브 의존성을 테스트하십시오. 패키지 매니저는 해당 서비스가 접근할 수 있는 영구 경로에 유지하십시오.
3. 감시 중인 체크아웃(checkout)을 교체하기 전에 OS 슈퍼바이저를 언로드하십시오. 소유한 애플리케이션 프로세스가 중지될 때까지 기다리십시오. 클린(clean) 상태의 작업 사본을 fast-forward하고 검증된 잠금 파일(lockfile)에서 설치하십시오. 다른 브랜치와 로컬 구성은 보존하십시오.
4. 각 소스 애플리케이션의 어댑터와 Titan을 고정된 잠금 파일(frozen lockfile)에서 설치하십시오. 이들은 단일 물리적 Titan 패키지로 해석(resolve)되어야 합니다. 데몬은 자체 SDK를 사용할 수 있습니다. 이전 버전의 설치를 업그레이드할 때는 활성 소유자의 기능을 확인하십시오. 배포된(published) 환경에서는 고정된 프레임워크 아티팩트를 사용합니다.
5. 동일한 리비전에서 데몬과 Console을 빌드한 다음 OS 감독(supervision)을 복원하십시오. 활성화된 각 스택과 해당 자식 프로세스를 저장된 기준선(baseline)과 대조하여 확인하십시오. 데몬이 응답한다고 해서 애플리케이션 시작이 완료되었다는 의미는 아닙니다.
6. Console을 다시 로드하고 [접근 제어](./access.md), [SSH 호스트 ID 및 세션](./terminal.md), 애플리케이션 상태 및 감사 기록을 검증하십시오. 로컬 업그레이드의 경우 원격 노드 프로세스가 변경되지 않고 유지되는지 확인하십시오.

기록된 패키지 트리를 사용할 수 없는 경우에도 불변(immutable) 실험 매니페스트는 그대로 유지하십시오. 원래 환경을 복구하거나 별도로 등록된 실험을 생성하십시오. 이전 해시를 변경하면 재현성이 무효화됩니다.


### 실행 인계: 아키텍처 경계 {#execution-handoff-architecture-boundary}

결합(coupled) 모드에서는 제어 데몬이 Titan PM 슈퍼바이저, 포크(fork) IPC 채널, 워커 스레드 및 애플리케이션 라우팅을 소유합니다. 포크 워커는 부모 연결이 끊어지면 종료되며, 부모 종료 워치독(parent-death watchdog)과 콜드 스타트 재니터(cold-start janitor)가 이러한 소유권을 강제합니다. 단순히 `stopAll`을 비활성화하거나 PID를 재사용하면 인프로세스 워커가 손실되거나 관리되지 않는 프로세스가 생성됩니다.

상주(resident) 모드에서는 별도로 감독되는 실행 소유자가 Titan PM을 사용하여 백엔드 교체 전반에 걸쳐 애플리케이션 프로세스, 스레드, 재시작 정책, 로그 캡처, 메트릭 및 자식 레지스트리를 관리합니다. Omnitron은 프로젝트 오케스트레이션과 RBAC를 유지하며, 인증된 로컬 Netron RPC를 통해 통신합니다. 컨트롤러가 연결되기 전에 프라이빗 소켓과 영구 호스트 ID를 검증해야 하며, PID 존재 여부만으로는 ID 증거가 될 수 없습니다.

소유권 이전에는 단조 증가하는 펜싱 에포크(monotonic fencing epoch)와 단일 활성 라이터(active writer)가 필요합니다. 새 컨트롤러를 준비하고, 원하는 구성을 호스트의 실제 레지스트리와 조정(reconcile)한 다음, 라이터 리스(writer lease)를 원자적으로 이전하십시오. 명령에는 에포크와 작업 ID가 포함되며, 호스트는 이전 라이터를 거부하고 재시도를 중복 제거합니다. 컨트롤러 장애가 발생하더라도 기존 작업은 계속 감독되며, 권한 부여와 소유권이 검증될 때까지 새로운 변경 작업은 중지됩니다. 텔레메트리는 제한되고 관측 가능한 버퍼를 가지며, 조용히 손실되지 않고 확인 응답(acknowledgement)과 함께 재개됩니다.

기능 검사, 후보 준비, 컨트롤러 전환 및 롤백 검증을 위해 [백엔드 인계 절차](./backend-handoff.md)를 사용하십시오. 기존 결합 워커를 마이그레이션하려면 제어된 재시작이 한 번 필요합니다. 이미 실행 호스트가 소유한 워커만 이후의 제어 데몬 업데이트에서 살아남을 수 있습니다. 불변 애플리케이션 런타임과 실험 등록 정보는 컨트롤러 업그레이드와 분리된 상태로 유지되어야 합니다.

## 참고 항목 {#see-also}

- [아키텍처](./architecture.md) — 전체 구조에서 데몬이 차지하는 위치
- [오케스트레이터](./orchestrator.md) — 데몬이 애플리케이션을 인계하는 대상
- [서비스 레퍼런스](./services-reference.md) — 35개 전체 데몬 RPC 서비스(가져온 `Health` 포함 시 36개, 호스트 로컬 `OmnitronPreservedDataOwner` 추가)
- [CLI](./cli.md) — 이 데몬과 통신하는 모든 명령어
