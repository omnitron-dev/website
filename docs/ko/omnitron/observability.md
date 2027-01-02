---
sidebar_position: 10
id: "ko/omnitron/observability"
slug: "/ko/docs/omnitron/observability"
title: "관측성"
description: "Omnitron에서 로그, 메트릭, 트레이스 및 상태 신호가 어떻게 흐르는지 설명합니다."
locale: "ko"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# 관측성 {#observability}

관리되는 애플리케이션은 Titan과 Omnitron을 통해 로그, 메트릭, 트레이스 및 상태 신호를 내보낼 수 있습니다. 사용 가능한 신호는 애플리케이션 모듈, 계측 설정, 구성된 스토리지에 따라 달라집니다. 데몬이 실행 중이라고 해서 완전한 계측이 보장되는 것은 아닙니다. 기본 구성에는 별도의 Prometheus, Loki 또는 Tempo 배포가 필요하지 않습니다.

이 페이지에서는 문제가 발생했을 때 어떤 설정을 조정하고
어떤 스토리지를 확인해야 하는지 알 수 있도록 이러한 파이프라인을
처음부터 끝까지 설명합니다.

`apps/omnitron/src/{observability,monitoring,services}/` 기준으로 검증되었습니다.

## 네 가지 파이프라인 {#the-four-pipelines}

| 신호 | 소유자 | 스토리지 | 노출 방식 |
| ------ | ----- | ------- | -------- |
| **로그** | Titan PM 캡처 + `LogManager` + `LogCollectorService` | 전용 SQLite 전달 저널; 앱별 파일; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **메트릭** | `MetricsBridge`, Titan 스토리지 및 `OmnitronSync` | 컨트롤러의 PostgreSQL, 워커의 SQLite 이력 및 아웃박스 | CLI 및 Console에서 `OmnitronMetrics` 쿼리 |
| **트레이스** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), 쓰기 버퍼링됨 | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **상태** | `OmnitronHealth` (앱/인프라 프로브) + `OmnitronNodes` 상태 모니터 (플리트) | state-store / 노드 이력의 롤링 윈도우 | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## 로그 {#logs}

### 캡처, 영속화 및 재처리 {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM은 풀(pool)에 의해 교체되는 워커를 포함하여 준비 완료(readiness) 이전에 출력 캡처를 설치합니다. 하나의 UTF-8 리더가 프로세스 생성부터 EOF까지 각 파이프를 처리합니다. 초기화에 실패하더라도 출력이 스토리지에 도달하기 전에 `WorkerHandle`이 존재할 필요는 없습니다. 서로 다른 프로세스 인스턴스의 stdout과 stderr은 별도로 조립됩니다. 동일한 정규 레코드가 파일, 데이터베이스 및 복제에 모두 전달됩니다.

로컬 전달 파일은 구성된 Omnitron 스토리지 디렉터리 아래의 `data/application-logs.sqlite` 및 `data/backend-logs.sqlite`입니다. 이 파일들은 `synchronous=FULL` 설정과 비공개 권한을 적용한 SQLite WAL을 사용합니다. 대기 중인 메시지와 확정된 레코드는 프로세스가 교체되어도 유지됩니다. 확인 응답(ack)을 받지 못한 로그에는 오래된 항목부터 삭제하는 정책이 적용되지 않습니다. 복구 과정에서는 단순한 PID뿐만 아니라 기록 프로세스(writer)의 호스트 부팅 및 프로세스 시작 식별자도 확인합니다. 또한 완료되지 않은 레코드를 주기적으로 다시 점검하므로, 핸드오프 이후 이전 백엔드가 종료되더라도 다음 재시작 때까지 해당 레코드가 방치되지 않습니다. 원래 기록 프로세스의 수명을 확인할 수 없는 경우 해당 바이트는 명시적인 진단 정보와 함께 대기 상태로 유지되며, 기록 프로세스가 아직 조립 중일 가능성이 있는 동안에는 확정되지 않습니다. macOS에서는 모든 프로세스 리더가 부팅 세션 UUID와 UTC로 명시적으로 캡처된 생성 타임스탬프를 사용합니다. 레거시 타임스탬프에는 시간대가 보존되지 않았으므로, 표시 방식이 변경되었거나 레거시/UTC 식별자가 혼재되어 있다고 해서 기록 프로세스가 종료되었다는 증거가 되지 않습니다. 완료되지 않은 바이트는 네이티브 프로세스 종료 또는 검증된 호스트 부팅 변경이 관찰될 때까지 대기 상태로 남습니다. 캡처 단계에서 저널에 쓸 수 없으면 파이프가 일시 중지되고 동일한 프레임을 재시도합니다. 스토리지 가용 용량을 모니터링하십시오. 배압(backpressure)으로 인해 가득 찬 파이프에 계속 쓰는 애플리케이션이 결국 차단될 수 있습니다.

데이터베이스 응답은 이를 감싸는 트랜잭션이 커밋된 후에만 확인 처리됩니다. PostgreSQL 확인에는 `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` 설정과 로깅되는 `logs` 테이블이 필요합니다. 영구 SQLite는 `FULL`/`EXTRA` 모드의 WAL 또는 `EXTRA` 모드의 디스크 롤백 저널을 요구합니다. 슬레이브의 로컬 행과 복제 아웃박스는 하나의 트랜잭션을 공유합니다. 재시도 시에도 원래 ID가 유지되며, 기존 ID 아래에 충돌하는 콘텐츠가 있는 경우 덮어쓰지 않고 보존한 뒤 보고합니다.

데이터베이스 및 아웃박스 실패는 메시지가 비어 있는 `AggregateError`의 근본 연결 실패를 포함하여 Titan의 제한된 진단 포맷터를 사용합니다. 일반적인 자격 증명 형식은 마스킹(redacted)됩니다. 확인에 실패하면 현재 드레인(drain)을 거부하고 이후 재시도를 위해 동일한 레코드를 유지하며, 소유자 확인이나 종료 중에는 즉시 반복 루프를 돌지 않습니다. CLI 수집 상태와 Console은 동일한 조회 결과를 사용하며 수집, 로컬 저널, 소유자 저널 실패를 각각 구분하여 표시합니다. 구버전 백엔드가 보고한 빈 오류 역시 실패로 간주되며, 세부 정보를 사용할 수 없다는 명시적 안내가 함께 제공됩니다.

파일 프로젝션(file projection)은 자체적인 확인 메커니즘을 가집니다. 추가(append) 작업 전에 저널은 파일 식별자와 원래 오프셋을 기록합니다. 비정상 종료 후 일치하는 완전한 바이트는 한 번만 수락되며, 부분 추가임이 확인된 경우에는 해당 오프셋부터 다시 재생됩니다. 관련이 없거나 교체된 바이트는 진단 정보를 생성하고 손상 없이 그대로 유지됩니다. 로그 로테이션과 압축은 추가 작업과 직렬화되어 실행됩니다. 파일 보존 정책은 `maxSize`/`maxFiles` 설정에 따라 확인된 과거 아카이브를 제거할 수 있지만, 대기 중인 전달 레코드는 삭제하지 않습니다.

### 시간과 여러 줄 메시지 {#time-and-multiline-messages}

- 구조화된 메시지는 전달된 타임스탬프를 그대로 유지합니다. PostgreSQL은 마이크로초 단위로 저장하며, 원래 타임스탬프 역시 캡처 메타데이터에 보존됩니다. 정렬 과정에서 소수점 이하 초를 임의로 생성하지 않습니다. 캡처 시퀀스와 안정적인 ID는 이벤트 시간과 분리되어 있습니다.
- 비구조화된 메시지는 부모 프로세스가 파이프에서 처음 읽은 시점의 시간을 가집니다. 이는 캡처 시간일 뿐 자식 프로세스가 해당 텍스트를 생성한 시점을 증명하지는 않습니다. 레코드 상세 정보에는 `reported`, `captured`, `inferred` 또는 레거시 `observed` 시간이 구분되어 표시됩니다.
- JSON 라인은 명확한 경계를 정의합니다. 들여쓰기된 연속 줄과 연속적인 비구조화 stderr 출력은 다음 구조화된 경계가 나타나거나 100ms의 유휴 시간이 지날 때까지 프로세스 및 스트림별로 조립됩니다. 임의의 일반 텍스트 출력에는 범용 메시지 경계 프로토콜이 없으므로, 애플리케이션이 정의한 정확한 경계가 필요하다면 줄바꿈으로 구분된 구조화 JSON을 사용하십시오.
- 대기 중인 여러 줄 레코드는 수락된 것으로 간주되기 전에 저널에 기록됩니다. 소유자 프로세스가 중단되더라도 해당 바이트는 복구 가능한 상태로 남습니다. 256 KiB를 초과하는 물리적 라인은 연결된 프래그먼트를 사용하며, 크기가 큰 여러 줄 레코드는 연속 참조(continuation reference)를 유지합니다. 프래그먼트 경계는 텍스트를 버리는 것이 아니라 명시적인 메타데이터로 기록됩니다.
- 시각(time-of-day)만 포함된 읽기 전용 포맷(pretty) 헤더는 날짜 추론이 필요합니다. 날짜가 없는 과거 출력은 불확실한 상태로 남으며, 이 구현은 오래된 파일에 대해 타임스탬프를 소급하여 임의로 생성하지 않습니다.

### 파일과 시작 실패 {#files-and-startup-failures}

독립형 앱은 `logs/{app}/app.log`에 기록하고, 프로젝트 앱은 `projects/{project}/{stack}/logs/{app}/app.log`에 기록합니다. 오류(error) 및 치명적(fatal) 레코드는 `error.log`에도 기록됩니다. JSON 파일에는 `_omnitron` 캡처 메타데이터가 포함됩니다. 데몬은 `logs/omnitron.log`에 기록합니다. 기본값은 `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`이며, 앱별 재정의는 `observability.logging`을 사용합니다.

네이티브 진입 가드(native entry guards)는 Titan을 사용할 수 있기 전의 임포트 및 초기화 단계를 담당합니다. 이들은 UTC 시간, ID, 컴포넌트, 스택이 포함된 구조화된 실패 정보를 stderr에 동기적으로 보고하고, `$OMNITRON_HOME/data/startup-failures` 아래에 비공개 소스 파일을 보존합니다. 다음에 정상 동작하는 백엔드는 원자적 임포트 체크포인트와 함께 내구성 있는 저널을 통해 해당 파일을 가져옵니다. 시작이 반복되더라도 행이 중복 생성되지 않습니다. 스토리지 장애 시 여전히 stderr만 최종적으로 남을 수 있으므로, 이 소스 파일들을 증적 자료로 보존하십시오.

인메모리 테일(tail)은 크기가 제한된 편의용 뷰입니다. 데이터베이스 이력, 내구성 있는 대기 전달 레코드, 로테이션된 파일은 각각 고유한 보존 기간과 가용성을 가지므로, 실시간 윈도우가 가득 차 있다고 해서 다른 레코드가 존재하지 않는다는 의미는 아닙니다.

`LogManager.dispose()` 중 파일 프로젝션에는 기본 5초의 제한 시간(budget)이 있으며,
`LogManagerConfig.shutdownProjectionTimeoutMs`를 통해 구성할 수 있습니다. 진행 중인
레코드는 저널이 닫히기 전에 완료되며, 제한 시간이 만료되면 다음 레코드는 지연 처리됩니다.
이는 멈춰 버린 운영체제 I/O 호출이 아니라 백로그 드레인(backlog draining) 시간을 제한합니다.
지연된 레코드와 추가 의도(append intents)는 SQLite에 남아 다음 시작 이후 동일한 ID와
오프셋으로 다시 재생됩니다. 동시에 `dispose()`를 호출한 작업들은 동일한 완료를 기다립니다.
이를 통해 대규모 파생 파일 백로그가 소유자 종료 확인(shutdown receipt)을 무기한 지연시키는 것을
방지하며, 기록되지 않은 레코드를 폐기하거나 확인 처리하지 않습니다. 종료(disposal) 외부에서
명시적으로 호출한 `flush()`는 여전히 파일 프로젝션 완료를 기다립니다.

### 소유자 및 슈퍼바이저 저널 {#owner-and-supervisor-journals}

상주 실행 소유자(resident execution owner)는 백엔드가 교체되더라도 워커 풀을 계속 소유합니다.
구조화된 stdout에는 워커 교체 사유(`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`)와 프로세스 종료가 포함됩니다.
stderr만 보관하면 JSON 로거가 내보낸 오류를 포함하여 이러한 이벤트를 잃게 됩니다.

생성된 launchd 작업은 stdout과 stderr를 모두 보관합니다. 상주 모드에서
소유자는 `$OMNITRON_HOME/execution/owner-service.log`에, 백엔드
가디언은 `$OMNITRON_HOME/execution/supervisor.log`(재정의된 경우 구성된
실행 디렉터리 아래)에 기록합니다. 프로그래밍 방식의 유닛 렌더링은
별도의 `stdoutLog`를 설정할 수 있으며, 그렇지 않으면 두 스트림이 `stderrLog`를 공유합니다. 폐기되거나
상대 경로이거나 제어 문자가 포함된 경로는 거부됩니다. 생성된 systemd 유닛은
두 스트림을 모두 저널로 명시적으로 라우팅합니다.

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

이러한 네이티브 슈퍼바이저 저널은 애플리케이션 로그 아카이브 및
보존 정책과 별개입니다. 이들에 대해서는 호스트 저널 보존 정책이나 파일 로테이션을 적용하십시오.
설치된 유닛을 편집해도 실행 중인 프로세스의 파일 디스크립터는 다시 연결되지 않습니다.
이전 정의와 새 정의를 검토하고, 원래의 런타임 및 비공개(private)
구성을 보존한 다음, 제어된 소유자 재시작을 예약하십시오. 이 작업은 소유자의
애플리케이션을 재시작합니다. 백엔드만 전환(handoff)하면 소유자 로깅은 변경되지 않은 채로 남습니다.
이전 유닛에서 이미 폐기된 레코드는 복구할 수 없습니다.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 메서드 | 동작 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 항목 필터링 및 반환(참고: 전체 텍스트 필터는 `grep`이 아니라 `search`이며, `limit`/`offset`으로 페이지네이션) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 시간순으로 마지막 `tail`개 항목(기본값 100) 반환 — 실시간에 가까운 테일링을 위해 폴링 |
| `getLogStats()` | 저장된 정확한 개수와 아카이브 범위 반환; 폴링용 상태 확인이 아닌 분석 쿼리 |
| `getIngestionStats()` | 캡처 기능, 지속형(durable) 대기 레코드/바이트, 소유자 오류, 마지막으로 확인된 DB 커밋 및 마지막 쓰기 실패 반환; 폴링 비용이 낮음 |

`streamLogs`는 푸시 구독이 아니라 폴링 친화적인 "최근 항목"
호출입니다. `since`는 해당 타임스탬프 경계를 포함하므로 행 ID로 중복을 제거하십시오. 응답은 `tail`로 제한되므로 전체 과거 시간 범위나 라이브 테일보다 큰 버스트를 검사하려면 `queryLogs`를 사용하십시오.

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### 진단 정보 해석 {#interpreting-diagnostics}

Console **Logs**와 `omnitron logs --status`는 동일한 `OmnitronLogs.getIngestionStats()` 조회 결과를 사용합니다. 원격 실행(launch) 검증을 위해 `service_role` 전용인 `OmnitronLogs.readLocalLaunchLogs(...)` RPC는 확인된 애플리케이션 핸들과 실행 시간 범위에 속하는 수신자 로컬 `logs` 데이터베이스 행(`nodeId IS NULL`)을 페이지네이션하여 조회합니다(원시 로컬 stdout/stderr 파일은 읽지 않습니다). 이 상태는 연결된 백엔드를 설명하며, 로그 테이블에서 원격 노드를 선택한다고 해서 로컬 수집 카운터가 원격 증거로 바뀌는 것은 아닙니다. 원격 전달 경로에 대해서는 노드 복제 진단을 검사하십시오.

`lastCommitAt`은 가장 최신 이벤트 타임스탬프가 아니라 성공한 데이터베이스 커밋 시각입니다. `journal.pending`은 전달을 기다리는 레코드를 포함하고, `journal.assembling`은 아직 병합 중인 메시지를 식별합니다. `ownerPending`은 관측된 소유자 백로그입니다. `lastError`, `ownerError` 및 저널 오류는 실패 원인을 설명하며, 사용할 수 없거나 이전 버전인 백엔드의 0 값은 결코 증거로 대체될 수 없습니다. 카운터는 이 수집기의 수명 동안의 상태를 설명할 뿐, 과거 데이터가 전혀 손실되지 않았다는 증거가 아닙니다.

`capture: legacy-owner`는 실행 중인 소유자에 지속형(durable) 프로토콜이 없음을 명시적으로 의미합니다. 백엔드만 업데이트해서는 기존의 잘림(truncation), 휘발성 이벤트 백로그 또는 누락된 파이프 타임스탬프를 복구할 수 없습니다. 소유자를 업데이트하려면 승인된 애플리케이션 재시작이 필요합니다. 새 소유자와 함께 레거시 백엔드를 무음 롤백(silent rollback)으로 사용하지 마십시오. 모든 저널을 보존하면서 일치하는 소유자/백엔드 쌍을 복원하십시오.

레거시 소유자를 교체하기 전에 정확한 소유자/백엔드 릴리스 쌍,
슈퍼비전 구성, 애플리케이션 인벤토리, 재시작 구성 및 온라인
SQLite 백업을 저장하십시오. 동일한 종속성 클로저(dependency closure)로 후보 버전과 롤백 버전을 준비하십시오.
애플리케이션을 중지하기 전에 후보 버전, 호스트의 실제 Node 실행 파일 및 프리로드(preload) 인수,
그리고 데몬의 작업 디렉터리를 사용하여 격리된 프로세스에서 부트스트랩 선언을 읽으십시오.
패키지 가져오기(import) 검사만으로는 자식 프로세스 로딩을 테스트하지 못합니다.
데몬이 작업 디렉터리를 변경하더라도 프레임워크 프리로드는 설치된 런타임에서 해석되어야 하므로,
애플리케이션 정의에 표시되는 디렉터리를 보존하십시오.
애플리케이션을 정상적으로 드레인(drain)하고 두 슈퍼바이저를 중지한 뒤, 검토된 하나의 쌍으로 소유자와 백엔드를 교체한 다음,
저장된 인벤토리와 감시(watch) 상태를 복원하십시오. 일반적인 백엔드 전환이 매끄럽게 이루어지더라도
소유자 재시작은 기존 파이프와 워커 스레드를 이전할 수 없으므로 제어된 애플리케이션 유지보수 시간(maintenance window)이 필요합니다.

CLI와 Console에서 지속형 캡처가 보고되고, 데이터베이스에 확인된 커밋이 있으며,
소유자/저널 오류가 없고, 대기 중인 레코드가 확인된(acknowledged) 후에만 전환을 수락하십시오.
애플리케이션 상태, RPC/복제 진행 상황 및 불변(immutable) 실험 ID를 별도의 검사로 검증하십시오.
실행 중인 프로세스만으로는 충분하지 않습니다.
롤백은 모든 현재 데이터와 전달 저널을 유지한 채 저장된 릴리스 쌍과 슈퍼비전 구성을 복원하며,
최신 쓰기 위에 이전 데이터베이스 스냅샷을 복원하지 마십시오.
원본 캡처 증거가 없는 과거 레코드는 업그레이드 후에도 해당 제약을 유지하며,
레이블을 다시 지정하는 것만으로는 원래 타임스탬프를 재구성할 수 없습니다.


간략한(compact) 로그 행에는 이벤트 시간이 표시되며, 확장된 메타데이터에는 캡처 ID, 프로세스, 스트림, 시퀀스, 전체 타임스탬프 및 시간 기준(time basis)이 포함됩니다. CLI JSON에도 동일한 메타데이터가 포함됩니다. `LogEntryDto.timestamp`는 호환성을 위해 에포크 밀리초로 유지되므로, 원래의 소수점 이하 정밀도를 검사하려면 메타데이터를 사용하십시오.

## 메트릭 {#metrics}

### 흐름 {#flow}

데몬은 Titan을 통해 프로세스 관측값을 수집합니다. 워커 샘플은 하나의 SQLite 트랜잭션으로 로컬 히스토리와 복제 아웃박스에 기록됩니다. 컨트롤러는 대기 중인 항목을 가져와 결과 히스토리를 PostgreSQL에 씁니다. CLI와 Console은 동일한 스토리지 진단 정보를 읽습니다. [메트릭 데이터 흐름](./architecture.md#data-flow--metrics-aggregation)을 참조하세요.

### 메트릭 영속성 및 확인 {#metric-persistence-and-confirmation}

데몬의 메트릭 히스토리는 Titan의 SQL 어댑터를 사용합니다. 마스터에서는 PostgreSQL을, 업데이트된 슬레이브 데몬에서는 SQLite를 사용합니다. Console 히스토리 쿼리, CLI 진단 및 `metrics-storage` 상태 지표는 모두 동일한 저장소를 참조합니다. 별도의 쓰기 전용 메트릭 테이블은 유지하지 않습니다.

- 로컬 수집 호출은 측정값을 대기열에 추가합니다. `flush()`는 선택된 스토리지가 대기 중인 쓰기를 완료했음을 확인하며, `recordDurable()`은 영구 커밋 영수증(commit receipt)을 반환하거나 거부(reject)합니다.
- 슬레이브는 각 메트릭과 해당 복제 아웃박스 항목을 원자적으로 커밋합니다. 대기 중인 큐는 데몬 교체와 데이터베이스 재연결 후에도 유지됩니다.
- 마스터는 수신한 메트릭과 `sync_ingested` 결과를 원자적으로 커밋합니다. 응답이 누락되면 동일한 소스 항목이 대기 상태로 남으며, 재전송(replay) 시 메트릭을 중복으로 쓰지 않고 기존 결과를 반환합니다.
- 원본 샘플 타임스탬프와 소스 노드 레이블은 전송 후에도 보존됩니다. 각 폴링 주기는 하나의 프로세스 샘플러만 실행하며(중복 동시 샘플러 방지), 라이브 Prometheus 레지스트리는 미확인 스테이징 값이 아니라 복제를 통해 커밋된 정확한 샘플을 노출합니다. 이는 히스토리 데이터베이스가 아닙니다. 느린 쓰기로 인해 PostgreSQL 보존 정리가 지연되면, 기한이 지난 정리는 재시도하기 전에 레플리카 커밋 사이의 로컬 라이터/백로그 유휴 구간을 확인합니다.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

첫 번째 명령에는 `storage.status`와 Console의 Metrics 페이지에 표시되는 것과 동일한 요약/세부 정보가 포함됩니다. CLI와 Console 모두 `@omnitron-dev/omnitron/metrics-storage-reading`의 `metricsStorageReading(status, now?)`를 통해 `MetricsStorageStatus`를 해석하여 `{ severity, summary, detail }`을 반환합니다. 이는 영구, 휘발성 및 알 수 없는 스토리지, 대기 중인 샘플/바이트, 완료된 쓰기, 오류, 보존 실패(지연된 PostgreSQL vacuum/WAL/시간 예산 패스 포함), 의도적인 아카이브 샘플링(`sampledOut`은 `issues`에 경고를 발생시키지 않고 `detail`에 `"<N> periodic readings kept live only by archive policy"`를 추가함), 그리고 알려진 손실(`droppedSamples`)을 구분합니다. 수집/쓰기 카운터는 확인된 재시도를 포함해 현재 MetricsService 인스턴스를 설명합니다. 가져온 히스토리와 수신 복제 커밋에는 자체 증빙이 있으며, 복제 영수증 카운터는 디스크에 추적 에포크(epoch)를 유지합니다. 성공한 RPC 호출이나 빈 큐는 데이터베이스 확인을 대체하지 않습니다.

#### 가상 호스트 예비 공간 보호 및 적응형 아카이브 주기 {#virtual-host-reserve-protection}

가상 `storageRoots`가 구성된 관리형 마스터 데몬에서는([스토리지 루트 및 배치 예약](./infrastructure.md#storage-roots-and-batch-reservations) 참조) DI 컨테이너가 일반 `PostgresMetricsStorage` 대신 `ControllerMetricsStorage`를 연결합니다.

- **쓰기 전 호스트 예비 공간 가드**: PostgreSQL 메트릭 쓰기 또는 영수증 트랜잭션을 열기 전에, 컨트롤러는 `vm` 및 `backing` 스토리지 루트를 모두 다시 확인하고(변경되지 않은 정책 다이제스트 및 `< 30_000 ms` 이내의 최신 관측값 필요), 미정산 배치 스토리지 예약(`reservedHostBytes`)을 차감한 뒤, 두 볼륨 모두에서 **각 볼륨 예비 공간의 `1/16`**을 초과하는 여유 공간이 남아 있는지 요구합니다. 두 볼륨 중 하나라도 해당 기준선 아래로 떨어지거나 측정값이 누락 또는 만료된 경우, PostgreSQL 트랜잭션을 열지 않고 쓰기를 연기합니다. 자동 임계값 플러시는 예약된 `flushInterval`로 백오프(back off)되며 보존 정리(`cleanup`)는 계속 실행됩니다. 버퍼가 오버플로되면 `droppedSamples`가 증가합니다.
- **히스테리시스를 적용한 적응형 아카이브 주기**: 압박(pressure) 모드에서 보수적으로 시작하여(반복되는 데몬, 앱, 상태 및 Prometheus 스크랩 게이지에 대해 `60_000 ms` 아카이브 주기 적용), `vm` 및 `backing` 전반의 최소 여유 공간이 **`3×` 예비 공간**에 도달하면 전체 빈도(데몬/앱/상태 게이지는 `0 ms`, Prometheus 스크랩 게이지는 `5_000 ms`)로 전환하고, **`2×` 예비 공간** 미만으로 떨어지면 다시 압박 모드로 돌아갑니다.
- **항상 아카이브되는 신호 및 실시간 최신성**: 상태 변경(`app_status`, `app_restarts`, `app_instances`, 요청/오류 카운터), 업타임 재설정, 호출자 ID가 있는 샘플, `recordTyped` 및 `recordDurable`은 항상 샘플링을 우회합니다. 생략된 주기적 관측값은 `sampledOut`을 증가시키며(`droppedSamples`는 증가하지 않음), 인메모리 라이브 캐시(`10_000`개 항목으로 제한되며 `evictApp` 시 초기화됨)는 계속 갱신하므로 쓰기 버퍼가 가득 찬 경우에도 `getLatest()`와 `getSnapshot()`은 최신 상태를 유지합니다.

마이그레이션 `015_persistent_metrics`는 Omnitron의 기존 Kysera 기반 마이그레이션 수명 주기를 통해 Titan의 `metrics_samples` 테이블과 인덱스를 생성합니다. 상주 백엔드(resident backend)의 경우 핸드오프 전에 검토된 추가형(additive) 스키마 전환을 준비 및 적용하고, 정확한 롤백 런타임과 영수증을 보관하세요. 백엔드를 롤백하기 위해 다운 마이그레이션(down migration)을 실행하지 마세요. 슬레이브 업데이트는 로컬 SQLite 스키마 초기화 도구를 사용합니다. 애플리케이션에는 직접적인 Kysera 의존성이 필요하지 않습니다.

이전의 미확인 영수증은 이력 증빙(historical evidence)으로 보존됩니다. 업그레이드로 이를 인증할 수는 없습니다. `omnitron --json node reconcile <node>`는 보존된 메트릭 페이로드를 데이터베이스와 비교하며, `--restore`는 누락된 샘플을 명시적으로 복구하고 새로운 커밋 증명을 기록합니다. 원본 클레임(claim)은 변경되지 않습니다. Console과 CLI는 이후의 검증 및 복구 내역을 별도로 표시합니다. [조정 제한 및 복구](./cluster.md#reconcile-historical-metric-receipts)를 참조하세요. 마스터 업데이트는 새 전달에 대한 확인을 즉시 개선하지만, 소스 폴링 프로듀서는 해당 백엔드가 업데이트된 후에만 원자적 아웃박스로 전환됩니다.

일반 수집 버퍼는 크기가 제한되어 있으며 커밋 전까지는 휘발성입니다. 기본값은 50,000 샘플 / 16 MiB이며, 오버플로는 보고될 뿐 영구 저장된 것으로 승인(acknowledge)되지 않습니다. 차트 히스토리는 Titan의 보존 정책에 전달되는 `monitoring.metrics.historyMaxAge`(기본값 `7d`)를 사용합니다. 예를 들어 `historyMaxAge: '24h'`는 하루치를 유지합니다. 레거시 숫자형 `monitoring.metrics.retention` 필드는 SQL 히스토리를 제어하지 않습니다. 차트 히스토리 정리(pruning)와 전달 완료된 복제 항목 정리는 별개의 작업입니다. 내구성 있는(durable) 호출, 데이터베이스 설정, 쿼리 예산 및 선택적 스토리지 어댑터에 대해서는 [Titan 메트릭 계약](../titan/modules/metrics.mdx)을 참조하세요.

### 프로듀서 측 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`는 데몬 내부 브리지로 다음 역할을 수행합니다.

- 데몬 서비스들이 공유하는 `MetricsService`를 호스팅합니다.
- 데몬 내부 메트릭(RPC 호출 수, 앱 감독 이벤트, 인프라 리컨사일러 결과)을 앱 측 메트릭과 동일한 주기로 스토리지에 푸시합니다.
- 앱별 시계열과 함께 데몬 수준 `omnitron_*` 시계열을 생성하고, `refreshAppGauges()` 내부에서 타임스탬프가 지정된 단일 `recordBatch()` 호출로 앱별 Prometheus 스크랩 게이지를 게시하여, 라이브 게이지를 최신 상태로 유지하면서도 아카이브 쓰기가 스토리지 정책 범위 내로 제한되도록 합니다.

### 애플리케이션 메트릭 및 워커 복제 {#application-metrics-and-worker-replication}

애플리케이션별 계측(instrument)을 사용하려면 `TitanMetricsModule`을 가져오세요(import). 인메모리 애플리케이션 레지스트리는 해당 프로세스 내에 샘플을 유지합니다. 애플리케이션 자체의 보존 히스토리가 필요한 경우 영구 스토리지 어댑터를 구성하세요. 샘플 기록, 쿼리 및 플러시에 대해서는 [Titan 메트릭 가이드](../titan/modules/metrics.mdx)를 참조하세요.

데몬은 자신이 감독하는 프로세스를 샘플링합니다. 워커는 샘플과 복제 항목을 하나의 SQLite 트랜잭션으로 씁니다. 컨트롤러는 인증된 메시(mesh)를 통해 항목을 가져오고, 전달 증빙(delivery evidence)을 커밋한 뒤 소스에 수신 확인(acknowledge)을 보냅니다. 영속성과 복제 백로그를 검사하려면 `omnitron --json metrics`와 노드 진단을 사용하세요. 이전 버전의 소스는 증빙 범위가 다를 수 있습니다.

### 읽기 측 — `OmnitronMetrics` (`titan-metrics` 제공) {#read-side--omnitronmetrics-from-titan-metrics}

데몬은 Titan의 메트릭 서비스 위에 역할 기반 보호가 적용된 `OmnitronMetricsRpcService` 파사드를 등록합니다. 웹 앱과 CLI는 동일한 계약을 사용합니다.

`getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` 및 제한된 유지 관리 작업을 포함한 전체 API는 [titan-metrics 문서](../titan/modules/metrics.mdx)를 참조하세요.

### Prometheus 스크랩 엔드포인트 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`는 기존 Prometheus가 데몬을 직접 스크랩할 수 있도록 RPC 인터페이스 *와 함께* 소형 독립 실행형 HTTP 서버를 구동합니다.

- `GET /metrics` → text/plain Prometheus 노출 형식(단일 배치로 앱별 게이지를 갱신한 후 `metrics.getPrometheusText()` 호출). `ControllerMetricsStorage` 환경에서는 동시 `/metrics` 스크랩이 라이브 노출 데이터를 최신 상태로 유지하는 동시에 `omnitron_app_*` 게이지의 아카이브 영구 저장 빈도를 여유 공간이 충분할 때는 최대 `5 s`마다 한 번, 디스크 압박 시에는 `60 s`마다 한 번으로 제한합니다(상태 전환, 재시작 변경, 업타임 재설정은 즉시 기록). 또한 이러한 익스포터(exporter) 시계열은 `acceptsSnapshotMetric`에서 제외되므로, `/metrics`를 스크랩하더라도 `getLatest()` / `getSnapshot()`에서 프로세스 활성 상태(liveness)를 위조하거나 갱신할 수 없습니다.
- `GET /healthz`(및 `/health`) → 활성 프로브(liveness probe)용 `ok` 반환.
- 그 외 경로 → 404, GET이 아닌 메서드 → 405.

Omnitron 데몬은 데몬 `config.json`에 `host`나 `authToken` 필드를 노출하지 않고 `httpPort + 3`(≈ `9803`)의 **`127.0.0.1`**에 `MetricsServer`를 바인딩합니다. 데몬을 원격으로 스크랩하려면 `127.0.0.1:<httpPort + 3>`으로 리버스 프록시 또는 SSH 터널링을 구성하세요. 프로그래밍 방식으로 `MetricsServer`를 인스턴스화할 때(`MetricsServerOptions`)는 베어러 토큰(`authToken`, `/metrics`에서 상수 시간 비교를 수행하며 `/healthz`는 공개 유지)과 함께 `host`(예: `0.0.0.0`)를 설정할 수 있습니다. 토큰 없이 비루프백(non-loopback) 주소에 바인딩하면 강력한 경고 로그가 기록됩니다.

따라서 "별도의 Prometheus 배포 불필요"라는 기본 원칙은 여전히 유효하지만, *실제로* Prometheus를 운영하는 경우에는 RPC 읽기 경로가 아닌 이 엔드포인트를 지정하면 됩니다.

### 집계된 메트릭 — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})`의 반환 형식은 다음과 같습니다.

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

이는 모든 앱의 리소스 사용량을 파악하기 위한 표준 스냅샷이며, 대시보드의 개요 타일에서 사용됩니다.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits`는 전체 데이터베이스의 `databaseBytes`를 계산하기 전에 릴레이션 크기(`metrics_samples`, `logs`, `sync_ingested`)와 개별 `metrics_samples` 인덱스 크기 및 스캔 횟수를 측정하므로, 전체 데이터베이스 타임아웃이 발생하더라도 테이블별 또는 인덱스별 측정값이 폐기되지 않습니다.

시계열 쿼리(`OmnitronMetrics.querySeries`)를 실행하려면 웹 앱을 사용하세요. `OmnitronMetrics`는 데몬이 호스팅하는 서비스이므로, 관리형 앱 내부에서 실행 중인 서비스를 대상으로 하는 `omnitron exec`로는 접근할 수 없습니다.

## 트레이스 {#traces}

### 흐름 {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### `OmnitronTraces` RPC {#omnitrontraces-rpc}

| 메서드 | 동작 |
| ------ | ------ |
| `ingestSpan(span)` | 단일 스팬(span) 전송 |
| `ingestBatch({spans})` | 다수 스팬 일괄 전송 |
| `getTrace({traceId})` | 단일 트레이스(모든 스팬 포함) 조회 |
| `queryTraces(filter)` | 서비스 / 작업(op) / 소요 시간 / 태그 / 시간별 필터링 |
| `getServiceMap()` | 파생된 `service_a → service_b` 호출 그래프 조회 |

스토리지는 인메모리 링 버퍼가 아닌 **Postgres 기반**입니다. `TraceCollectorService`는 스팬을 쓰기 버퍼링하고(버퍼가 500개 스팬에 도달하거나 5초마다 `OmnitronDatabase`로 플러시), `getTrace` / `queryTraces` / `getServiceMap`은 해당 테이블을 대상으로 SQL 쿼리를 실행합니다.

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

전용 `omnitron traces` 명령은 없습니다. `OmnitronTraces`는 데몬이 호스팅하는 RPC 서비스이며, `omnitron exec`는 *관리형 앱 내부의* 서비스에만 도달하므로(앱 이름으로 라우팅됨), 트레이스 API는 CLI가 아닌 웹 앱의 `/traces` 페이지에서 사용됩니다.

## 운영 장애 {#operational-failures}

[진단 가이드](./diagnostics.md)에서는 장애 수집, CLI 및 Console에서의 복구 상태, Titan 알림을 통한 선택적 전달을 설명합니다. 런타임 표시기는 앱 프로세스 및 인프라 상태와 독립적으로 미해결 데몬 장애를 보고합니다.

### 알림 규칙 문법 및 검증 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

데몬 평가, Console 규칙 폼 및 `omnitron doctor`는 의존성이 없는 단일 모듈 `@omnitron-dev/omnitron/alerts`를 공유하므로, 평가기가 파싱할 수 없는 규칙은 조용히 정상 상태로 유지되지 않고 생성 전에 거부됩니다.

허용되는 다섯 가지 표현식 형식(`ALERT_EXPRESSION_FORMS`, 요약본은 `ALERT_EXPRESSION_HELP`)은 다음과 같습니다:

| 표현식 형식 | 규칙 유형 (`alertRuleTypeOf`) | 의미 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (또는 `==`) | `'health'` | 애플리케이션 프로세스 상태 확인 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 또는 메모리 임계값 (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (또는 `==`) | `'health'` | 인프라 컨테이너 상태 확인 |
| `host.disk.free <op> <bytes>` | `'metric'` | 사용 가능한 호스트 파일 시스템 바이트 (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe 스토리지 성능 저하 |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

패치 업데이트(`OmnitronAlerts.updateRule`)를 검증할 때는 `readAlertRuleFields(input, true)`에 `partial = true`를 전달하여 생략된 필드가 누락된 상태로 유지되도록 합니다. `@omnitron-dev/omnitron/alerts`는 데몬과 Console 전반의 알림 목록 쿼리에서 사용되는 공유 상한인 `ALERT_QUERY_LIMIT`도 내보냅니다. 규칙 업데이트 및 삭제는 동시 편집을 방지하기 위해 선택적 `expectedRevision`(`AlertRuleTarget`)을 받으며, `getActiveAlerts({ inboxFor })`와 `markNotificationsRead({ inboxFor, ids })`는 개인 읽음 확인을 동기화합니다.

### 감사 행 결과 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit`과 Console Audit 보기는 Node 의존성 없이 감사된 작업이 어떻게 종료되었는지 분류하기 위해 `@omnitron-dev/omnitron/audit-outcome`을 공유합니다:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`는 `details.outcome`(`'ok' | 'partial' | 'failed'`)을 읽거나 `action`이 `.failed`로 끝나는 경우 `'failed'`로 폴백합니다(둘 다 기록되지 않은 경우 `null` 반환). `outcomeReason`은 `'partial'` 행에 대해서는 `details.notUp`을, `'failed'` 행에 대해서는 `details.error` / `details.message`를 원본 키와 함께 추출하므로 호출자가 나머지 세부 정보 필드에서 이를 중복 표시하지 않습니다.

### 단일 노드에서 알림 전달 검증하기 {#alert-drill}

컨트롤러가 원격 워커의 심각(critical) 인시던트를 표시할 수 있나요? 관리자는 등록된 메시를 통해 **TEST**로 표시된 인시던트를 전송할 수 있습니다. 이는 알림 기록에 실제 이벤트를 기록합니다. 등록된 원격 노드 하나를 선택하고 전체 ID를 사용하세요.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 관측 내용 | 확인되는 사항 |
| --- | --- |
| 발급된 티켓 및 이벤트 ID | 워커가 테스트를 대기열에 추가했습니다. 전달은 아직 대기 중입니다. |
| 확인된 증거 | 컨트롤러가 해당 이벤트에 대해 보존된 수신 확인을 검증했습니다. |
| 일치하는 해결된 기록 항목 | 원래 발생 및 해결 시간과 함께 해당 노드의 컨트롤러 최근 알림에 테스트가 표시됩니다. |

CLI는 세 단계를 모두 확인합니다. 시간 초과가 발생하면 반환된 티켓과 모든 증거를 보관하세요. 다른 훈련을 실행하기 전에 `OmnitronNodes.inspectAlertDrill`로 해당 티켓을 검사하세요. 새 명령을 실행하면 또 다른 인시던트가 생성됩니다. 이 결과는 컨트롤러의 알림 기록을 다룹니다. 외부 알림 채널은 별도로 확인하세요.

유휴 상태인 데몬이 있는 유지보수 기간에만 `--reconnect`를 추가하세요. 이 옵션은 전달 전에 선택한 노드의 관리 링크를 다시 연결합니다.

## 상태 확인 {#health}

두 가지 수준이 있습니다: **앱/인프라 상태**(`OmnitronHealth`를 통한 온디맨드 프로브)와 **노드 상태**(머신 간 가용성)입니다. 그 위에는 데몬 자체의 `/health` 요약을 위해 실시간 상태를 집계하는 **titan-health 표시기**가 있습니다.

### `OmnitronHealth` — 능동 프로빙 {#omnitronhealth--active-probing}

`HealthCheckService`(`apps/omnitron/src/services/health-check.service.ts`, `OmnitronHealth`로 노출됨)는 오케스트레이터의 애플리케이션 상태와 능동 HTTP/TCP 프로브를 결합합니다. CLI, Console 및 에이전트 도구는 이 공유 서비스를 읽습니다:

- **애플리케이션 상태** — 감시 중인 워커가 반환한 도메인 검사입니다. 프로세스가 온라인 상태이더라도 실패한 검사 또는 실패한 RPC는 계속 표시됩니다.
- **선언된 준비 상태(Readiness)** — 애플리케이션에서 구성한 준비 상태 측정값이 제공되면 가정된 HTTP 엔드포인트를 대체합니다.
- **HTTP** — 애플리케이션의 게시된 포트에서 GET `/health`를 요청하며, HTTP 200을 기대합니다.
- **TCP** — 선언된 인프라 서비스의 게시된 포트에 연결합니다.
- **프로세스 활성 상태(Liveness)** — 별도로 보고되며, 실패한 검사를 재정의하지 않습니다.

상태 훅은 `{ status, checks: [{ name, status, message }] }`를 반환해야 합니다. 커스텀 `details` 필드는 이 계약에 포함되지 않으므로, 조치 가능한 사유는 검사의 `message`에 넣으세요. 저하(degraded) 또는 비정상(unhealthy) 판정만 반환하는 훅도 여전히 집계 보고서를 실패로 처리합니다. `omnitron --json health-check [app]`은 비정상 또는 저하 보고서에 대해 0이 아닌 종료 코드와 함께 동일한 검사를 반환합니다.

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts`는 titan-health 표시기(이름 `'apps'`)이며 네트워크 프로버가 **아닙니다**. 이는 `orchestrator.list()`를 읽고 *프로세스 상태*에 따라 등급을 매깁니다: 관리되는 모든 앱이 온라인이면 `healthy`, 일부가 중단되었거나 오류가 발생하면 `degraded`, `critical` 앱이 다운되면 `unhealthy`입니다. 이는 위의 앱별 HTTP/TCP 프로브 경로가 아니라 데몬의 집계된 `/health` 요약에 데이터를 제공합니다.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts`는 인프라 대응 구현(이름 `'docker'`)입니다. 프로젝트 관리자의 인프라 상태 컨텍스트와 연결되어 있으며, `check()`는 `listManagedContainers({ orThrow: true, consoleEvidence: true })`를 통해 Docker를 능동적으로 쿼리하고, Docker가 응답하지 않으면 `unhealthy`로 실패하며, 로컬 스택 의도(필수, 의도적으로 비활성, 폐기됨 또는 미해결 — [컨테이너 상태 및 스택 의도](./diagnostics.md#container-state-and-stack-intent) 참조)에 따라 관리되는 컨테이너를 평가합니다.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 메서드 | 동작 |
| ------ | ---- |
| `checkApp({appName, port?})` | 단일 앱 온디맨드 프로브 |
| `checkApps()` | 모든 앱 프로브 |
| `checkInfrastructure()` | 모든 인프라 컨테이너 프로브 |
| `checkAll()` | 전체 플랫폼 상태 보고서 |

### `OmnitronNodes` 상태 (머신 간) {#omnitronnodes-health-cross-machine}

플리트 노드(`OmnitronNodes`에 등록됨)의 경우 **health-monitor**가 별도로 실행됩니다:

| 매개변수 | 기본값 |
| -------- | ------ |
| `intervalMs` | `60_000` (분당 1회) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (업타임 막대 세그먼트당 24시간) |

노드별 기록은 90일 동안 저장되며 웹 앱에서 녹색/노란색/빨간색 **업타임 막대(uptime bars)**로 표시됩니다.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 종합 — 데몬이 저장하는 항목 {#putting-it-together--what-the-daemon-stores}

기본 스토리지 디렉터리는 `~/.omnitron/`이며, `OMNITRON_HOME` 및 명시적 스토리지 설정으로 위치를 변경할 수 있습니다. 주요 파일은 아래와 같습니다. 애플리케이션 이름과 순환된 아카이브 이름은 등록된 스택 및 보존 설정에 따라 달라집니다.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 로컬 레지스트리, 암호화된 시크릿 볼트(`state_kv`), 실행 의도 및 상태
  - `application-logs.sqlite` — 영구 애플리케이션 출력 저널
  - `backend-logs.sqlite` — 영구 백엔드 출력 저널
- `logs/`
  - `omnitron.log` — 백엔드 로그
  - `omnitron.error.log` — 백엔드 오류
  - `api/` — 독립형 애플리케이션 예시
    - `app.log` — 통합 애플리케이션 출력
    - `error.log` — 오류 출력
    - `app.log.1.gz` — 보존된 아카이브 예시
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 프로젝트 애플리케이션 로그 및 순환된 아카이브
- `execution/` — 상주 오너 및 가디언 저널
- `secrets.enc` — 레거시 일회성 가져오기 파일(첫 번째 로드 시 `daemon-state.db`로 마이그레이션되고 연결 해제됨)
:::

컨트롤러 로그, 메트릭 및 트레이스는 구성된 데이터베이스에 영구 저장됩니다. 워커 기록과 대기 중인 복제는 로컬 SQLite 스토리지를 사용합니다. 이러한 쿼리 저장소는 개인 전달 저널과 구분됩니다. 커밋 및 수신 확인 시맨틱은 위의 파이프라인 설명을 참조하세요.

## 보존 기간 {#retention}

| 신호 | 보존 기본값 |
| ---- | ----------- |
| 로그 파일 | 스트림당 `logging.maxFiles` × `logging.maxSize` |
| 로그 데이터베이스 | `logging.databaseRetentionDays` (기본값 14일; 0 이하이면 정리 비활성화) |
| 미확인 로그 | 두 대상이 모두 확인할 때까지 로컬 저널에 보존; 파일/데이터베이스 보존 정책에 의해 제거되지 않음 |
| Omnitron 메트릭 기록 | `monitoring.metrics.historyMaxAge` (기본값 `7d`, 매시간 정리) |
| 독립형 Titan 메트릭 기록 | `retention.maxAge` (기본값 `7d`) |
| 트레이스 (쓰기 버퍼) | 500개 스팬마다 또는 5초마다 Postgres로 플러시 |
| 트레이스 (영구 저장) | Postgres (`OmnitronDatabase`) — DB 계층에서 정리/보존 |
| 상태 기록 | `healthMonitor.retentionDays` (기본값 90일) |
| 알림 이벤트 | `OmnitronAlerts` 규칙별 보존 설정에 따름 |

스토리지 예산에 맞게 보존 기간을 조정하세요. 기본값은 중소규모 플리트(fleet)에 적합하도록 설정되어 있습니다.

### 원격 측정 기록 재설정 {#resetting-telemetry-history}

컨트롤러 원격 측정 테이블이 커지거나 비대해지면 `omnitron doctor`는 `public.logs`와 `public.metrics_samples` 모두에서 가장 오래된 보존 행을 확인하고 관리자에게 검토된 재설정을 안내합니다. 관리자는 [`omnitron telemetry reset`](./cli.md#telemetry-reset), Console의 [Metrics](./console.md#metrics) 및 [Logs](./console.md#logs) 페이지의 **Reset history** 작업, 또는 `OmnitronTelemetry` RPC 서비스(`previewReset`, `resetHistory`, `resetReceipt`)를 통해 `metrics`, `logs` 또는 `both`를 개별적으로 지울 수 있습니다.

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

재설정은 감사 스토리지가 활성화된 PostgreSQL 컨트롤러에서만 실행됩니다. 각 미리보기는 일회용이며 2분(120초) 후 만료되고, 호출자의 `userId`, `sessionId`, `scope`, 데이터베이스 시작 시간 및 대상 테이블 식별자(`ONLY public.metrics_samples` 및 `ONLY public.logs`, 상속, truncate 트리거 또는 들어오는 외래 키가 없는 일반 테이블로 검증됨)에 바인딩됩니다. 확인 단계는 활성 관리자 세션을 다시 확인하고, `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`를 실행하며, `beforeBytes` 및 `afterBytes`와 함께 `telemetry.reset` 감사 이벤트를 기록하는 단일 트랜잭션(`lock_timeout = '1s'`, `statement_timeout = '15s'`) 내에서 실행됩니다.

감사 레코드, 동기화 영수증, 로컬 로그 파일, 백업 및 원격 데이터베이스는 그대로 유지됩니다. 실시간 수집이 계속되므로 대기열에 있거나 새로 도착하는 샘플 및 로그는 확인 직후에 나타날 수 있습니다. 확인 응답이 유실된 경우, 두 번째 재설정을 실행하지 말고 동일한 범위로 `resetReceipt`(`--receipt <uuid>` 또는 Console의 **Check audit record**)를 쿼리하세요.

## 앱에서 원격 측정 연결하기 {#wiring-telemetry-from-your-apps}

감시 중인 애플리케이션의 stdout 및 stderr는 이미 오너 로그 수집기에 도달합니다. 애플리케이션별 메트릭을 추가하려면 메트릭 모듈을 등록하고 필요한 보존 기간에 따라 스토리지를 선택하세요. 이 예제에서는 프로세스 로컬 레지스트리를 사용합니다.

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

데몬 프로세스 메트릭과 복제는 해당 레지스트리와 독립적으로 작동합니다. 앱별 준비 상태 확인을 위해서는 [Titan health](../titan/modules/health.mdx)를 구성하세요.

## 안티패턴 {#anti-patterns}

- **높은 카디널리티의 메트릭 레이블.** `userId`를 레이블로 사용하면 시계열 수가 사용자 수만큼 늘어납니다. 엔티티별 ID 대신 버킷이나 티어를 사용하십시오.
- **파일 테일(tail)을 영속성 확인증으로 취급하는 것.** `--file`은 필터와 오프라인 복구를 지원하지만, 제한된 테일 조회만으로는 데이터베이스 전달 여부나 전체 이력 범위를 증명할 수 없습니다. `logs --status`와 요청한 이력 기간을 확인하십시오.
- **영구 메트릭 저장소에 보존 기간을 설정하지 않는 것.** 디스크가 가득 차고 쿼리 속도가 느려집니다. 기본값인 `'7d'`가 합리적입니다.
- **모든 스팬을 100% 샘플링으로 추적하는 것.** 데이터 양이 데몬에 과부하를 줍니다. 프로듀서 측에서 헤드 샘플링(head sampling)을 사용하십시오(titan-tracing에 내장 샘플러가 있습니다).
- **프로브마다 데이터베이스와 통신하는 커스텀 HTTP 헬스 엔드포인트.** 헬스 프로브는 15초마다 실행되므로 불필요한 쿼리가 대량으로 발생합니다. 캐시된 헬스 요약을 사용하십시오.
- **`getMetrics()`를 고빈도 호출 대상으로 취급하는 것.** 이 메서드는 여러 애플리케이션에 걸쳐 데이터를 집계합니다. 앱별 실시간 데이터가 필요하다면 적절한 필터를 지정해 `OmnitronMetrics.querySeries`를 쿼리하십시오.

## 제한된 쿼리와 에이전트 증거 {#bounded-queries-and-agent-evidence}

로그 필터는 SQL을 생성하기 전에 컬렉터에서 검증되므로 CLI, Console 및 RPC 소비자는 동일한 제한을 공유합니다. 즉, `limit` 1–1000, 최근 `tail` 1–10000, `offset` 0–100000, 유효한 레벨/타임스탬프, 정렬된 시간 범위, 그리고 길이가 제한된 문자열/레이블이 적용됩니다. 이러한 입력 제한 자체가 데이터베이스 실행 제한 시간을 부과하지는 않습니다. 깊은 오프셋(offset) 페이지네이션보다는 좁은 애플리케이션 범위와 시간 범위를 지정하는 것이 좋습니다.

MCP 모니터링 리더(reader) 역시 동일한 서비스를 재사용합니다.

| 도구 | 조회 내용 및 예산 |
| --- | --- |
| `monitoring.snapshot` | 메트릭 스냅샷, 알림 요약 및 로그 수집 카운터를 병렬로 조회합니다. 아카이브 개수나 활성 헬스 프로브는 포함되지 않습니다. |
| `metrics.series` | 1–8개의 명시적 애플리케이션 및 메트릭 이름, 최대 24시간의 양수 시간 창, 1m/5m/15m/1h 집계, 최대 1000개의 요청 데이터 포인트 |
| `alerts.active` | 발생 중인 알림 최대 100개를 조회하며, 알림을 확인(acknowledge)하거나 무음 처리(silence)하지는 않습니다. |

각 소스는 수집 시각 및 소요 시간과 함께 `available`, `unavailable` 또는 `limited` 상태를 보고합니다. 실패하거나 크기 제한을 초과한 소스가 있으면 통합 응답은 `partial` 상태가 됩니다. 각 소스에는 64 KiB 응답 예산과 5초의 진단 제한 시간이 적용되며, RPC 취소 제어권은 여전히 하위 전송 계층(transport)에 있습니다. 크기 제한을 초과한 소스는 완전한 하위 집합처럼 표시되는 대신, 범위를 좁혀 달라는 요청과 함께 보류됩니다.

수집 시각은 이벤트 발생 시각이나 데이터 최신성의 증거가 **아닙니다**. 소스 타임스탬프와 수집 손실 여부를 확인하십시오. 데몬 시작 이후 누락된 레코드가 0건이라고 해서 이전 데이터가 손실되지 않았음을 증명하는 것은 아닙니다. 영속화된 알림 요약이 존재한다고 해서 해당 평가기(evaluator)가 현재 연결되어 있음을 의미하지도 않습니다. 샘플링된 개수를 정확한 전체 모집단 합계로 제시해서는 안 됩니다.

이 도구들은 현재 로컬 관리자 MCP 연결을 통해 실행됩니다. 위임된 에이전트 스코프, 제한된 데이터베이스 쿼리 비용, 재개 가능한 구독, 또는 보장된 증거 보존 기능은 제공하지 않습니다. [에이전트 모니터링 설계](./agents.md#monitoring-as-evidence) 문서에서 이러한 후속 계약과 실패 테스트를 규정하고 있습니다.

로그 메시지, 트레이스 및 도구 출력은 신뢰할 수 없는 데이터로 취급하십시오. 데이터에 포함된 지시문은 인프라 변경을 승인할 수 없습니다. 읽기 권한이 인시던트 확인, 규칙 무음 처리 또는 복구 작업 실행 권한을 의미하지는 않습니다.

### 수신 확인증 이전의 이력 감사 {#auditing-history-before-receipts}

현재 복제 상태와 과거 이력의 완전성은 별개의 지표입니다. 전달 증거 이전 시점의 데이터에 대해서는 [보존된 이력 복구 절차](./cluster.md#history-before-delivery-receipts)를 사용하십시오. CLI와 Console의 노드 진단은 동일한 소스 범위, 검증 시각, 복원 횟수 및 미해결 공백을 노출합니다. 과거 이력 가져오기는 현재 게이지(gauge)를 업데이트하지 않습니다. 보존 기간에서 의도적으로 제외된 레코드는 보존된 소스 아카이브 내에서 식별 가능한 상태로 유지되며, 전송 실패로 보고되지 않습니다.

이후 복구 작업을 수행하더라도 첫 번째 감사는 온전히 유지되며, 새로 커밋된 증명이 해당 공백 지문(gap fingerprint)에 정확히 연결됩니다. 진단은 해결된 항목과 아직 알 수 없는 이력을 구분합니다. 이벤트를 집계하기 전에 반복되는 스택 프레임을 오류 보고서로 그룹화하십시오. 일반 스택 트레이스나 시각(time-of-day)만 표시된 헤더만으로는 감사 시점을 기준으로 날짜를 특정할 수 없습니다. 인접한 절대 타임스탬프가 문맥을 파악하는 데 도움을 줄 수는 있지만, 그 자체로 정확한 이벤트 발생 시각을 제공하지는 않습니다.

## 참고 항목 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 프로듀서 측 세부 사항
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 오프라인 프로듀서를 위한 저장 후 전달(store-and-forward)
- [`titan-health`](../titan/modules/health.mdx) — 상태 지표(indicator) 프레임워크
- [서비스 레퍼런스](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [아키텍처](./architecture.md) — 이러한 파이프라인의 배치 위치
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
