---
sidebar_position: 10
id: "ko/omnitron/observability"
slug: "/ko/docs/omnitron/observability"
title: "관측 가능성"
description: "로그, 메트릭, 트레이스 및 상태 정보가 Omnitron을 통해 흐르는 방식을 설명합니다."
locale: "ko"
canonicalId: "omnitron/observability"
canonicalSha256: "607bba01059dd0bb"
---

# 관측 가능성 {#observability}

관리되는 애플리케이션은 Titan과 Omnitron을 통해 로그, 메트릭, 트레이스 및 상태(health) 신호를 내보낼 수 있습니다. 사용 가능한 신호는 애플리케이션 모듈, 계측(instrumentation) 및 구성된 스토리지에 따라 달라집니다. 데몬이 실행 중이라고 해서 전체 계측이 완료된 것은 아닙니다. 기본 구성에는 별도의 Prometheus, Loki 또는 Tempo 배포가 필요하지 않습니다.

이 페이지에서는 문제가 발생했을 때 어떤 설정을 조정하고 어떤 스토리지를 점검해야 하는지 파악할 수 있도록 이러한 파이프라인의 전체 흐름(end-to-end)을 설명합니다.

`apps/omnitron/src/{observability,monitoring,services}/` 기준으로 검증되었습니다.

## 네 가지 파이프라인 {#the-four-pipelines}

| 신호 | 소유자 | 스토리지 | 노출 방식 |
| ------ | ----- | ------- | -------- |
| **로그** | Titan PM 캡처 + `LogManager` + `LogCollectorService` | 전용 SQLite 전달 저널; 앱별 파일; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **메트릭** | `MetricsBridge`, Titan 스토리지 및 `OmnitronSync` | 컨트롤러의 PostgreSQL, 워커의 SQLite 히스토리 및 아웃박스 | CLI 및 Console에서 `OmnitronMetrics` 쿼리 |
| **트레이스** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), 쓰기 버퍼링 적용 | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **상태(Health)** | `OmnitronHealth` (앱/인프라 프로브) + `OmnitronNodes` 상태 모니터 (플리트) | 상태 스토어 / 노드 히스토리의 롤링 윈도우 | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## 로그 {#logs}

### 캡처, 영속화 및 재생 {#capture-persistence-and-replay}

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

Titan PM은 풀(pool)에 의해 교체된 워커를 포함하여 준비 상태(readiness)가 되기 전에 출력 캡처를 설치합니다. 하나의 UTF-8 리더가 스폰(spawn) 시점부터 EOF까지 각 파이프를 처리합니다. 초기화에 실패하더라도 출력이 스토리지에 도달하기 전에 `WorkerHandle`이 존재할 필요는 없습니다. 서로 다른 프로세스 인스턴스의 stdout과 stderr는 별도로 조립됩니다. 동일한 정규 레코드가 파일, 데이터베이스 및 복제(replication)로 전달됩니다.

로컬 전달 파일은 구성된 Omnitron 스토리지 디렉터리 아래의 `data/application-logs.sqlite`와 `data/backend-logs.sqlite`입니다. 이 파일들은 `synchronous=FULL` 설정과 비공개(private) 권한이 적용된 SQLite WAL을 사용합니다. 대기 중인(pending) 메시지와 완료된(finalized) 레코드는 프로세스가 교체되어도 유지됩니다. 확인 응답(acknowledge)을 받지 못한 로그에는 오래된 항목 우선 제거(oldest-first eviction)가 적용되지 않습니다. 복구 로직은 단순한 PID가 아니라 작성자(writer)의 호스트 부팅 식별자와 프로세스 시작 식별자를 확인합니다. 또한 완료되지 않은 레코드를 주기적으로 다시 점검하므로, 핸드오프 이후 이전 백엔드가 종료되더라도 다음 재시작 때까지 해당 레코드가 고립되지 않습니다. 원래 작성자의 수명을 검증할 수 없는 경우 해당 바이트는 명시적인 진단 정보와 함께 대기 상태로 유지되며, 작성자가 아직 조립 중일 수 있는 동안에는 완료 처리되지 않습니다. macOS에서는 모든 프로세스 리더가 부트 세션 UUID와 UTC로 명시적으로 캡처된 생성 타임스탬프를 사용합니다. 레거시 타임스탬프는 시간대(timezone)를 유지하지 않았으므로, 표현 방식이 변경되었거나 레거시/UTC 식별자가 혼합되었다고 해서 작성자가 종료되었다고 단정할 수 없습니다. 네이티브 종료나 검증된 호스트 부팅 변경이 관찰될 때까지 완료되지 않은 바이트는 대기 상태로 남습니다. 캡처가 저널에 쓸 수 없으면 파이프가 일시 중지되고 동일한 프레임이 재시도됩니다. 스토리지 가용성을 모니터링하세요. 배압(backpressure)으로 인해 가득 찬 파이프에 계속 쓰기를 시도하는 애플리케이션이 결국 블로킹될 수 있습니다.

데이터베이스 응답은 이를 감싸는 트랜잭션이 커밋된 후에만 확인 응답 처리됩니다. PostgreSQL 확인에는 `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` 및 로깅되는(logged) `logs` 테이블이 필요합니다. 영속적 SQLite에는 `FULL`/`EXTRA` 모드의 WAL 또는 `EXTRA` 모드의 디스크 롤백 저널이 필요합니다. 슬레이브의 로컬 행과 복제 아웃박스는 하나의 트랜잭션을 공유합니다. 재시도는 원래 ID를 유지하며, 기존 ID 아래에 충돌하는 내용이 있는 경우 덮어쓰지 않고 유지 및 보고합니다.

데이터베이스 및 아웃박스 오류는 메시지가 비어 있는 `AggregateError`의 기저 연결 실패를 포함하여 Titan의 제한된 진단 포매터(bounded diagnostic formatter)를 사용합니다. 일반적인 자격 증명 형태는 마스킹(redacted)됩니다. 확인에 실패하면 현재 드레인(drain)을 거부하고 나중의 재시도를 위해 동일한 레코드를 유지하며, 소유자 확인 응답이나 종료 중에는 즉시 루프를 돌지 않습니다. CLI 수집 상태와 Console은 동일한 읽기 경로를 사용하며 수집, 로컬 저널 및 소유자 저널 오류를 별도로 표시합니다. 구형 백엔드가 보고한 빈 오류 역시 실패로 처리되며, 세부 정보를 사용할 수 없다는 명시적 안내가 함께 표시됩니다.

파일 프로젝션(file projection)에는 자체 확인 응답 메커니즘이 있습니다. 추가(append)하기 전에 저널은 파일 식별자와 원래 오프셋을 기록합니다. 충돌 후 일치하는 완전한 바이트는 한 번 수락되며, 부분 추가(partial append)로 입증된 경우에는 해당 오프셋부터 다시 재생됩니다. 관련이 없거나 교체된 바이트는 진단을 발생시키고 그대로 보존됩니다. 로테이션과 압축은 추가 작업과 직렬화됩니다. 파일 보존 정책은 `maxSize`/`maxFiles`에 따라 확인 응답된 과거 아카이브를 제거할 수 있지만, 대기 중인 전달 레코드는 제거하지 않습니다.

### 시간 및 여러 줄 메시지 {#time-and-multiline-messages}

- 구조화된 메시지는 제공된 타임스탬프를 유지합니다. PostgreSQL은 마이크로초 단위로 저장하며, 원래 타임스탬프도 캡처 메타데이터에 보존됩니다. 정렬 과정에서는 소수점 이하 초(fractional seconds)를 임의로 생성하지 않습니다. 캡처 순서와 안정적인 ID는 이벤트 시간과 분리되어 있습니다.
- 비구조화 메시지는 부모 프로세스가 파이프에서 처음 읽은 시간을 가집니다. 이는 캡처 시간이며, 자식 프로세스가 텍스트를 생성한 시점의 증명은 아닙니다. 레코드 세부 정보는 `reported`, `captured`, `inferred` 또는 레거시 `observed` 시간을 구분합니다.
- JSON 라인은 명시적 경계를 정의합니다. 들여쓰기된 연속 줄과 연속적인 비구조화 stderr는 다음 구조화된 경계가 나타나거나 100 ms의 유휴 시간이 지날 때까지 프로세스/스트림별로 조립됩니다. 임의의 일반 텍스트 출력에는 범용 메시지 경계 프로토콜이 없으므로, 애플리케이션이 정의한 정확한 경계가 필요하다면 줄바꿈으로 구분된(newline-delimited) 구조화 JSON을 사용하세요.
- 대기 중인 여러 줄 레코드는 수락된 것으로 간주되기 전에 저널에 기록됩니다. 소유자가 중단되더라도 해당 바이트는 복구 가능한 상태로 남습니다. 256 KiB를 초과하는 물리적 라인은 연결된 프래그먼트(linked fragments)를 사용하며, 크기가 큰 여러 줄 레코드는 연속 참조(continuation reference)를 유지합니다. 프래그먼트 경계는 버려지는 텍스트가 아니라 명시적 메타데이터입니다.
- 시각 정보만 포함된(time-of-day-only) 프리티 헤더에는 날짜 추론이 필요합니다. 날짜가 없는 과거 출력은 불확실한 상태로 남으며, 이 구현은 오래된 파일에 대해 타임스탬프를 소급하여 만들어 내지 않습니다.

### 파일 및 시작 실패 {#files-and-startup-failures}

독립 실행형(standalone) 앱은 `logs/{app}/app.log`에 기록하고, 프로젝트 앱은 `projects/{project}/{stack}/logs/{app}/app.log`에 기록합니다. error 및 fatal 레코드는 `error.log`에도 기록됩니다. JSON 파일에는 `_omnitron` 캡처 메타데이터가 포함됩니다. 데몬은 `logs/omnitron.log`에 기록합니다. 기본값은 `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`로 유지되며, 앱별 재정의에는 `observability.logging`을 사용합니다.

네이티브 진입 가드(entry guards)는 Titan을 사용할 수 있기 전의 임포트(import) 및 초기화 단계를 다룹니다. 이들은 UTC 시간, ID, 컴포넌트 및 스택 정보가 포함된 구조화된 실패 내역 하나를 stderr에 동기적으로 보고하고, `$OMNITRON_HOME/data/startup-failures` 아래에 비공개 소스 파일을 보존합니다. 다음으로 정상 작동하는 백엔드는 원자적(atomic) 임포트 체크포인트가 있는 영속 저널을 통해 이러한 파일을 가져옵니다. 시작이 반복되더라도 행이 중복되지 않습니다. 스토리지 오류가 발생하면 여전히 stderr가 최종 사용 가능한 대상이 될 수 있으므로, 이 소스 파일들을 증빙 자료로 보관하세요.

인메모리 테일(tail)은 크기가 제한된 편의용 뷰입니다. 데이터베이스 히스토리, 영속적 대기 전달(pending delivery) 및 로테이션된 파일은 각기 다른 보존 기간과 가용성을 가지므로, 실시간 윈도우가 가득 찼다고 해서 다른 레코드가 존재하지 않는다는 증거가 되지는 않습니다.

`LogManager.dispose()` 중 파일 프로젝션에는 기본 5초의 제한 시간(budget)이 있으며, `LogManagerConfig.shutdownProjectionTimeoutMs`를 통해 구성할 수 있습니다. 진행 중(in-flight)인 레코드는 저널이 닫히기 전에 완료되며, 제한 시간이 만료되면 다음 레코드는 연기(defer)됩니다. 이는 멈춰 있는 운영 체제 I/O 호출이 아니라 백로그 드레인(draining) 시간을 제한합니다. 연기된 레코드와 추가 의도(append intents)는 SQLite에 남아 다음 시작 이후 동일한 ID와 오프셋으로 다시 재생됩니다. 동시 `dispose()` 호출자는 동일한 완료 시점을 대기합니다. 이를 통해 큰 규모의 파생 파일 백로그가 소유자의 종료 수신(shutdown receipt)을 무기한 지연시키는 것을 방지하며, 기록되지 않은 레코드를 폐기하거나 확인 응답 처리하지 않습니다. `dispose()` 외부에서 명시적으로 호출하는 `flush()`는 여전히 파일 프로젝션이 완료될 때까지 대기합니다.

### 오너 및 슈퍼바이저 저널 {#owner-and-supervisor-journals}

상주 실행 오너(resident execution owner)는 백엔드가 교체되는 동안에도 워커 풀을 소유합니다. 오너의 구조화된 stdout에는 워커 교체 사유(`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`)와 프로세스 종료 정보가 포함됩니다. stderr만 보존하면 JSON 로거가 출력하는 오류를 포함해 이러한 이벤트가 유실됩니다.

생성된 launchd 작업은 stdout과 stderr를 모두 보존합니다. 상주 모드에서 오너는 `$OMNITRON_HOME/execution/owner-service.log`에, 백엔드 가디언은 `$OMNITRON_HOME/execution/supervisor.log`에 기록합니다(실행 디렉터리가 재정의된 경우 설정된 실행 디렉터리 하위에 기록). 프로그래밍 방식의 유닛 렌더링에서는 별도의 `stdoutLog`를 설정할 수 있으며, 설정하지 않으면 두 스트림이 `stderrLog`를 공유합니다. 폐기(discard) 경로, 상대 경로 및 제어 문자가 포함된 경로는 거부됩니다. 생성된 systemd 유닛은 두 스트림을 명시적으로 저널로 라우팅합니다:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

이러한 네이티브 슈퍼바이저 저널은 애플리케이션 로그 아카이브 및 해당 보존 정책과 별개입니다. 호스트 저널 보존 정책이나 파일 로테이션을 별도로 적용하세요. 설치된 유닛을 편집해도 실행 중인 프로세스의 파일 디스크립터가 다시 연결되지는 않습니다. 기존 정의와 새 정의를 검토하고, 원래의 런타임 및 비공개 구성을 보존한 뒤, 제어된 오너 재시작을 예약하세요. 이 과정에서 오너의 애플리케이션들이 재시작됩니다. 백엔드만 단독으로 핸드오프하면 오너 로깅은 변경되지 않습니다. 이전 유닛에 의해 이미 폐기된 레코드는 복원할 수 없습니다.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 메서드 | 동작 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 항목을 필터링하여 반환합니다(참고: 전문 검색 필터는 `grep`이 아니라 `search`이며, `limit`/`offset`으로 페이지네이션합니다) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 마지막 `tail`개(기본값 100) 항목을 시간순으로 반환합니다 — 준실시간 테일링(tailing)을 위해 폴링하세요 |
| `getLogStats()` | 저장된 정확한 개수와 아카이브 범위를 반환합니다. 폴링용 상태 점검이 아닌 분석용 쿼리입니다 |
| `getIngestionStats()` | 캡처 기능, 영속 대기 중인 레코드/바이트, 오너 오류, 마지막으로 확인된 DB 커밋 및 마지막 쓰기 실패를 반환합니다. 폴링 비용이 저렴합니다 |

`streamLogs`는 푸시 구독이 아니라 폴링에 적합한 "최근 항목" 조회 호출입니다. `since`는 해당 타임스탬프 경계를 포함하므로 행 ID(row ID) 기준으로 중복을 제거하세요. 응답 개수는 `tail`로 제한되므로, 전체 과거 기간이나 실시간 tail 크기를 초과하는 버스트(burst)를 검사하려면 `queryLogs`를 사용하세요.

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

Console의 **Logs**와 `omnitron logs --status`는 모두 동일한 `OmnitronLogs.getIngestionStats()` 결과를 사용합니다. 로컬 실행(launch) stdout/stderr 파일도 `OmnitronLogs.readLocalLaunchLogs(...)`를 통해 읽을 수 있습니다. 이 상태는 연결된 백엔드를 설명하며, 로그 테이블에서 원격 노드를 선택한다고 해서 로컬 수집 카운터가 원격 노드의 근거로 바뀌지는 않습니다. 원격 전달 경로에 대해서는 노드 복제 진단 정보를 확인하세요.

`lastCommitAt`은 가장 최신 이벤트의 타임스탬프가 아니라 성공한 데이터베이스 커밋 시각입니다. `journal.pending`에는 전달을 기다리는 레코드가 포함되며, `journal.assembling`은 아직 병합 중인 메시지를 식별합니다. `ownerPending`은 관측된 오너 백로그(backlog)입니다. `lastError`, `ownerError` 및 저널 오류는 실패 원인을 설명하며, 사용 불가능하거나 구버전인 백엔드에서 반환되는 0 값은 정상 근거로 대체될 수 없습니다. 카운터는 현재 수집기(collector)의 수명 주기 동안의 상태를 나타낼 뿐, 과거 데이터가 유실되지 않았다는 증명은 아닙니다.

`capture: legacy-owner`는 실행 중인 오너에 영속 프로토콜이 없음을 명시적으로 의미합니다. 백엔드만 업데이트해서는 기존의 잘림 현상, 휘발성 이벤트 백로그 또는 누락된 파이프 타임스탬프를 복구할 수 없습니다. 오너를 업데이트하려면 승인된 애플리케이션 재시작이 필요합니다. 새 오너와 구형 백엔드를 함께 사용하는 방식으로 조용히 롤백하지 마세요. 모든 저널을 보존한 채 서로 일치하는 오너/백엔드 쌍을 복원해야 합니다.

레거시 오너를 교체하기 전에 정확한 오너/백엔드 릴리스 쌍, 슈퍼비전 구성, 애플리케이션 인벤토리, 재시작 구성 및 온라인 SQLite 백업을 저장하세요. 교체 후보와 롤백 대상은 동일한 의존성 클로저(dependency closure)로 준비해야 합니다. 애플리케이션을 중지하기 전에 교체 후보, 호스트의 실제 Node 실행 파일과 프리로드 인자, 그리고 데몬의 작업 디렉터리를 사용하여 격리된 프로세스에서 부트스트랩 선언을 읽어 검증하세요. 단순한 패키지 임포트 확인만으로는 자식 프로세스 로딩을 검증할 수 없습니다. 데몬이 작업 디렉터리를 변경하더라도 프레임워크 프리로드는 설치된 런타임에서 해석(resolve)되어야 하므로, 애플리케이션 정의가 참조하는 디렉터리를 보존하세요.
애플리케이션을 정상 드레인(graceful drain)하고 두 슈퍼바이저를 모두 중지한 뒤, 검토된 단일 쌍으로 오너와 백엔드를 교체하고 저장해 둔 인벤토리와 워치(watch) 상태를 복원하세요. 오너 재시작 시 기존 파이프와 워커 스레드를 이전할 수 없으므로, 일반적인 백엔드 핸드오프가 무중단으로 이루어지더라도 오너 교체에는 제어된 애플리케이션 유지보수 시간대가 필요합니다.

CLI와 Console이 영속 캡처를 보고하고, 데이터베이스에 확인된 커밋이 있으며, 오너/저널 오류가 없고, 대기 중인 레코드가 모두 확인(acknowledge)된 후에만 전환을 승인하세요. 애플리케이션 상태, RPC/복제 진행 상황 및 불변 실험 식별자는 별도의 점검 항목으로 검증해야 합니다. 프로세스가 실행 중이라는 사실만으로는 충분하지 않습니다. 롤백 시에는 현재의 모든 데이터와 전달 저널을 유지한 채 저장된 릴리스 쌍과 슈퍼비전 구성을 복원하세요. 최신 쓰기 내역 위에 이전 데이터베이스 스냅샷을 덮어쓰지 마세요. 원래의 캡처 근거가 없는 과거 레코드는 업그레이드 후에도 해당 한계가 그대로 유지되며, 라벨을 다시 지정한다고 해서 원래 타임스탬프를 복원할 수는 없습니다.


간략한 로그 행에는 이벤트 시각이 표시되며, 확장된 메타데이터에는 캡처 ID, 프로세스, 스트림, 시퀀스, 전체 타임스탬프 및 시간 기준(time basis)이 포함됩니다. CLI JSON에도 동일한 메타데이터가 포함됩니다. `LogEntryDto.timestamp`는 호환성을 위해 에포크 밀리초(epoch milliseconds)로 유지되므로, 원래의 소수점 이하 정밀도를 확인하려면 메타데이터를 사용하세요.

## 메트릭 {#metrics}

### 흐름 {#flow}

데몬은 Titan을 통해 프로세스 관측 데이터를 수집합니다. 워커 샘플은 단일 SQLite 트랜잭션으로 로컬 이력과 복제 아웃박스(outbox)에 함께 기록됩니다. 컨트롤러는 대기 중인 항목을 가져와 결과 이력을 PostgreSQL에 씁니다. CLI와 Console은 동일한 스토리지 진단을 읽습니다. [메트릭 데이터 흐름](./architecture.md#data-flow--metrics-aggregation)을 참고하세요.

### 메트릭 영속성과 커밋 확인 {#metric-persistence-and-confirmation}

데몬의 메트릭 이력은 Titan의 SQL 어댑터를 사용합니다. 마스터에서는 PostgreSQL을,
업데이트된 슬레이브 데몬에서는 SQLite를 사용합니다. Console 이력 쿼리, CLI 진단,
`metrics-storage` 상태 표시기는 모두 동일한 저장소를 참조합니다. 별도의 쓰기 전용
메트릭 테이블은 유지하지 않습니다.

- 로컬 수집 호출은 측정값을 큐에 추가합니다. `flush()`는 선택된 스토리지가
  큐에 있는 쓰기를 완료했음을 확인하며, `recordDurable()`은 영구 커밋
  영수증(commit receipt)을 반환하거나 거부(reject)합니다.
- 슬레이브는 각 메트릭과 해당 복제 아웃박스 항목을 원자적으로 커밋합니다.
  대기 큐는 데몬 교체 및 데이터베이스 재연결 후에도 유지됩니다.
- 마스터는 수신한 메트릭과 `sync_ingested` 결과를 원자적으로 커밋합니다.
  응답이 누락되면 동일한 소스 항목이 대기 상태로 남으며, 재전송(replay) 시
  메트릭을 중복 기록하지 않고 기존 결과를 반환합니다.
- 원본 샘플 타임스탬프와 소스 노드 레이블은 전송 후에도 유지됩니다. 라이브
  Prometheus 레지스트리는 커밋 이후에 업데이트되며 이력 데이터베이스가 아닙니다.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

첫 번째 명령에는 `storage.status`와 Console Metrics 페이지에 표시되는 것과
동일한 요약/세부 정보가 포함됩니다. CLI와 Console 모두
`@omnitron-dev/omnitron/metrics-storage-reading`의 `metricsStorageReading(status, now?)`를
통해 `MetricsStorageStatus`를 해석하여 `{ severity, summary, detail }`를 반환합니다.
이 함수는 영구(persistent), 휘발성(volatile), 알 수 없음(unknown) 스토리지,
큐에 대기 중인 샘플/바이트, 완료된 쓰기, 오류, 보존 실패(지연된 PostgreSQL
vacuum/WAL/시간 예산 패스 포함) 및 알려진 손실을 구분합니다. 수집/쓰기 카운터는
확인된 재시도를 포함하여 현재 MetricsService 인스턴스를 설명합니다. 가져온
이력과 수신된 복제 커밋에는 각자의 증빙(evidence)이 있으며, 복제 영수증
카운터는 디스크에 추적 에포크(tracking epoch)를 유지합니다. 성공한 RPC 호출이나
빈 큐가 데이터베이스 커밋 확인을 대체하지는 않습니다.

마이그레이션 `015_persistent_metrics`는 Omnitron의 기존 Kysera 기반 마이그레이션
라이프사이클을 통해 Titan의 `metrics_samples` 테이블과 인덱스를 생성합니다.
상주 백엔드(resident backend)의 경우 핸드오프 전에 검토된 추가(additive) 스키마
전환을 준비 및 적용하고, 정확한 롤백 런타임과 영수증을 보관하세요. 백엔드를
롤백하기 위해 down 마이그레이션을 실행하지 마세요. 슬레이브 업데이트는 로컬
SQLite 스키마 초기화 도구를 사용합니다. 애플리케이션에는 직접적인 Kysera 의존성이
필요하지 않습니다.

검증되지 않은 이전 영수증은 이력 증빙(historical evidence)으로 보관됩니다.
업그레이드만으로 이를 인증할 수는 없습니다. `omnitron --json node reconcile <node>`는
보관된 메트릭 페이로드를 데이터베이스와 비교하며, `--restore`는 누락된 샘플을
명시적으로 복구하고 새로운 커밋 증명을 기록합니다. 원본 클레임은 변경되지 않고
유지됩니다. Console과 CLI는 이후의 검증/복구 결과를 별도로 표시합니다. 자세한
내용은 [조정(reconciliation) 제한 사항 및 복구](./cluster.md#reconcile-historical-metric-receipts)를
참고하세요. 마스터 업데이트는 새로운 전송에 대한 확인을 즉시 개선하지만, 소스
폴링 프로듀서는 해당 백엔드가 업데이트된 후에야 원자적 아웃박스로 전환됩니다.

일반 수집 버퍼는 커밋 전까지 크기가 제한된 휘발성 상태입니다. 기본값은
50,000개 샘플 / 16 MiB이며, 오버플로는 보고되지만 영속화된 것으로 승인되지
않습니다. 차트 이력은 Titan의 보존 정책에 전달되는 `monitoring.metrics.historyMaxAge`(기본값
`7d`)를 사용합니다. 예를 들어 `historyMaxAge: '24h'`는 하루 동안 유지합니다.
레거시 숫자형 `monitoring.metrics.retention` 필드는 SQL 이력을 제어하지 않습니다.
차트 이력 정리(pruning)와 전달 완료된 복제 항목 정리는 별개의 작업입니다.
영구(durable) 호출, 데이터베이스 설정, 쿼리 예산 및 선택적 스토리지 어댑터에
대해서는 [Titan 메트릭 계약](../titan/modules/metrics.mdx)을 참고하세요.

### 프로듀서 측 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`는 다음을 수행하는
데몬 내부 브리지입니다:

- 데몬 서비스들이 공유하는 `MetricsService`를 호스팅합니다.
- 앱 측 메트릭과 동일한 주기로 데몬 내부 메트릭(RPC 호출 수, 앱 감독
  이벤트, 인프라 리컨실러 결과)을 스토리지에 푸시합니다.
- 앱별 시리즈와 함께 데몬 수준의 `omnitron_*` 시리즈를 생성합니다.

### 애플리케이션 메트릭과 워커 복제 {#application-metrics-and-worker-replication}

애플리케이션별 계측기(instrument)를 사용하려면 `TitanMetricsModule`을 가져오세요. 인메모리 애플리케이션 레지스트리는 해당 프로세스 내에 샘플을 보관합니다. 애플리케이션에 자체 보관 이력이 필요한 경우 영구 스토리지 어댑터를 구성하세요. 샘플 기록, 쿼리 및 플러시 방법은 [Titan 메트릭 가이드](../titan/modules/metrics.mdx)에서 다룹니다.

데몬은 자신이 감독하는 프로세스를 샘플링합니다. 워커는 단일 SQLite 트랜잭션으로 샘플과 복제 항목을 씁니다. 컨트롤러는 인증된 메시(mesh)를 통해 항목을 가져와 전달 증빙을 커밋하고 소스에 확인 응답(acknowledge)을 보냅니다. 영속성과 복제 백로그를 검사하려면 `omnitron --json metrics`와 노드 진단을 사용하세요. 이전 버전의 소스는 증빙 커버리지가 다를 수 있습니다.

### 읽기 측 — `OmnitronMetrics` (`titan-metrics` 제공) {#read-side--omnitronmetrics-from-titan-metrics}

데몬은 Titan의 메트릭 서비스 위에 역할 기반 보호가 적용된
`OmnitronMetricsRpcService` 파사드(facade)를 등록합니다. 웹 앱과 CLI는 동일한 계약을 사용합니다.

`getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` 및 제한된
유지보수 작업을 포함한 전체 API는 [titan-metrics 문서](../titan/modules/metrics.mdx)를
참고하세요.

### Prometheus 스크랩 엔드포인트 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`는 RPC 표면과
*나란히* 작은 독립형 HTTP 서버를 실행하여 기존 Prometheus가 데몬을
직접 스크랩할 수 있도록 합니다:

- `GET /metrics` → text/plain Prometheus 노출 형식
  (앱별 게이지를 새로 고친 후 `metrics.getPrometheusText()` 호출).
- `GET /healthz` (및 `/health`) → 활성 상태 프로브(liveness probe)를 위한 `ok`.
- 그 외 모든 경로 → 404; GET 외 메서드 → 405.

포트 기본값은 `httpPort + 3`(약 `9803`)이며, 집계 카운터가 네트워크 전체에
노출되지 않도록 **기본적으로 `127.0.0.1`에 바인딩**됩니다. 원격에서
스크랩하려면 `0.0.0.0`에 바인딩**하고** 베어러 토큰(`authToken`)을
설정하세요. 그러면 `/metrics`는 `Authorization: Bearer <token>`(상수 시간
비교)을 요구하며, `/healthz`는 공개 상태로 유지됩니다. 토큰 없이 비루프백
주소에 바인딩하면 강한 경고 로그가 남습니다.

따라서 "별도의 Prometheus를 배포할 필요가 없다"는 기본 원칙은 여전히 유효하지만,
Prometheus를 *실제로* 운영하는 경우 RPC 읽기 경로 대신 이 엔드포인트를
대상으로 지정하면 됩니다.

### 집계 메트릭 — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})`는 다음을 반환합니다:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

이는 대시보드의 개요 타일에서 사용하는 표준 "전체 리소스 사용 현황" 스냅샷입니다.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

시계열 쿼리(`OmnitronMetrics.querySeries`)의 경우 웹 앱을 사용하세요.
`OmnitronMetrics`는 데몬이 호스팅하는 서비스이므로(관리되는 앱 내부에서
실행 중인 서비스를 대상으로 하는) `omnitron exec`를 통해서는 접근할 수 없습니다.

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

| 메서드 | 효과 |
| ------ | ------ |
| `ingestSpan(span)` | 스팬 1개 푸시 |
| `ingestBatch({spans})` | 여러 스팬 푸시 |
| `getTrace({traceId})` | 단일 트레이스 조회(포함된 모든 스팬) |
| `queryTraces(filter)` | 서비스 / 작업 / 지속 시간 / 태그 / 시간별 필터링 |
| `getServiceMap()` | 파생된 `service_a → service_b` 호출 그래프 |

스토리지는 인메모리 링 버퍼가 아니라 **Postgres 기반**입니다.
`TraceCollectorService`가 스팬을 쓰기 버퍼에 모았다가(버퍼가 500개 스팬에
도달하거나 5초마다 `OmnitronDatabase`로 플러시), `getTrace` /
`queryTraces` / `getServiceMap`이 해당 테이블에 대해 SQL 쿼리를 실행합니다.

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

전용 `omnitron traces` 명령은 없습니다. `OmnitronTraces`는 데몬이 호스팅하는
RPC 서비스이고, `omnitron exec`는(앱 이름으로 라우팅되므로) *관리되는 앱 내부*의
서비스에만 도달할 수 있기 때문에 트레이스 API는 CLI가 아니라 웹 앱의
`/traces` 페이지에서 사용됩니다.

## 운영 장애 {#operational-failures}

[진단 가이드](./diagnostics.md)에서는 장애 캡처, CLI 및 Console에서의 복구
상태, 그리고 Titan 알림을 통한 선택적 전달에 대해 설명합니다. 런타임 표시기는
앱 프로세스 및 인프라 상태와 독립적으로 해결되지 않은 데몬 장애를 보고합니다.

### 알림 규칙 문법 및 검증 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

데몬 평가기, Console 규칙 폼, `omnitron doctor`는 의존성이 없는 단일 모듈
`@omnitron-dev/omnitron/alerts`를 공유하므로, 평가기가 파싱할 수 없는
규칙이 조용히 정상(green) 상태로 남아 있지 않고 생성 전에 거부됩니다.

허용되는 5가지 표현식 형식(`ALERT_EXPRESSION_FORMS`, `ALERT_EXPRESSION_HELP`에
요약됨)은 다음과 같습니다:

| 표현식 형식 | 규칙 유형 (`alertRuleTypeOf`) | 의미 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (또는 `==`) | `'health'` | 애플리케이션 프로세스 상태 확인 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 또는 메모리 임계값 (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (또는 `==`) | `'health'` | 인프라 컨테이너 상태 확인 |
| `host.disk.free <op> <bytes>` | `'metric'` | 사용 가능한 호스트 파일 시스템 바이트 (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe 스토리지 성능 저하(degradation) |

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

패치 업데이트(`OmnitronAlerts.updateRule`)를 검증할 때는 `readAlertRuleFields(input, true)`에
`partial = true`를 전달하여 생략된 필드가 누락된 상태로 유지되도록 하세요.
`@omnitron-dev/omnitron/alerts`는 데몬과 Console 전반의 알림 목록 쿼리에서
공유하는 제한값인 `ALERT_QUERY_LIMIT`도 내보냅니다. 규칙 업데이트와 삭제는
동시 편집을 방지하기 위해 선택적 `expectedRevision`(`AlertRuleTarget`)을 받으며,
`getActiveAlerts({ inboxFor })`와 `markNotificationsRead({ inboxFor, ids })`는
비공개 읽음 확인(read receipt)을 동기화합니다.

### 감사 행 결과 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit`와 Console Audit 뷰는 Node 의존성 없이 감사된 작업의 종료
상태를 분류하기 위해 `@omnitron-dev/omnitron/audit-outcome`을 공유합니다:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`는 `details.outcome`(`'ok' | 'partial' | 'failed'`)을 읽거나,
`action`이 `.failed`로 끝날 경우 `'failed'`로 폴백합니다(둘 다 기록되지 않은
경우 `null` 반환). `outcomeReason`은 `'partial'` 행에서 `details.notUp`을,
`'failed'` 행에서 `details.error` / `details.message`를 원본 키와 함께
추출하므로, 호출자가 나머지 상세 필드에서 해당 값을 중복 표시하지 않도록 합니다.

### 단일 노드에서 알림 전달 확인 {#alert-drill}

컨트롤러가 원격 워커의 심각(critical) 인시던트를 표시할 수 있을까요? 관리자는
등록된 메시를 통해 **TEST**로 표시된 인시던트를 전송할 수 있습니다. 이는
Alerts 이력에 실제 이벤트를 기록합니다. 등록된 원격 노드 하나를 선택하고
전체 ID를 사용하세요.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 관측 내용 | 확인되는 사항 |
| --- | --- |
| 발급된 티켓과 이벤트 ID | 워커가 테스트를 큐에 추가했습니다. 전달은 아직 대기 중입니다. |
| 확인된 증빙(evidence) | 컨트롤러가 해당 이벤트에 대해 보관된 영수증을 검증했습니다. |
| 일치하는 해결됨(resolved) 이력 항목 | 원래 발생 시간 및 해결 시간과 함께 해당 노드의 최근 Alerts에 테스트가 표시됩니다. |

CLI는 세 단계를 모두 확인합니다. 시간 초과가 발생하면 반환된 티켓과 모든
증빙을 보관하세요. 다른 훈련(drill)을 실행하기 전에
`OmnitronNodes.inspectAlertDrill`로 해당 티켓을 검사하세요. 새 명령을 실행하면
또 다른 인시던트가 생성됩니다. 이 결과는 컨트롤러의 Alerts 이력을 다루므로,
외부 알림 채널은 별도로 확인하세요.

유휴 상태의 데몬이 있는 유지보수 기간에만 `--reconnect`를 추가하세요. 이 옵션은
전달 전에 선택한 노드의 관리 링크를 다시 연결합니다.

## 상태 점검 {#health}

두 가지 수준으로 나뉩니다. **앱/인프라 상태**(`OmnitronHealth`를 통한 온디맨드 프로브)와 **노드 상태**(머신 간 가용성)입니다. 그 위에는 데몬 자체의 `/health` 요약을 위해 실시간 상태를 집계하는 **titan-health 지표(indicators)**가 있습니다.

### `OmnitronHealth` — 능동 프로빙 {#omnitronhealth--active-probing}

`HealthCheckService`(`apps/omnitron/src/services/health-check.service.ts`, `OmnitronHealth`로 노출됨)는 오케스트레이터의 애플리케이션 상태와 능동 HTTP/TCP 프로브를 결합합니다. CLI, Console 및 에이전트 도구는 이 공유 서비스를 읽습니다.

- **애플리케이션 상태** — 감독되는 워커가 반환하는 도메인 점검 결과입니다. 프로세스가 온라인 상태여도 실패한 점검이나 실패한 RPC는 계속 표시됩니다.
- **선언된 준비 상태(Readiness)** — 애플리케이션에서 준비 상태 측정 구성을 제공하면 기본 가정된 HTTP 엔드포인트를 대체합니다.
- **HTTP** — 애플리케이션의 게시된 포트에서 GET `/health`를 요청하며, HTTP 200 응답을 기대합니다.
- **TCP** — 선언된 인프라 서비스의 게시된 포트에 연결합니다.
- **프로세스 활성 상태(Liveness)** — 별도로 보고되며, 실패한 점검 결과를 덮어쓰지 않습니다.

상태 점검 훅은 `{ status, checks: [{ name, status, message }] }`를 반환해야 합니다. 커스텀 `details` 필드는 이 계약에 포함되지 않으므로, 조치 가능한 사유는 점검 항목의 `message`에 작성하세요. 저하됨(degraded) 또는 비정상(unhealthy) 판정만 반환하는 훅이라도 전체 집계 보고서는 실패로 처리됩니다. `omnitron --json health-check [app]`은 동일한 점검 결과를 반환하며, 보고서가 비정상 또는 저하됨 상태일 경우 0이 아닌 종료 코드를 반환합니다.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts`는 titan-health 지표(이름 `'apps'`)이며, 네트워크 프로버가 **아닙니다**. `orchestrator.list()`를 읽어 *프로세스 상태*에 따라 등급을 매깁니다. 관리되는 모든 앱이 온라인이면 `healthy`, 일부가 중단되었거나 오류 상태면 `degraded`, `critical` 앱이 다운되었으면 `unhealthy`로 판정합니다. 이는 위의 앱별 HTTP/TCP 프로브 경로가 아니라 데몬의 집계된 `/health` 요약에 데이터를 제공합니다.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts`는 이에 대응하는 인프라 지표(이름 `'docker'`)입니다. `InfrastructureService.getState()`를 읽어 관리되는 각 컨테이너가 보고한 `status` / `health`를 집계합니다. 직접 Docker 헬스체크를 실행하거나 TCP 프로브로 폴백하지 않고, 인프라 서비스에 캐시된 상태를 보고합니다.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 메서드 | 동작 |
| ------ | ------ |
| `checkApp({appName, port?})` | 단일 앱 온디맨드 프로브 |
| `checkApps()` | 모든 앱 프로브 |
| `checkInfrastructure()` | 모든 인프라 컨테이너 프로브 |
| `checkAll()` | 전체 플랫폼 상태 보고서 |

### `OmnitronNodes` 상태 (머신 간) {#omnitronnodes-health-cross-machine}

플릿 노드(`OmnitronNodes`에 등록됨)의 경우 **health-monitor**가 별도로 실행됩니다.

| 매개변수 | 기본값 |
| --------- | ------- |
| `intervalMs` | `60_000` (분당 1회) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (가동 시간 막대 세그먼트당 24시간) |

노드별 기록은 90일간 저장되며 웹 앱에서 녹색/노란색/빨간색 **가동 시간 막대(uptime bars)**로 표시됩니다.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 종합 — 데몬이 저장하는 데이터 {#putting-it-together--what-the-daemon-stores}

기본 저장소 디렉터리는 `~/.omnitron/`이며, `OMNITRON_HOME` 및 명시적 저장소 설정으로 위치를 변경할 수 있습니다. 주요 파일은 아래와 같습니다. 애플리케이션 이름과 로테이션된 아카이브 이름은 등록된 스택과 보존 설정에 따라 달라집니다.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 로컬 레지스트리, 암호화된 시크릿 볼트(`state_kv`), 실행 의도 및 상태
  - `application-logs.sqlite` — 내구성 있는 애플리케이션 출력 저널
  - `backend-logs.sqlite` — 내구성 있는 백엔드 출력 저널
- `logs/`
  - `omnitron.log` — 백엔드 로그
  - `omnitron.error.log` — 백엔드 오류
  - `api/` — 독립 실행형 애플리케이션 예시
    - `app.log` — 통합 애플리케이션 출력
    - `error.log` — 오류 출력
    - `app.log.1.gz` — 보존된 아카이브 예시
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 프로젝트 애플리케이션 로그 및 로테이션된 아카이브
- `execution/` — 상주 오너 및 가디언 저널
- `secrets.enc` — 레거시 일회성 가져오기 파일(`daemon-state.db`로 마이그레이션되며 첫 로드 시 연결 해제됨)
:::

컨트롤러 로그, 메트릭 및 트레이스는 구성된 데이터베이스에 영구 저장됩니다. 워커 기록과 대기 중인 복제는 로컬 SQLite 스토리지를 사용합니다. 이러한 쿼리 저장소는 내부 전송 저널과 구분되며, 커밋 및 확인(acknowledgment) 시맨틱은 위의 파이프라인 설명을 참고하세요.

## 보존 정책 {#retention}

| 신호 | 보존 기본값 |
| ------ | ----------------- |
| 로그 파일 | 스트림당 `logging.maxFiles` × `logging.maxSize` |
| 로그 데이터베이스 | `logging.databaseRetentionDays` (기본값 14일; 0 이하의 값은 정리를 비활성화함) |
| 미확인 로그 | 두 대상이 모두 확인할 때까지 로컬 저널에 보존되며, 파일/데이터베이스 보존 정책에 의해 제거되지 않음 |
| Omnitron 메트릭 기록 | `monitoring.metrics.historyMaxAge` (기본값 `7d`, 매시간 정리) |
| 독립 실행형 Titan 메트릭 기록 | `retention.maxAge` (기본값 `7d`) |
| 트레이스 (쓰기 버퍼) | 스팬 500개마다 또는 5초마다 Postgres로 플러시됨 |
| 트레이스 (영구 저장) | Postgres (`OmnitronDatabase`) — DB 계층에서 정리/보존 |
| 상태 기록 | `healthMonitor.retentionDays` (기본값 90일) |
| 알림 이벤트 | `OmnitronAlerts` 규칙별 보존 설정에 따름 |

스토리지 예산에 맞게 보존 기간을 조정하세요. 기본값은 중소규모 플릿에 적합하도록 설정되어 있습니다.

## 앱에서 텔레메트리 연결하기 {#wiring-telemetry-from-your-apps}

감독되는 애플리케이션의 stdout과 stderr은 이미 오너 로그 캡처로 전달됩니다. 애플리케이션별 메트릭을 추가하려면 메트릭 모듈을 등록하고 필요한 보존 기간에 따라 스토리지를 선택하세요. 이 예시는 프로세스 로컬 레지스트리를 사용합니다.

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

데몬 프로세스 메트릭과 복제는 해당 레지스트리와 독립적으로 동작합니다. 앱별 준비 상태 점검을 구성하려면 [Titan health](../titan/modules/health.mdx)를 참고하세요.

## 안티패턴 {#anti-patterns}

- **높은 카디널리티의 메트릭 레이블.** `userId`를 레이블로 사용하면 시계열 수가 사용자 수만큼 곱해집니다. 엔티티별 ID 대신 버킷이나 티어를 사용하세요.
- **파일 tail을 영구 저장 영수증으로 취급하기.** `--file`은 필터와 오프라인 복구를 지원하지만, 제한된 tail 출력만으로는 데이터베이스 전송이나 전체 기록 범위를 증명할 수 없습니다. `logs --status`와 요청한 기록 시간 창을 확인하세요.
- **영구 메트릭 저장소에 보존 정책을 설정하지 않기.** 디스크가 가득 차고 쿼리가 느려집니다. 기본값인 `'7d'`가 합리적입니다.
- **모든 스팬을 100% 샘플링으로 트레이싱하기.** 데이터 양으로 인해 데몬이 마비될 수 있습니다. 프로듀서 측에서 헤드 샘플링(head sampling)을 사용하세요(`titan-tracing`에 내장 샘플러가 있습니다).
- **매 프로브마다 데이터베이스와 통신하는 커스텀 HTTP 상태 엔드포인트.** 상태 프로브는 15초마다 실행되므로 불필요한 쿼리가 대량으로 발생합니다. 캐시된 상태 요약을 사용하세요.
- **`getMetrics()`를 고빈도 호출로 사용하기.** 이 메서드는 모든 앱에 걸쳐 데이터를 집계합니다. 앱별 실시간 데이터가 필요하다면 적절한 필터와 함께 `OmnitronMetrics.querySeries`를 조회하세요.

## 제한된 쿼리와 에이전트 근거 {#bounded-queries-and-agent-evidence}

로그 필터는 SQL을 생성하기 전에 컬렉터에서 검증되므로 CLI, Console 및 RPC 소비자가 동일한 제한을 공유합니다. 즉 `limit` 1–1000, 최근 `tail` 1–10000, `offset` 0–100000, 유효한 로그 수준/타임스탬프, 정렬된 시간 범위 및 길이가 제한된 문자열/레이블을 따릅니다. 이러한 입력 제한 자체가 데이터베이스 실행 제한 시간을 강제하지는 않습니다. 깊은 오프셋 페이지네이션보다는 좁은 애플리케이션 범위와 시간 창을 지정하는 것이 좋습니다.

MCP 모니터링 리더도 동일한 서비스를 재사용합니다.

| 도구 | 조회 범위 및 예산 |
| --- | --- |
| `monitoring.snapshot` | 메트릭 스냅샷, 알림 요약, 로그 수집 카운터를 병렬로 조회하며, 아카이브 수나 능동 상태 프로브는 포함하지 않음 |
| `metrics.series` | 명시된 1–8개 애플리케이션 및 메트릭 이름, 최대 24시간의 양수 시간 창, 1m/5m/15m/1h 집계, 최대 1000개 데이터 포인트 요청 |
| `alerts.active` | 발동 중인 알림 최대 100개 조회; 알림을 확인(acknowledge)하거나 무음(silence) 처리하지 않음 |

각 소스는 수집 시각 및 소요 시간과 함께 `available`, `unavailable` 또는 `limited` 상태를 보고합니다. 실패하거나 크기를 초과한 소스가 있으면 통합 응답은 `partial`이 됩니다. 각 소스에는 64 KiB 응답 예산과 5초의 진단 제한 시간이 적용되며, RPC 취소는 여전히 하위 전송 계층이 담당합니다. 크기를 초과한 소스는 완전한 부분 집합인 것처럼 제시되지 않고, 범위를 좁히라는 요청과 함께 보류됩니다.

수집 시각은 이벤트 시각이나 최신성의 근거가 **아닙니다**. 소스 타임스탬프와 수집 손실 여부를 확인하세요. 데몬 시작 이후 누락된 레코드가 0건이라는 사실이 이전 데이터가 전혀 손실되지 않았음을 증명하지는 않습니다. 영구 저장된 알림 요약이 해당 평가기(evaluator)가 현재 연결되어 있음을 보장하지도 않습니다. 샘플링된 개수는 정확한 전체 모집단 합계로 제시해서는 안 됩니다.

이 도구들은 현재 로컬 관리자용 MCP 연결을 통해 실행됩니다. 위임된 에이전트 범위, 제한된 데이터베이스 쿼리 비용, 재개 가능한 구독 또는 보장된 근거 보존 기능은 제공하지 않습니다. 이러한 차기 계약과 실패 테스트는 [에이전트 모니터링 설계](./agents.md#monitoring-as-evidence)에 명시되어 있습니다.

로그 메시지, 트레이스 및 도구 출력은 신뢰할 수 없는 데이터로 취급하세요. 포함된 지시 사항만으로는 인프라 변경을 승인할 수 없습니다. 읽기 권한이 있다고 해서 인시던트 확인, 규칙 무음 처리 또는 복구 작업 실행 권한까지 부여되는 것은 아닙니다.

### 영수증 이전의 기록 감사 {#auditing-history-before-receipts}

현재 복제 상태와 과거 기록의 완전성은 별개의 지표입니다. 전송 증빙 이전의 데이터에 대해서는 [보존 기록 복구 절차](./cluster.md#history-before-delivery-receipts)를 사용하세요. CLI와 Console의 노드 진단은 동일한 소스 범위, 검증 시각, 복원 건수 및 미해결 공백을 제공합니다. 과거 기록 가져오기는 현재 게이지를 업데이트하지 않습니다. 보존 기간을 의도적으로 벗어난 레코드는 보존된 소스 아카이브에서 계속 식별할 수 있으며, 전송 실패로 보고되지 않습니다.

이후 복구 작업은 첫 번째 감사를 그대로 유지하고 새로 커밋된 증명을 정확한 공백 지문(gap fingerprint)에 연결합니다. 진단은 해결된 항목과 여전히 알 수 없는 기록을 구분합니다. 이벤트를 집계하기 전에 반복되는 스택 프레임을 오류 보고서로 그룹화하세요. 일반 스택 트레이스나 시각만 표기된 헤더만으로는 감사 시각으로부터 발생 날짜를 특정할 수 없습니다. 인접한 절대 타임스탬프로 맥락을 파악할 수는 있지만, 그 자체만으로 정확한 이벤트 시각을 제공하지는 않습니다.

## 참고 자료 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 프로듀서 측 세부 사항
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 오프라인 프로듀서를 위한 저장 후 전달(store-and-forward)
- [`titan-health`](../titan/modules/health.mdx) — 지표 프레임워크
- [서비스 레퍼런스](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [아키텍처](./architecture.md) — 이 파이프라인들이 위치하는 구조
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
