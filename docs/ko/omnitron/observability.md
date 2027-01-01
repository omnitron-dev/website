---
sidebar_position: 10
id: "ko/omnitron/observability"
slug: "/ko/docs/omnitron/observability"
title: "관측 가능성"
description: "Omnitron에서 로그, 메트릭, 트레이스 및 상태 신호가 흐르는 방식을 설명합니다."
locale: "ko"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# 관측 가능성 {#observability}

관리 대상(supervised) 애플리케이션은 Titan 및 Omnitron을 통해 로그, 메트릭, 트레이스 및 상태 신호를 방출할 수 있습니다. 사용 가능한 신호는 애플리케이션 모듈, 계측(instrumentation) 및 구성된 스토리지에 따라 달라집니다. 데몬이 실행 중이라고 해서 계측이 완전히 갖추어졌음을 의미하지는 않습니다. 기본 구성에는 별도의 Prometheus, Loki 또는 Tempo 배포가 필요하지 않습니다.

이 페이지에서는 문제가 발생했을 때 어떤 설정을 조정하고 어떤 스토리지를 점검해야 하는지 알 수 있도록 이러한 파이프라인의 전체 흐름(end-to-end)을 설명합니다.

`apps/omnitron/src/{observability,monitoring,services}/` 기준으로 검증되었습니다.

## 네 가지 파이프라인 {#the-four-pipelines}

| 신호 | 소유자 | 스토리지 | 노출 방식 |
| ---- | ------ | -------- | --------- |
| **로그(Logs)** | Titan PM 캡처 + `LogManager` + `LogCollectorService` | 전용 SQLite 전송 저널; 앱별 파일; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **메트릭(Metrics)** | `MetricsBridge`, Titan 스토리지 및 `OmnitronSync` | 컨트롤러의 PostgreSQL, 워커의 SQLite 히스토리 및 아웃박스 | CLI 및 Console이 `OmnitronMetrics` 쿼리 |
| **트레이스(Traces)** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), 쓰기 버퍼링 적용 | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **상태(Health)** | `OmnitronHealth` (앱/인프라 프로브) + `OmnitronNodes` 상태 모니터 (플리트) | state-store / 노드 히스토리 내 슬라이딩 윈도우(rolling window) | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## 로그 {#logs}

### 캡처, 영속성 및 재생 {#capture-persistence-and-replay}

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

Titan PM은 풀(pool)에 의해 교체된 워커를 포함하여 준비(readiness) 완료 전에 출력 캡처를 설치합니다. 하나의 UTF-8 리더가 스폰(spawn)부터 EOF까지 각 파이프를 처리합니다. 초기화에 실패한 경우에도 출력이 스토리지에 도달하기 전에 `WorkerHandle`이 존재할 필요는 없습니다. 서로 다른 프로세스 인스턴스의 stdout과 stderr은 별도로 조립됩니다. 동일한 정규(canonical) 레코드가 파일, 데이터베이스 및 복제(replication)로 전달됩니다.

로컬 전송 파일은 구성된 Omnitron 스토리지 디렉터리 아래의 `data/application-logs.sqlite` 및 `data/backend-logs.sqlite`입니다. 이 파일들은 `synchronous=FULL` 설정과 비공개(private) 권한이 적용된 SQLite WAL을 사용합니다. 대기 중인 메시지와 완료(finalized)된 레코드는 프로세스가 교체되어도 유지됩니다. 확인 응답(acknowledge)되지 않은 로그에는 가장 오래된 항목부터 제거하는(oldest-first eviction) 정책이 적용되지 않습니다. 복구 로직은 단순한 PID뿐만 아니라 작성자(writer)의 호스트 부팅 및 프로세스 시작 식별자도 확인합니다. 완료되지 않은 레코드를 주기적으로 다시 확인하므로, 핸드오프 이후 이전 백엔드가 종료되더라도 다음 재시작 때까지 해당 레코드가 방치되지 않습니다. 원래 작성자의 수명(lifetime)을 확인할 수 없는 경우 해당 바이트는 명시적인 진단 정보와 함께 대기 상태로 유지되며, 작성자가 아직 이를 조립 중일 수 있는 동안에는 완료 처리되지 않습니다. macOS에서는 모든 프로세스 리더가 부팅 세션 UUID와 UTC로 명시적으로 캡처된 생성 타임스탬프를 사용합니다. 레거시 타임스탬프는 타임존 정보를 유지하지 않았으므로, 표현 방식의 변경이나 레거시/UTC 식별자의 혼재만으로는 작성자가 종료되었음을 증명할 수 없습니다. 미완료 바이트는 네이티브 프로세스 종료나 검증된 호스트 부팅 변경이 관찰될 때까지 대기 상태로 남습니다. 캡처 프로세스가 저널에 쓸 수 없으면 파이프가 일시 중지되고 동일한 프레임을 다시 시도합니다. 스토리지 가용성을 모니터링하십시오. 역압(backpressure)으로 인해 가득 찬 파이프에 계속 쓰는 애플리케이션이 결국 차단될 수 있습니다.

데이터베이스 응답은 이를 감싸는 트랜잭션이 커밋된 후에만 확인 응답됩니다. PostgreSQL 확정을 위해서는 `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` 및 로깅되는(logged) `logs` 테이블이 필요합니다. 영구 SQLite에는 `FULL`/`EXTRA` 모드의 WAL 또는 `EXTRA` 모드의 디스크 롤백 저널이 필요합니다. 슬레이브의 로컬 행과 복제 아웃박스는 하나의 트랜잭션을 공유합니다. 재시도 시 원래 ID를 유지하며, 기존 ID 아래에 충돌하는 콘텐츠가 있는 경우 절대 덮어쓰지 않고 보존하고 보고합니다.

데이터베이스 및 아웃박스 실패는 메시지가 비어 있는 `AggregateError`의 근본 연결 실패를 포함하여 Titan의 제한된 진단 포맷터(bounded diagnostic formatter)를 사용합니다. 일반적인 자격 증명 형식은 마스킹(redact)됩니다. 확인에 실패하면 현재 드레인(drain)을 거부하고 이후 재시도를 위해 동일한 레코드를 유지하며, 소유자 확인 응답이나 종료 중에는 즉시 반복 루프를 돌지 않습니다. CLI 수집(ingestion) 상태와 Console은 동일한 읽기 경로를 사용하며 수집, 로컬 저널 및 소유자 저널 실패를 별도로 표시합니다. 구형 백엔드가 보고한 빈 오류도 여전히 실패로 처리되며, 세부 정보를 사용할 수 없다는 명시적 안내가 함께 제공됩니다.

파일 프로젝션(file projection)에는 자체적인 확인 응답 메커니즘이 있습니다. 추가(append)하기 전에 저널은 파일 식별자와 원래 오프셋을 기록합니다. 크래시 이후 일치하는 완전한 바이트는 한 번만 수락되며, 부분 추가임이 입증된 경우에는 해당 오프셋부터 다시 재생(replay)됩니다. 무관하거나 교체된 바이트는 진단을 발생시키고 그대로 유지됩니다. 로테이션과 압축은 추가 작업과 직렬화되어 실행됩니다. 파일 보존 정책은 `maxSize`/`maxFiles`에 따라 확인 응답된 과거 아카이브를 제거할 수 있지만, 대기 중인 전송 레코드는 제거하지 않습니다.

### 시간 및 멀티라인 메시지 {#time-and-multiline-messages}

- 구조화된 메시지는 전달된 타임스탬프를 유지합니다. PostgreSQL은 마이크로초 단위로 저장하며, 원래 타임스탬프는 캡처 메타데이터에도 보존됩니다. 정렬 과정에서는 소수점 이하 초(fractional seconds)를 임의로 생성하지 않습니다. 캡처 시퀀스와 안정적인 ID는 이벤트 시간과 분리되어 있습니다.
- 비구조화된 메시지는 부모 프로세스가 파이프에서 처음 읽은 시간을 가집니다. 이는 캡처 시간이며, 자식 프로세스가 해당 텍스트를 생성한 시점을 증명하는 것은 아닙니다. 레코드 세부 정보는 시간이 `reported`, `captured`, `inferred` 또는 레거시 `observed` 중 무엇인지 식별합니다.
- JSON 라인은 명시적인 경계를 정의합니다. 들여쓰기된 연속 라인과 연속적인 비구조화 stderr은 다음 구조화된 경계 또는 100ms의 유휴 시간이 발생할 때까지 프로세스/스트림별로 조립됩니다. 임의의 일반 텍스트 출력에는 범용 메시지 경계 프로토콜이 없으므로, 애플리케이션이 정의한 정확한 경계가 필요한 경우 줄바꿈으로 구분된(newline-delimited) 구조화 JSON을 사용하십시오.
- 대기 중인 멀티라인 레코드는 수락된 것으로 간주되기 전에 저널링됩니다. 소유자가 중단되더라도 해당 바이트는 복구 가능한 상태로 남습니다. 256 KiB를 초과하는 물리적 라인은 연결된 프래그먼트(linked fragments)를 사용하며, 크기가 초과된 멀티라인 레코드는 연속 참조(continuation reference)를 유지합니다. 프래그먼트 경계는 폐기되는 텍스트가 아니라 명시적인 메타데이터입니다.
- 시각만 포함된(time-of-day-only) 보기 좋은 헤더에는 날짜 추론이 필요합니다. 날짜 정보가 없는 과거 출력은 불확실한 상태로 남으며, 이 구현은 오래된 파일에 대해 타임스탬프를 소급하여 만들어내지 않습니다.

### 파일 및 시작 실패 {#files-and-startup-failures}

독립 실행형(standalone) 앱은 `logs/{app}/app.log`에 기록하고, 프로젝트 앱은 `projects/{project}/{stack}/logs/{app}/app.log`에 기록합니다. error 및 fatal 레코드는 `error.log`에도 기록됩니다. JSON 파일에는 `_omnitron` 캡처 메타데이터가 포함됩니다. 데몬은 `logs/omnitron.log`에 기록합니다. 기본값은 `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`로 유지되며, 앱별 재정의는 `observability.logging`을 사용합니다.

네이티브 진입 가드(native entry guards)는 Titan을 사용할 수 있기 전의 임포트(import) 및 초기화 단계를 다룹니다. 이들은 UTC 시간, ID, 컴포넌트 및 스택을 포함한 구조화된 실패 정보 하나를 stderr로 동기적으로 보고하고, `$OMNITRON_HOME/data/startup-failures` 아래에 비공개 소스 파일을 보존합니다. 다음으로 정상 동작하는 백엔드는 원자적 임포트 체크포인트가 있는 내구성 저널을 통해 해당 파일들을 임포트합니다. 반복된 시작에도 행이 중복되지 않습니다. 스토리지 장애가 발생하면 stderr이 여전히 최종 사용 가능한 대상으로 남을 수 있으므로 이러한 소스 파일은 증거로 보관하십시오.

인메모리 테일(in-memory tail)은 크기가 제한된 편의용 뷰입니다. 데이터베이스 히스토리, 내구성 있는 대기 중인 전송 레코드 및 로테이션된 파일은 서로 다른 보존 기간과 가용성을 가지므로, 라이브 창이 가득 찼다고 해서 다른 레코드가 존재하지 않는다는 증거가 되지는 않습니다.

`LogManager.dispose()` 중의 파일 프로젝션에는 기본 5초의 시간 예산이 있으며, `LogManagerConfig.shutdownProjectionTimeoutMs`를 통해 구성할 수 있습니다. 처리 중인 레코드는 저널이 닫히기 전에 완료되며, 예산이 만료되면 다음 레코드는 연기됩니다. 이는 멈춘(stuck) 운영 체제 I/O 호출이 아니라 백로그 드레인(backlog draining)의 상한을 제한하는 것입니다. 연기된 레코드와 추가 의도(append intent)는 SQLite에 남아 다음 시작 이후 동일한 ID와 오프셋으로 다시 재생됩니다. 동시 폐기(disposal) 호출자들은 동일한 완료를 대기합니다. 이를 통해 큰 파생 파일 백로그가 소유자의 종료 수신 확인(shutdown receipt)을 무기한 지연시키는 것을 방지하며, 기록되지 않은 레코드를 폐기하거나 확인 응답 처리하지는 않습니다. 폐기 외부에서 명시적으로 호출된 `flush()`는 여전히 파일 프로젝션을 기다립니다.

### 소유자 및 슈퍼바이저 저널 {#owner-and-supervisor-journals}

상주 실행 소유자(resident execution owner)는 백엔드가 교체되는 동안에도 워커 풀을 계속 소유합니다.
이 소유자의 구조화된 stdout에는 워커 교체 사유(`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`)와 프로세스 종료 이벤트가 포함됩니다.
stderr만 유지하면 JSON 로거가 출력한 오류를 포함해 이러한 이벤트가 유실됩니다.

생성된 launchd 작업은 stdout과 stderr를 모두 유지합니다. 상주 모드에서
소유자는 `$OMNITRON_HOME/execution/owner-service.log`에, 백엔드
가디언은 `$OMNITRON_HOME/execution/supervisor.log`(재정의된 경우 설정된
execution 디렉터리 하위)에 기록합니다. 프로그래밍 방식의 유닛 렌더링에서는 별도의
`stdoutLog`를 설정할 수 있으며, 설정하지 않으면 두 스트림 모두 `stderrLog`를 공유합니다.
폐기 대상(discarded) 경로, 상대 경로 및 제어 문자가 포함된 경로는 거부됩니다.
생성된 systemd 유닛은 두 스트림을 모두 명시적으로 저널로 라우팅합니다:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

이러한 네이티브 슈퍼바이저 저널은 애플리케이션 로그 아카이브 및
해당 보존 정책과 분리되어 있습니다. 호스트 저널 보존 정책이나 파일 로테이션을 적용하세요.
설치된 유닛을 편집하더라도 실행 중인 프로세스의 파일 디스크립터가 다시 연결되지는 않습니다.
기존 정의와 새 정의를 검토하고 원래의 런타임 및 비공개 설정을 유지한 채
제어된 소유자 재시작을 예약하세요. 이 작업은 소유자의 애플리케이션들을
재시작합니다. 백엔드만 전환(handoff)하는 경우에는 소유자 로깅이 변경되지 않습니다.
이전 유닛에 의해 이미 폐기된 레코드는 복원할 수 없습니다.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 메서드 | 동작 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 항목 필터링 및 반환 (참고: 전체 텍스트 필터는 `grep`이 아니라 `search`이며, `limit`/`offset`으로 페이지네이션합니다) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 최근 `tail`개 항목(기본값 100)을 시간순으로 반환하며, 준실시간 테일링(tailing)을 위해 폴링합니다 |
| `getLogStats()` | 정확한 저장 건수와 아카이브 범위를 반환합니다. 폴링용 헬스 체크가 아닌 분석용 쿼리입니다 |
| `getIngestionStats()` | 수집 기능, 영구 보류 중인 레코드/바이트, 소유자 오류, 마지막으로 확인된 DB 커밋 및 마지막 쓰기 실패 정보를 반환하며 폴링 비용이 낮습니다 |

`streamLogs`는 푸시 구독이 아니라 폴링에 적합한 "최근 항목" 조회 호출입니다.
`since`는 해당 타임스탬프 경계를 포함하므로 행 ID를 기준으로 중복을 제거하세요.
응답 개수는 `tail`로 제한되므로 전체 과거 구간이나 라이브 테일 크기보다 큰
버스트를 검사하려면 `queryLogs`를 사용하세요.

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

콘솔의 **Logs**와 `omnitron logs --status`는 동일한 `OmnitronLogs.getIngestionStats()` 조회 결과를 사용합니다. 로컬 실행 stdout/stderr 파일도 `OmnitronLogs.readLocalLaunchLogs(...)`를 통해 읽을 수 있습니다. 상태 정보는 연결된 백엔드를 설명하며, 로그 테이블에서 원격 노드를 선택하더라도 로컬 수집 카운터가 원격 상태의 근거가 되지는 않습니다. 원격 전달 경로에 대해서는 노드 복제 진단 정보를 확인하세요.

`lastCommitAt`은 가장 최근 이벤트의 타임스탬프가 아니라 성공한 데이터베이스 커밋 시점입니다. `journal.pending`에는 전달 대기 중인 레코드가 포함되며, `journal.assembling`은 아직 병합 중인 메시지를 나타냅니다. `ownerPending`은 관측된 소유자 백로그입니다. `lastError`, `ownerError` 및 저널 오류는 실패 원인을 설명하며, 사용할 수 없거나 구버전인 백엔드의 `0` 값을 정상 근거로 간주해서는 안 됩니다. 카운터는 현재 수집기(collector)의 수명 기간 동안의 상태를 나타낼 뿐, 과거 데이터가 유실되지 않았다는 증거가 아닙니다.

`capture: legacy-owner`는 실행 중인 소유자에 영구(durable) 프로토콜이 없음을 명시적으로 의미합니다. 백엔드만 업데이트해서는 기존의 절단(truncation), 휘발성 이벤트 백로그 또는 누락된 파이프 타임스탬프를 복구할 수 없습니다. 소유자를 업데이트하려면 승인된 애플리케이션 재시작이 필요합니다. 새 소유자에 레거시 백엔드를 조합해 암묵적인 롤백으로 사용하지 마세요. 모든 저널을 보존한 채 서로 일치하는 소유자/백엔드 쌍을 복원해야 합니다.

레거시 소유자를 교체하기 전에 정확한 소유자/백엔드 릴리스 쌍,
슈퍼비전 설정, 애플리케이션 인벤토리, 재시작 설정 및 온라인
SQLite 백업을 저장하세요. 교체 대상 후보와 롤백 버전 모두 동일한 종속성 클로저(dependency closure)로 준비하세요.
애플리케이션을 중지하기 전에 후보 버전, 호스트의 실제 Node 실행 파일과 preload 인수, 그리고
데몬의 작업 디렉터리를 사용하여 격리된 프로세스에서 부트스트랩 선언을 읽어 검증하세요.
단순 패키지 임포트 검사만으로는 자식 프로세스 로딩을 검증할 수 없습니다.
데몬이 작업 디렉터리를 변경하더라도 프레임워크 preload는 설치된 런타임에서 해석되어야 하므로
애플리케이션 정의가 참조하는 디렉터리를 그대로 유지하세요.
애플리케이션을 정상적으로 드레인(drain)하고 두 슈퍼바이저를 중지한 다음, 검토된 하나의 쌍으로
소유자와 백엔드를 교체하고 저장해 둔 인벤토리와 감시(watch) 상태를 복원하세요. 소유자
재시작은 기존 파이프와 워커 스레드를 이전할 수 없으므로, 일반적인 백엔드 전환이 무중단으로 이루어지더라도
제어된 애플리케이션 유지보수 시간대가 필요합니다.

CLI와 콘솔 모두 영구 수집(durable capture)을 보고하고, 데이터베이스에
확인된 커밋이 있으며, 소유자/저널 오류가 없고, 보류 중인 레코드가
확인(acknowledged)된 이후에만 전환을 완료로 수락하세요. 애플리케이션 상태, RPC/복제 진행 상황 및
불변 실험 식별자(immutable experiment identities)는 별도 점검 항목으로 검증해야 합니다. 프로세스가 실행 중이라는 사실만으로는 충분하지 않습니다.
롤백 시에는 현재의 모든 데이터와 전달 저널을 유지한 채 저장된 릴리스 쌍과
슈퍼비전 설정을 복원해야 하며, 최신 쓰기 위에 이전 데이터베이스 스냅샷을 덮어쓰지 마세요.
원래 수집 근거가 없는 과거 레코드는 업그레이드 후에도 그 한계를 그대로 유지하며,
라벨을 다시 붙인다고 해서 원래 타임스탬프를 복원할 수 없습니다.


축약된 로그 행에는 이벤트 시간이 표시되며, 확장된 메타데이터에는 수집 ID(capture ID), 프로세스, 스트림, 시퀀스, 전체 타임스탬프 및 시간 기준(time basis)이 포함됩니다. CLI JSON에도 동일한 메타데이터가 포함됩니다. `LogEntryDto.timestamp`는 호환성을 위해 에포크 밀리초로 유지되므로, 원래의 소수점 이하 정밀도를 확인하려면 메타데이터를 사용하세요.

## 메트릭 {#metrics}

### 흐름 {#flow}

데몬은 Titan을 통해 프로세스 관측 데이터를 수집합니다. 워커 샘플은 단일 SQLite 트랜잭션으로 로컬 히스토리와 복제 아웃박스에 기록됩니다. 컨트롤러는 대기 중인 항목을 가져와 결과 히스토리를 PostgreSQL에 저장합니다. CLI와 Console은 동일한 스토리지 진단을 읽습니다. 자세한 내용은 [메트릭 데이터 흐름](./architecture.md#data-flow--metrics-aggregation)을 참고하세요.

### 메트릭 영속성 및 커밋 확인 {#metric-persistence-and-confirmation}

데몬의 메트릭 히스토리는 Titan의 SQL 어댑터를 사용합니다. 마스터에서는 PostgreSQL을, 업데이트된 슬레이브 데몬에서는 SQLite를 사용합니다. Console 히스토리 쿼리, CLI 진단, `metrics-storage` 상태 표시기는 모두 이 동일한 저장소를 참조합니다. 별도의 쓰기 전용 메트릭 테이블은 유지하지 않습니다.

- 로컬 수집 호출은 측정값을 큐에 추가합니다. `flush()`는 선택된 스토리지가 대기 중인 쓰기를 완료했음을 확인하며, `recordDurable()`은 영구 커밋 영수증을 반환하거나 거부(reject)합니다.
- 슬레이브는 각 메트릭과 해당 복제 아웃박스 항목을 원자적으로 커밋합니다. 대기 큐는 데몬 교체 및 데이터베이스 재연결 이후에도 유지됩니다.
- 마스터는 수신한 메트릭과 `sync_ingested` 결과를 원자적으로 커밋합니다. 응답이 누락되면 동일한 소스 항목이 대기 상태로 남으며, 재전송(replay) 시 메트릭을 중복 기록하지 않고 기존 결과를 반환합니다.
- 원본 샘플 타임스탬프와 소스 노드 레이블은 전송 중에도 보존됩니다. 각 폴링 주기는 단일 프로세스 샘플러를 실행하여 동시 중복 샘플러 실행을 방지하며, 라이브 Prometheus 레지스트리는 미확인 스테이징 값이 아니라 복제를 통해 커밋된 정확한 샘플을 노출합니다(이는 히스토리 데이터베이스가 아닙니다). 쓰기 지연으로 인해 PostgreSQL 보존(retention) 정리가 연기되면, 지연된 정리는 재시도하기 전에 레플리카 커밋 사이의 로컬 라이터/백로그 유휴 구간을 탐색합니다.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

첫 번째 명령에는 `storage.status`와 Console의 Metrics 페이지에 표시되는 것과 동일한 요약/세부 정보가 포함됩니다. CLI와 Console 모두 `@omnitron-dev/omnitron/metrics-storage-reading`의 `metricsStorageReading(status, now?)`를 통해 `MetricsStorageStatus`를 해석하여 `{ severity, summary, detail }`을 반환합니다. 이 함수는 영구(persistent)·휘발성(volatile)·알 수 없는(unknown) 스토리지, 대기 중인 샘플/바이트 수, 완료된 쓰기, 오류, 보존(retention) 실패(연기된 PostgreSQL vacuum/WAL/시간 예산 패스 포함), 알려진 손실을 구분합니다. 수집/쓰기 카운터는 확인된 재시도를 포함해 현재 MetricsService 인스턴스를 설명합니다. 가져온(imported) 히스토리와 수신된 복제 커밋은 각자의 증적(evidence)을 가지며, 복제 영수증 카운터는 디스크에 추적 에포크(tracking epoch)를 유지합니다. 성공적인 RPC 호출이나 빈 큐는 데이터베이스 커밋 확인을 대체하지 않습니다.

마이그레이션 `015_persistent_metrics`는 Omnitron의 기존 Kysera 기반 마이그레이션 수명 주기를 통해 Titan의 `metrics_samples` 테이블과 인덱스를 생성합니다. 상주 백엔드(resident backend)의 경우 핸드오프 전에 검토된 추가(additive) 스키마 전환을 준비 및 적용하고, 정확한 롤백 런타임과 영수증을 보관하세요. 백엔드를 롤백할 때 다운(down) 마이그레이션을 실행하지 마세요. 슬레이브 업데이트는 로컬 SQLite 스키마 초기화 도구를 사용합니다. 애플리케이션은 Kysera에 직접 의존할 필요가 없습니다.

검증되지 않은 이전 영수증은 이력 증적으로 보관되며, 업그레이드만으로 이를 인증할 수 없습니다. `omnitron --json node reconcile <node>`는 보관된 메트릭 페이로드를 데이터베이스와 비교하며, `--restore`는 누락된 샘플을 명시적으로 복구하고 새로운 커밋 증명을 기록합니다. 기존 기록(original claims)은 변경되지 않은 상태로 유지됩니다. Console과 CLI는 이후의 검증/복구 내역을 별도로 표시합니다. 자세한 내용은 [정합성 검증 한계 및 복구](./cluster.md#reconcile-historical-metric-receipts)를 참고하세요. 마스터 업데이트는 새 전달 건에 대한 커밋 확인을 즉시 개선하지만, 소스 폴링 프로듀서는 해당 백엔드가 업데이트된 후에야 원자적 아웃박스로 전환됩니다.

일반 수집 버퍼는 커밋 전까지 크기가 제한되며 휘발성입니다. 기본값은 50,000개 샘플 / 16 MiB이며, 오버플로는 보고될 뿐 영속화된 것으로 확인 응답(ack)되지 않습니다. 차트 히스토리는 Titan의 보존 정책에 전달되는 `monitoring.metrics.historyMaxAge`(기본값 `7d`)를 사용합니다. 예를 들어 `historyMaxAge: '24h'`는 하루 동안 보관합니다. 레거시 숫자형 `monitoring.metrics.retention` 필드는 SQL 히스토리를 제어하지 않습니다. 차트 히스토리 정리(pruning)와 전달 완료된 복제 항목 정리는 별도의 작업입니다. 내구성 있는 호출, 데이터베이스 설정, 쿼리 예산 및 선택적 스토리지 어댑터에 대해서는 [Titan 메트릭 계약](../titan/modules/metrics.mdx)을 참고하세요.

### 프로듀서 측 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`는 데몬 내부 브리지로 다음 역할을 수행합니다:

- 데몬 서비스들이 공유하는 `MetricsService`를 호스팅합니다.
- 앱 측 메트릭과 동일한 주기로 데몬 내부 메트릭(RPC 호출 수, 앱 감시 이벤트, 인프라 리컨실러 결과)을 스토리지에 푸시합니다.
- 앱별 시계열과 함께 데몬 수준의 `omnitron_*` 시계열을 생성합니다.

### 애플리케이션 메트릭 및 워커 복제 {#application-metrics-and-worker-replication}

애플리케이션별 계측 도구를 사용하려면 `TitanMetricsModule`을 임포트하세요. 인메모리 애플리케이션 레지스트리는 해당 프로세스 내에 샘플을 유지합니다. 애플리케이션에 자체적인 영구 히스토리 보관이 필요한 경우 영구 스토리지 어댑터를 구성하세요. 샘플 기록, 쿼리 및 플러시에 대해서는 [Titan 메트릭 가이드](../titan/modules/metrics.mdx)에서 다룹니다.

데몬은 자신이 감시하는 프로세스를 샘플링합니다. 워커는 단일 SQLite 트랜잭션으로 샘플과 복제 항목을 기록합니다. 컨트롤러는 인증된 메시를 통해 항목을 가져오고, 전달 증적을 커밋한 뒤 소스에 확인 응답(ack)을 보냅니다. 영속성과 복제 백로그를 검사하려면 `omnitron --json metrics`와 노드 진단을 사용하세요. 구버전 소스는 증적 범위가 다를 수 있습니다.

### 읽기 측 — `OmnitronMetrics` (`titan-metrics` 제공) {#read-side--omnitronmetrics-from-titan-metrics}

데몬은 Titan의 메트릭 서비스 위에 역할로 보호되는 `OmnitronMetricsRpcService` 퍼사드를 등록합니다. 웹 앱과 CLI는 동일한 계약을 사용합니다.

`getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` 및 제한된 유지보수 작업을 포함한 전체 API는 [titan-metrics 문서](../titan/modules/metrics.mdx)를 참고하세요.

### Prometheus 스크랩 엔드포인트 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`는 RPC 표면*과 나란히* 소형 독립형 HTTP 서버를 실행하여 기존 Prometheus가 데몬을 직접 스크랩할 수 있도록 합니다:

- `GET /metrics` → text/plain 형식의 Prometheus 노출(앱별 게이지 갱신 후 `metrics.getPrometheusText()` 호출).
- `GET /healthz` (및 `/health`) → 라이브니스 프로브용 `ok` 응답.
- 그 외 경로 → 404; GET 이외의 메서드 → 405.

포트의 기본값은 `httpPort + 3`(약 `9803`)이며, 집계 카운터가 네트워크 전체에 노출되지 않도록 **기본적으로 `127.0.0.1`에 바인딩**됩니다. 원격으로 스크랩하려면 `0.0.0.0`에 바인딩**하고** 베어러 토큰(`authToken`)을 설정하세요. 그러면 `/metrics`는 `Authorization: Bearer <token>`(상수 시간 비교)을 요구하며, `/healthz`는 공개 상태로 유지됩니다. 토큰 없이 비루프백 주소에 바인딩하면 강한 경고 로그가 기록됩니다.

따라서 "별도의 Prometheus를 배포할 필요가 없다"는 기본 원칙은 여전히 유지되지만, Prometheus를 *직접* 운영하는 경우에는 RPC 읽기 경로 대신 이 엔드포인트를 지정하면 됩니다.

### 집계 메트릭 — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})`는 다음을 반환합니다:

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

이는 대시보드의 개요 타일에서 사용되는 "전체 리소스 사용 현황"의 표준 스냅샷입니다.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits`는 전체 데이터베이스의 `databaseBytes`를 계산하기 전에 릴레이션 크기(`metrics_samples`, `logs`, `sync_ingested`)와 개별 `metrics_samples` 인덱스 크기 및 스캔 횟수를 측정하므로, 전체 데이터베이스 타임아웃이 발생하더라도 테이블별 또는 인덱스별 측정값이 버려지지 않습니다.

시계열 쿼리(`OmnitronMetrics.querySeries`)에는 웹 앱을 사용하세요. `OmnitronMetrics`는 데몬에서 호스팅되는 서비스이므로 관리되는 앱 내부에서 실행 중인 서비스를 대상으로 하는 `omnitron exec`를 통해서는 접근할 수 없습니다.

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
| `ingestSpan(span)` | 단일 스팬 푸시 |
| `ingestBatch({spans})` | 다수의 스팬 푸시 |
| `getTrace({traceId})` | 단일 트레이스 조회(모든 스팬 포함) |
| `queryTraces(filter)` | 서비스 / 작업 / 지속 시간 / 태그 / 시간별 필터링 |
| `getServiceMap()` | 도출된 `service_a → service_b` 호출 그래프 |

스토리지는 인메모리 링 버퍼가 아닌 **Postgres 기반**입니다. `TraceCollectorService`는 스팬을 쓰기 버퍼링하며(버퍼가 500개 스팬에 도달하거나 5초마다 `OmnitronDatabase`로 플러시), `getTrace` / `queryTraces` / `getServiceMap`은 해당 테이블에 대해 SQL 쿼리를 실행합니다.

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

전용 `omnitron traces` 명령은 없습니다. `OmnitronTraces`는 데몬에서 호스팅되는 RPC 서비스이며, `omnitron exec`는 앱 이름을 기준으로 라우팅하므로 *관리되는 앱 내부*의 서비스에만 도달할 수 있습니다. 따라서 트레이스 API는 CLI가 아닌 웹 앱의 `/traces` 페이지에서 사용합니다.

## 운영 장애 {#operational-failures}

[진단 가이드](./diagnostics.md)에서는 장애 수집, CLI 및 Console의 복구 상태, 그리고 Titan 알림을 통한 선택적 전달에 대해 설명합니다. 런타임 표시기는 애플리케이션 프로세스 및 인프라 상태와 독립적으로 미해결 데몬 장애를 보고합니다.

### 알림 규칙 문법 및 검증 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

데몬 평가, Console 규칙 양식, `omnitron doctor`는 의존성이 없는 단일 모듈 `@omnitron-dev/omnitron/alerts`를 공유하므로, 평가기가 파싱할 수 없는 규칙은 조용히 정상 상태로 유지되지 않고 생성 전에 거부됩니다.

허용되는 다섯 가지 표현식 형식(`ALERT_EXPRESSION_FORMS`, 요약은 `ALERT_EXPRESSION_HELP`)은 다음과 같습니다.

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

패치 업데이트(`OmnitronAlerts.updateRule`)를 검증할 때는 생략된 필드가 비어 있는 상태로 유지되도록 `readAlertRuleFields(input, true)`에 `partial = true`를 전달하세요. `@omnitron-dev/omnitron/alerts`는 데몬과 Console 전반의 알림 목록 쿼리에서 공유되는 상한인 `ALERT_QUERY_LIMIT`도 내보냅니다. 규칙 업데이트 및 삭제는 동시 편집을 방지하기 위해 선택적 `expectedRevision`(`AlertRuleTarget`)을 받을 수 있으며, `getActiveAlerts({ inboxFor })`와 `markNotificationsRead({ inboxFor, ids })`는 개별 읽음 확인 상태를 동기화합니다.

### 감사 행 결과 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit`와 Console의 감사(Audit) 보기는 Node 의존성 없이 감사된 작업이 어떻게 종료되었는지 분류하기 위해 `@omnitron-dev/omnitron/audit-outcome`을 공유합니다.

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`는 `details.outcome`(`'ok' | 'partial' | 'failed'`)을 읽거나 `action`이 `.failed`로 끝날 때 `'failed'`로 폴백합니다(둘 다 기록되지 않은 경우 `null` 반환). `outcomeReason`은 `'partial'` 행의 경우 `details.notUp`을, `'failed'` 행의 경우 `details.error` / `details.message`를 원본 키와 함께 추출하므로 호출자가 나머지 세부 필드에 이를 중복 표시하지 않습니다.

### 단일 노드에서 알림 전달 확인 {#alert-drill}

컨트롤러가 원격 워커의 심각(critical) 인시던트를 표시할 수 있는지 확인하려면, 관리자는 등록된 메시(mesh)를 통해 **TEST**로 표시된 인시던트를 전송할 수 있습니다. 이 작업은 실제 이벤트를 알림(Alerts) 기록에 씁니다. 등록된 원격 노드 하나를 선택하고 전체 ID를 사용하세요.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 관찰 내용 | 확인되는 사항 |
| --- | --- |
| 발급된 티켓 및 이벤트 ID | 워커가 테스트를 대기열에 추가했습니다. 전달은 아직 대기 중입니다. |
| 확인된 증거 | 컨트롤러가 해당 이벤트에 대해 보존된 수신 확인을 검증했습니다. |
| 일치하는 해결됨(resolved) 기록 항목 | 테스트가 원래 발생 및 해결 시각과 함께 컨트롤러의 해당 노드 최근 알림에 표시됩니다. |

CLI는 세 단계를 모두 확인합니다. 시간 초과가 발생하면 반환된 티켓과 증거를 보관하세요. 다른 모의 훈련을 실행하기 전에 `OmnitronNodes.inspectAlertDrill`로 해당 티켓을 검사하세요. 새 명령을 실행하면 또 다른 인시던트가 생성됩니다. 이 결과는 컨트롤러의 알림 기록을 다룹니다. 외부 알림 채널은 별도로 확인하세요.

`--reconnect` 옵션은 유휴 데몬이 있는 유지보수 기간에만 추가하세요. 이 옵션은 전달 전에 선택한 노드의 관리 링크를 다시 연결합니다.

## 상태 {#health}

두 가지 수준으로 나뉩니다. **앱/인프라 상태**(`OmnitronHealth`를 통한 온디맨드 프로브)와 **노드 상태**(머신 간 가용성)입니다. 그 위에는 데몬 자체의 `/health` 요약을 위해 실시간 상태를 집계하는 **titan-health 표시기**가 있습니다.

### `OmnitronHealth` — 능동 프로빙 {#omnitronhealth--active-probing}

`HealthCheckService`(`apps/omnitron/src/services/health-check.service.ts`, `OmnitronHealth`로 노출됨)는 오케스트레이터의 애플리케이션 상태와 능동 HTTP/TCP 프로브를 결합합니다. CLI, Console 및 에이전트 도구는 이 공유 서비스를 읽습니다.

- **애플리케이션 상태** — 감독되는 워커가 반환하는 도메인 검사입니다. 실패한 검사나 실패한 RPC는 프로세스가 온라인 상태여도 계속 표시됩니다.
- **선언된 준비 상태(Readiness)** — 애플리케이션이 구성한 준비 상태 측정값을 제공하면 기본 가정 HTTP 엔드포인트를 대체합니다.
- **HTTP** — 애플리케이션의 게시된 포트에서 GET `/health`를 요청하며 HTTP 200을 기대합니다.
- **TCP** — 선언된 인프라 서비스의 게시된 포트에 연결합니다.
- **프로세스 활성 상태(Liveness)** — 별도로 보고되며 실패한 검사를 재정의하지 않습니다.

상태 훅은 `{ status, checks: [{ name, status, message }] }`를 반환해야 합니다. 커스텀 `details` 필드는 이 계약의 일부가 아니므로 실행 가능한 원인은 검사의 `message`에 넣으세요. `degraded` 또는 `unhealthy` 판정만 반환하는 훅도 전체 보고서를 실패로 처리하게 만듭니다. `omnitron --json health-check [app]`는 `unhealthy` 또는 `degraded` 보고서에 대해 0이 아닌 종료 코드와 함께 동일한 검사 결과를 반환합니다.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts`는 네트워크 프로버가 **아니라** titan-health 표시기(이름 `'apps'`)입니다. 이 표시기는 `orchestrator.list()`를 읽고 *프로세스 상태*에 따라 등급을 매깁니다. 관리되는 모든 앱이 온라인이면 `healthy`, 일부가 비정상 종료/오류 상태이면 `degraded`, `critical` 앱이 중단되면 `unhealthy`입니다. 이는 위의 앱별 HTTP/TCP 프로브 경로가 아니라 데몬의 집계된 `/health` 요약에 데이터를 제공합니다.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts`는 인프라 대응 구현(이름 `'docker'`)입니다. 프로젝트 관리자의 인프라 상태 컨텍스트와 연결되어 있으며, `check()`는 `listManagedContainers({ orThrow: true, consoleEvidence: true })`를 통해 Docker를 능동적으로 조회하고 Docker가 응답하지 않으면 `unhealthy`로 실패하며, 로컬 스택 의도(필수, 의도적으로 비활성, 폐기됨 또는 미해결 — [컨테이너 상태 및 스택 의도](./diagnostics.md#container-state-and-stack-intent) 참고)를 기준으로 관리되는 컨테이너를 평가합니다.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 메서드 | 동작 |
| ------ | ------ |
| `checkApp({appName, port?})` | 단일 앱 온디맨드 프로브 |
| `checkApps()` | 모든 앱 프로브 |
| `checkInfrastructure()` | 모든 인프라 컨테이너 프로브 |
| `checkAll()` | 전체 플랫폼 상태 보고서 |

### `OmnitronNodes` 상태(머신 간) {#omnitronnodes-health-cross-machine}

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
| `uptimeIntervalMs` | `86_400_000` (업타임 바 세그먼트당 24시간) |

노드별 기록은 90일 동안 저장되며 웹 앱에서 녹색/노란색/빨간색 **업타임 바**로 표시됩니다.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 종합 정리 — 데몬이 저장하는 항목 {#putting-it-together--what-the-daemon-stores}

기본 저장소 디렉터리는 `~/.omnitron/`이며, `OMNITRON_HOME`과 명시적 저장소 설정으로 위치를 변경할 수 있습니다. 주요 파일은 아래와 같습니다. 애플리케이션 이름과 순환 아카이브 이름은 등록된 스택과 보존 설정에 따라 달라집니다.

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
        - `{app}/` — 프로젝트 애플리케이션 로그 및 순환 아카이브
- `execution/` — 상주 오너 및 가디언 저널
- `secrets.enc` — 레거시 일회성 가져오기 파일(첫 로드 시 `daemon-state.db`로 마이그레이션되고 연결 해제됨)
:::

컨트롤러 로그, 메트릭 및 트레이스는 구성된 데이터베이스에 영구 저장됩니다. 워커 기록과 대기 중인 복제는 로컬 SQLite 스토리지를 사용합니다. 이러한 쿼리 저장소는 개별 전달 저널과 구분되며, 커밋 및 수신 확인 의미 체계는 위의 파이프라인 설명을 참고하세요.

## 보존 정책 {#retention}

| 신호 | 보존 기본값 |
| ------ | ----------------- |
| 로그 파일 | 스트림당 `logging.maxFiles` × `logging.maxSize` |
| 로그 데이터베이스 | `logging.databaseRetentionDays` (기본값 14일, 0 이하이면 정리 비활성화) |
| 미확인(Unacknowledged) 로그 | 두 대상이 모두 확인할 때까지 로컬 저널에 보존되며 파일/데이터베이스 보존 정책에 의해 제거되지 않음 |
| Omnitron 메트릭 기록 | `monitoring.metrics.historyMaxAge` (기본값 `7d`, 매시간 정리) |
| 독립형 Titan 메트릭 기록 | `retention.maxAge` (기본값 `7d`) |
| 트레이스(쓰기 버퍼) | 500개 스팬마다 또는 5초마다 Postgres로 플러시 |
| 트레이스(영구 저장) | Postgres (`OmnitronDatabase`) — DB 계층에서 정리/보존 |
| 상태 기록 | `healthMonitor.retentionDays` (기본값 90일) |
| 알림 이벤트 | `OmnitronAlerts` 규칙별 보존 설정에 따름 |

스토리지 예산에 맞게 보존 기간을 조정하세요. 기본값은 소규모에서 중규모 플릿에 적합합니다.

### 텔레메트리 기록 재설정 {#resetting-telemetry-history}

컨트롤러 텔레메트리 테이블이 너무 커지거나 비대해지면 `omnitron doctor`가 `public.logs`와 `public.metrics_samples` 모두에서 가장 오래된 보존 행을 확인하고 관리자에게 검토된 재설정(reset)을 안내합니다. 관리자는 [`omnitron telemetry reset`](./cli.md#telemetry-reset), Console의 [메트릭](./console.md#metrics) 및 [로그](./console.md#logs) 페이지에 있는 **Reset history** 작업, 또는 `OmnitronTelemetry` RPC 서비스(`previewReset`, `resetHistory`, `resetReceipt`)를 통해 `metrics`, `logs`, 또는 `both`를 개별적으로 지울 수 있습니다.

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

재설정은 감사 저장소가 활성화된 PostgreSQL 컨트롤러에서만 실행됩니다. 각 미리보기는 일회성이며 2분(120초) 후 만료되고, 호출자의 `userId`, `sessionId`, `scope`, 데이터베이스 시작 시간 및 대상 테이블 식별자(`ONLY public.metrics_samples`와 `ONLY public.logs` — 상속, truncate 트리거 또는 들어오는 외래 키가 없는 일반 테이블인지 검증됨)에 바인딩됩니다. 확인은 단일 트랜잭션(`lock_timeout = '1s'`, `statement_timeout = '15s'`) 내에서 실행되어 활성 관리자 세션을 다시 확인하고 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`를 실행하며 `beforeBytes` 및 `afterBytes`와 함께 `telemetry.reset` 감사 이벤트를 기록합니다.

감사 레코드, 동기화 수신 확인, 로컬 로그 파일, 백업 및 원격 데이터베이스는 그대로 유지됩니다. 실시간 수집은 계속되므로 대기 중이거나 새로 도착하는 샘플과 로그는 확인 직후 바로 나타날 수 있습니다. 확인 응답이 손실된 경우 두 번째 재설정을 실행하지 말고 동일한 범위로 `resetReceipt`(CLI의 `--receipt <uuid>` 또는 Console의 **Check audit record**)를 조회하세요.

## 앱에서 텔레메트리 연결하기 {#wiring-telemetry-from-your-apps}

감독되는 애플리케이션의 stdout과 stderr는 이미 오너 로그 수집으로 전달됩니다. 애플리케이션별 메트릭을 추가하려면 메트릭 모듈을 등록하고 필요한 보존 기간에 따라 스토리지를 선택하세요. 이 예제는 프로세스 로컬 레지스트리를 사용합니다.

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

데몬 프로세스 메트릭과 복제는 해당 레지스트리와 독립적으로 작동합니다. 앱별 준비 상태(readiness) 검사를 구성하려면 [Titan health](../titan/modules/health.mdx)를 참고하세요.

## 안티패턴 {#anti-patterns}

- **높은 카디널리티(high-cardinality) 메트릭 레이블.** `userId`를 레이블로 사용하면 시계열 개수가 사용자 수만큼 배가됩니다. 엔티티별 ID 대신 버킷이나 티어(tier)를 사용하세요.
- **파일 테일(tail)을 영속화 확인(persistence receipt)으로 간주하는 것.** `--file`은 필터와 오프라인 복구를 지원하지만, 범위가 제한된 테일 출력만으로는 데이터베이스 전달이나 전체 이력 포함 여부를 증명할 수 없습니다. `logs --status`와 요청한 이력 구간(history window)을 확인하세요.
- **영구 메트릭 저장소에 보존 기간(retention)을 설정하지 않는 것.** 디스크가 가득 차고 쿼리 속도가 느려집니다. 기본값인 `'7d'`가 합리적입니다.
- **모든 스팬(span)을 100% 샘플링으로 트레이싱하는 것.** 데이터 양이 데몬에 과부하를 줍니다. 프로듀서 측에서 헤드 샘플링(head sampling)을 사용하세요(titan-tracing에 샘플러가 내장되어 있습니다).
- **프로브마다 데이터베이스에 접속하는 커스텀 HTTP 상태 확인(health) 엔드포인트.** 헬스 프로브는 15초마다 실행되므로 불필요한 쿼리가 매우 많이 발생합니다. 캐시된 상태 요약(health summary)을 사용하세요.
- **`getMetrics()`를 고빈도 호출로 취급하는 것.** 이 메서드는 여러 앱의 데이터를 집계합니다. 앱별 실시간 데이터가 필요하다면 적절한 필터와 함께 `OmnitronMetrics.querySeries`를 쿼리하세요.

## 제한된 쿼리와 에이전트 근거 {#bounded-queries-and-agent-evidence}

로그 필터는 SQL을 구성하기 전에 컬렉터(collector)에서 검증되므로, CLI, Console 및 RPC 컨슈머가 동일한 상한을 공유합니다. 즉 `limit` 1–1000, 최근 `tail` 1–10000, `offset` 0–100000, 유효한 레벨/타임스탬프, 정렬된 시간 범위, 길이 제한이 적용된 문자열/레이블이 적용됩니다. 이러한 입력 상한이 그 자체로 데이터베이스 실행 제한 시간(deadline)을 강제하는 것은 아닙니다. 깊은 오프셋(offset) 페이지네이션보다는 좁은 애플리케이션 범위와 시간 구간을 사용하는 것이 좋습니다.

MCP 모니터링 리더(reader)는 동일한 서비스를 재사용합니다:

| 도구 | 조회 범위 및 예산 |
| --- | --- |
| `monitoring.snapshot` | 메트릭 스냅샷, 알림 요약, 로그 수집(ingestion) 카운터를 병렬로 조회합니다. 아카이브 카운트나 활성 헬스 프로브는 포함되지 않습니다 |
| `metrics.series` | 명시적인 1–8개의 애플리케이션 및 메트릭 이름, 최대 24시간의 양수 시간 구간, 1m/5m/15m/1h 집계, 최대 1000개의 요청 데이터 포인트 |
| `alerts.active` | 최대 100개의 발생 중(firing)인 알림을 조회하며, 알림을 확인(acknowledge)하거나 무음(silence) 처리하지는 않습니다 |

각 소스는 수집 시각 및 소요 시간과 함께 `available`, `unavailable` 또는 `limited` 상태를 보고합니다. 하나라도 실패하거나 크기를 초과한 소스가 있으면 결합된 응답은 `partial`이 됩니다. 각 소스에는 64 KiB의 응답 예산과 5초의 진단 제한 시간(deadline)이 적용되며, RPC 취소 제어권은 여전히 하위 전송 계층(transport)에 있습니다. 크기를 초과한 소스는 완전한 부분 집합인 것처럼 제시되지 않고, 범위를 좁혀 달라는 요청과 함께 보류됩니다.

수집 시각은 이벤트 발생 시각이 **아니며**, 데이터의 최신성을 보장하는 근거도 아닙니다. 소스 타임스탬프와 수집 손실(ingestion loss) 여부를 점검하세요. 데몬 시작 이후 유실된 레코드가 0건이라고 해서 이전 데이터가 손실된 적이 없음을 증명하지는 않습니다. 영속화된 알림 요약 역시 해당 평가기(evaluator)가 현재 연결되어 있음을 증명하지 않습니다. 샘플링된 개수를 정확한 전체 모집단 합계로 제시해서는 안 됩니다.

이 도구들은 현재 로컬 관리자 MCP 연결을 통해 실행됩니다. 위임된 에이전트 권한 범위(delegated agent scope), 제한된 데이터베이스 쿼리 비용, 재개 가능한 구독 또는 보장된 근거 보존 기능은 제공하지 않습니다. 이러한 차기 계약과 실패 테스트는 [에이전트 모니터링 설계](./agents.md#monitoring-as-evidence)에 명시되어 있습니다.

로그 메시지, 트레이스 및 도구 출력은 신뢰할 수 없는 데이터로 취급하세요. 데이터에 포함된 지시사항만으로는 인프라 변경 권한을 부여할 수 없습니다. 읽기 권한이 있다고 해서 인시던트를 확인(acknowledge)하거나, 규칙을 무음(silence) 처리하거나, 복구 작업을 실행할 권한까지 주어지는 것은 절대 아닙니다.

### 전달 확인 이전의 이력 감사 {#auditing-history-before-receipts}

현재 복제 상태와 과거 이력의 완전성은 서로 별개의 지표입니다.
전달 증거(delivery evidence) 이전 시점의 데이터에 대해서는 [보존 이력 복구 절차](./cluster.md#history-before-delivery-receipts)를 사용하세요.
CLI와 Console의 노드 진단은 동일한 소스 범위, 검증 시각, 복원 건수 및 미해결 공백(gap)을 노출합니다.
과거 이력 가져오기는 현재 게이지(gauge) 값을 갱신하지 않습니다.
보존 기간에서 의도적으로 제외된 레코드는 보존된 소스 아카이브 내에서 식별 가능한 상태로 유지되며, 전송 실패로 보고되지 않습니다.

후속 복구 작업은 첫 번째 감사 기록을 그대로 유지하고, 커밋된 새로운 증명을 정확한 공백 지문(gap fingerprint)에 연결합니다.
진단 결과에서는 해결된 항목과 아직 확인되지 않은 이력을 구분하여 표시합니다.
이벤트를 집계하기 전에 반복되는 스택 프레임을 오류 보고서로 그룹화하세요. 일반 스택 트레이스나 시각(time-of-day)만 표기된 헤더는 감사 시각만으로는 발생 날짜를 특정할 수 없습니다.
인접한 절대 타임스탬프가 맥락을 파악하는 데 도움을 줄 수는 있지만, 그 자체만으로 정확한 이벤트 시각을 제공하지는 않습니다.

## 참고 항목 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 프로듀서 측 세부 사항
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 오프라인 프로듀서를 위한 저장 후 전달(store-and-forward)
- [`titan-health`](../titan/modules/health.mdx) — 지표(indicator) 프레임워크
- [서비스 레퍼런스](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [아키텍처](./architecture.md) — 이러한 파이프라인이 위치하는 구조
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
