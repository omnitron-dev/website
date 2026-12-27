---
sidebar_position: 10
id: "ko/omnitron/observability"
slug: "/ko/docs/omnitron/observability"
title: "관측 가능성"
description: "로그, 메트릭, 트레이스 및 상태 정보가 Omnitron을 통해 흐르는 방식을 설명합니다."
locale: "ko"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# 관측 가능성 {#observability}

관리되는 애플리케이션은 Titan과 Omnitron을 통해 로그, 메트릭, 트레이스 및 상태(health) 신호를 내보낼 수 있습니다. 사용 가능한 신호는 애플리케이션 모듈, 계측(instrumentation) 및 구성된 스토리지에 따라 달라집니다. 데몬이 실행 중이라고 해서 계측이 완전히 구성되었음을 의미하지는 않습니다. 기본 구성에서는 별도의 Prometheus, Loki 또는 Tempo 배포가 필요하지 않습니다.

이 페이지에서는 문제가 발생했을 때 어떤 설정을 조정하고 어떤 스토리지를 점검해야 하는지 알 수 있도록 이러한 파이프라인의 전체 흐름을 설명합니다.

`apps/omnitron/src/{observability,monitoring,services}/`를 기준으로 검증되었습니다.

## 네 가지 파이프라인 {#the-four-pipelines}

| 신호 | 담당 주체 | 스토리지 | 노출 방식 |
| ------ | ----- | ------- | -------- |
| **로그** | Titan PM 캡처 + `LogManager` + `LogCollectorService` | 전용 SQLite 전송 저널; 앱별 파일; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **메트릭** | `MetricsBridge`, Titan 스토리지 및 `OmnitronSync` | 컨트롤러의 PostgreSQL, 워커의 SQLite 이력 및 아웃박스 | CLI 및 콘솔에서 `OmnitronMetrics` 쿼리 |
| **트레이스** | `OmnitronTraces` (`TraceCollectorService`) | Postgres(`OmnitronDatabase`), 쓰기 버퍼링 적용 | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **상태** | `OmnitronHealth` (앱/인프라 프로브) + `OmnitronNodes` 상태 모니터(플리트) | state-store / 노드 이력의 롤링 윈도우 | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## 로그 {#logs}

### 수집, 영속화 및 재생 {#capture-persistence-and-replay}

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

Titan PM은 풀에서 교체된 워커를 포함하여 준비 완료(readiness) 이전에 출력 수집을 설치합니다. 하나의 UTF-8 리더가 스폰(spawn) 시점부터 EOF까지 각 파이프를 처리합니다. 초기화가 실패하더라도 출력이 스토리지에 도달하기 전에 `WorkerHandle`이 존재할 필요는 없습니다. 서로 다른 프로세스 인스턴스의 stdout과 stderr는 별도로 조립됩니다. 동일한 정규(canonical) 레코드가 파일, 데이터베이스, 복제(replication)로 전달됩니다.

로컬 전달 파일은 구성된 Omnitron 스토리지 디렉터리 아래의 `data/application-logs.sqlite` 및 `data/backend-logs.sqlite`입니다. 이 파일들은 `synchronous=FULL` 및 비공개 권한을 적용한 SQLite WAL을 사용합니다. 대기 중인 메시지(pending messages)와 확정된(finalized) 레코드는 프로세스 교체 후에도 유지됩니다. 확인 응답(acknowledge)을 받지 못한 로그에는 가장 오래된 항목부터 삭제하는(oldest-first eviction) 정책이 적용되지 않습니다. 복구 시에는 단순히 PID뿐만 아니라 기록자(writer)의 호스트 부팅 및 프로세스 시작 식별 정보도 함께 확인합니다. 미완료 레코드를 주기적으로 다시 점검하므로, 핸드오프(handoff) 이후 이전 백엔드가 종료되더라도 다음 재시작 때까지 해당 레코드가 방치되지 않습니다. 원래 기록자의 수명(lifetime)을 검증할 수 없는 경우 해당 바이트는 명시적인 진단 정보와 함께 대기 상태로 유지되며, 기록자가 아직 이를 조립 중일 가능성이 있는 동안에는 확정되지 않습니다. macOS에서는 모든 프로세스 리더가 부팅 세션 UUID와 UTC로 명시적으로 수집된 생성 타임스탬프(birth timestamp)를 사용합니다. 레거시 타임스탬프는 시간대(timezone)를 보존하지 않았으므로, 표기 형식 변경이나 레거시/UTC 식별 정보의 혼재만으로는 기록자가 종료되었다고 입증할 수 없습니다. 네이티브 프로세스 종료나 검증된 호스트 부팅 변경이 관측될 때까지 미완료 바이트는 대기 상태로 남습니다. 수집기가 저널에 기록할 수 없으면 파이프가 일시 중지되고 동일한 프레임이 재시도됩니다. 스토리지 가용성을 모니터링하세요. 역압(backpressure)으로 인해 가득 찬 파이프에 계속 쓰는 애플리케이션이 결국 차단될 수 있습니다.

데이터베이스 응답은 이를 감싸는 트랜잭션이 커밋된 후에만 확인 응답됩니다. PostgreSQL 확인에는 `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` 및 logged `logs` 테이블이 필요합니다. 영구 SQLite는 `FULL`/`EXTRA` 모드의 WAL 또는 `EXTRA` 모드의 디스크 롤백 저널이 필요합니다. 슬레이브(slave)의 로컬 행과 복제 아웃박스(replication outbox)는 하나의 트랜잭션을 공유합니다. 재시도는 원래 ID를 유지하며, 기존 ID 아래에 충돌하는 콘텐츠가 있는 경우 덮어쓰지 않고 보존하여 보고합니다.

데이터베이스 및 아웃박스 실패는 메시지가 비어 있는 `AggregateError`의 근본 연결 실패를 포함하여 Titan의 제한된 진단 포매터(bounded diagnostic formatter)를 사용합니다. 일반적인 자격 증명 형식은 마스킹(redacted)됩니다. 확인에 실패하면 현재 드레인(drain)을 거부하고 나중에 재시도할 수 있도록 동일한 레코드를 유지하며, 오너 확인 응답이나 종료 중에는 즉시 반복 루프를 돌지 않습니다. CLI 수집 상태와 Console은 동일한 판독 값을 사용하며 수집, 로컬 저널, 오너 저널 실패를 각각 별도로 표시합니다. 구형 백엔드가 보고한 빈 오류도 여전히 실패로 처리되며, 세부 정보를 사용할 수 없다는 명시적 안내가 함께 제공됩니다.

파일 프로젝션(file projection)에는 자체 확인 응답이 있습니다. 추가(append)하기 전에 저널은 파일 식별 정보와 원래 오프셋을 기록합니다. 비정상 종료(crash) 후 일치하는 완전한 바이트는 한 번만 수락되며, 부분 추가(partial append)로 판명된 경우 해당 오프셋부터 재생됩니다. 관련이 없거나 교체된 바이트는 진단을 발생시키며 그대로 유지됩니다. 로테이션과 압축은 추가 작업과 직렬화됩니다. 파일 보존 정책은 `maxSize`/`maxFiles`에 따라 확인 응답된 과거 아카이브를 제거할 수 있지만, 대기 중인 전달 레코드는 제거하지 않습니다.

### 시간 및 여러 줄 메시지 {#time-and-multiline-messages}

- 구조화된 메시지는 제공된 타임스탬프를 유지합니다. PostgreSQL은 마이크로초 단위로 저장하며, 원래 타임스탬프는 수집 메타데이터에도 보존됩니다. 정렬 과정에서는 소수점 이하 초(fractional seconds)를 임의로 생성하지 않습니다. 수집 시퀀스(capture sequence)와 안정적인 ID는 이벤트 시간과 분리되어 있습니다.
- 비정형 메시지는 부모 프로세스가 파이프에서 처음 읽은 시간을 가집니다. 이는 수집 시간이며, 자식 프로세스가 텍스트를 생성한 시점에 대한 증명이 아닙니다. 레코드 세부 정보에는 `reported`, `captured`, `inferred` 또는 레거시 `observed` 시간 기준이 표시됩니다.
- JSON 라인은 명시적인 경계를 정의합니다. 들여쓰기된 연속 줄과 연속적인 비정형 stderr는 다음 구조화된 경계가 나타나거나 100 ms 동안 유휴 상태가 될 때까지 프로세스/스트림별로 조립됩니다. 임의의 일반 텍스트 출력에는 범용 메시지 경계 프로토콜이 없으므로, 애플리케이션이 정의한 정확한 경계가 필요하다면 줄바꿈으로 구분된 구조화 JSON을 사용하세요.
- 대기 중인 여러 줄 레코드는 수락된 것으로 간주되기 전에 저널에 기록됩니다. 중단된 오너는 해당 바이트를 복구 가능한 상태로 남깁니다. 256 KiB를 초과하는 물리적 라인은 연결된 프래그먼트(linked fragments)를 사용하며, 크기가 초과된 여러 줄 레코드는 연속 참조(continuation reference)를 유지합니다. 프래그먼트 경계는 버려진 텍스트가 아니라 명시적인 메타데이터로 남습니다.
- 시각(time-of-day)만 있는 읽기 편한(pretty) 헤더는 날짜 추론이 필요합니다. 날짜가 없는 과거 출력은 불확실한 상태로 남으며, 이 구현은 오래된 파일에 대해 소급하여 타임스탬프를 만들어내지 않습니다.

### 파일 및 시작 실패 {#files-and-startup-failures}

독립 실행형(standalone) 앱은 `logs/{app}/app.log`에 기록하고, 프로젝트 앱은 `projects/{project}/{stack}/logs/{app}/app.log`에 기록합니다. Error 및 fatal 레코드는 `error.log`에도 기록됩니다. JSON 파일에는 `_omnitron` 수집 메타데이터가 포함됩니다. 데몬은 `logs/omnitron.log`에 기록합니다. 기본값은 `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`로 유지되며, 앱별 재정의는 `observability.logging`을 사용합니다.

네이티브 진입 가드(native entry guards)는 Titan을 사용할 수 있기 전의 임포트 및 초기화를 담당합니다. 이들은 UTC 시간, ID, 컴포넌트, 스택이 포함된 하나의 구조화된 실패 내역을 stderr에 동기적으로 보고하고, `$OMNITRON_HOME/data/startup-failures` 아래에 비공개 소스 파일을 보존합니다. 다음으로 정상 동작하는 백엔드는 원자적 임포트 체크포인트와 함께 내구성 있는 저널을 통해 해당 파일들을 가져옵니다. 반복해서 시작해도 행이 중복되지 않습니다. 스토리지 장애가 발생하면 여전히 stderr가 마지막으로 사용 가능한 대상이 될 수 있으므로, 이 소스 파일들을 증빙 자료로 보관하세요.

인메모리 테일(in-memory tail)은 크기가 제한된 편의용 뷰입니다. 데이터베이스 이력, 내구성 있는 대기 전달, 로테이션된 파일은 각각 서로 다른 보존 기간과 가용성을 가지므로, 라이브 창이 가득 찼다고 해서 다른 레코드가 존재하지 않는다는 증거가 되지는 않습니다.

`LogManager.dispose()` 중 파일 프로젝션에는 기본 5초의 시간 예산이 있으며,
`LogManagerConfig.shutdownProjectionTimeoutMs`를 통해 구성할 수 있습니다. 진행 중이던
레코드는 저널이 닫히기 전에 완료되며, 예산이 만료되면 다음 레코드는
연기됩니다. 이는 멈춘 운영 체제 I/O 호출이 아니라 적체된 작업(backlog)의 드레인을
제한하는 것입니다. 연기된 레코드와 추가 의도(append intents)는 SQLite에 남아 다음 시작
이후 동일한 ID와 오프셋으로 재생됩니다. 동시 종료(disposal) 호출자들은 동일한 완료 시점을
대기합니다. 이를 통해 큰 파생 파일 적체가 오너 종료 영수증을 무기한 붙잡아 두는 것을 방지할 수
있으며, 아직 기록되지 않은 레코드를 폐기하거나 확인 응답 처리하지도 않습니다. 종료 외의
명시적인 `flush()` 호출은 여전히 파일 프로젝션 완료를 기다립니다.

### 오너 및 슈퍼바이저 저널 {#owner-and-supervisor-journals}

상주 실행 오너(resident execution owner)는 백엔드가 교체되는 동안에도 워커 풀을 소유합니다.
오너의 구조화된 stdout에는 워커 교체 사유(`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`)와 프로세스 종료가 포함됩니다.
stderr만 유지하면 JSON 로거가 내보내는 오류를 포함해 이러한 이벤트가 유실됩니다.

생성된 launchd 작업은 stdout과 stderr를 모두 유지합니다. 상주 모드에서
오너는 `$OMNITRON_HOME/execution/owner-service.log`에, 백엔드 가디언은
`$OMNITRON_HOME/execution/supervisor.log`에 기록합니다(재정의된 경우 구성된
실행 디렉터리 아래에 기록). 프로그래밍 방식의 유닛 렌더링에서는 별도의 `stdoutLog`를
설정할 수 있으며, 그렇지 않으면 두 스트림이 `stderrLog`를 공유합니다. 폐기 경로,
상대 경로 및 제어 문자 경로는 거부됩니다. 생성된 systemd 유닛은
두 스트림을 모두 명시적으로 저널로 라우팅합니다.

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

이러한 네이티브 슈퍼바이저 저널은 애플리케이션 로그 아카이브 및 그 보존 정책과는
별개입니다. 이 저널들에는 호스트 저널 보존 정책이나 파일 로테이션을 적용하세요.
설치된 유닛을 편집하더라도 실행 중인 프로세스의 파일 디스크립터가 다시 연결되지는 않습니다.
기존 정의와 새 정의를 검토하고, 원래의 런타임 및 비공개 구성을 보존한 뒤,
제어된 오너 재시작을 예약하세요. 이 작업은 오너의 애플리케이션들을 재시작합니다.
백엔드만 교체하는 핸드오프는 오너 로깅을 변경하지 않습니다. 구형 유닛에 의해
이미 폐기된 레코드는 복원할 수 없습니다.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 메서드 | 동작 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 항목 필터링 및 반환(참고: 전문(full-text) 필터는 `grep`이 아니라 `search`이며, `limit`/`offset`으로 페이지네이션) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 마지막 `tail`개 항목(기본값 100)을 시간순으로 반환 — 거의 실시간 테일링을 위해 폴링 |
| `getLogStats()` | 정확한 저장 건수 및 아카이브 범위 — 폴링용 상태 점검이 아닌 분석용 쿼리 |
| `getIngestionStats()` | 수집 기능(capability), 내구성 있는 대기 레코드/바이트 수, 오너 오류, 마지막 확인된 DB 커밋 및 마지막 쓰기 실패 — 폴링 비용이 낮음 |

`streamLogs`는 푸시 구독이 아니라 폴링에 적합한 "최근 항목" 호출입니다.
`since`는 해당 타임스탬프 경계를 포함하므로 행 ID로 중복을 제거하세요.
응답은 `tail`로 제한되므로, 전체 과거 시간 창이나 라이브 테일보다 큰 버스트를 검사하려면 `queryLogs`를 사용하세요.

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

Console의 **Logs**와 `omnitron logs --status`는 동일한 `OmnitronLogs.getIngestionStats()` 판독 값을 사용합니다. 해당 상태는 연결된 백엔드를 설명하며, 로그 테이블에서 원격 노드를 선택한다고 해서 로컬 수집 카운터가 원격 노드의 증빙으로 바뀌지는 않습니다. 원격 전달 경로에 대해서는 노드 복제 진단을 확인하세요.

`lastCommitAt`은 가장 최근 이벤트 타임스탬프가 아니라 성공한 데이터베이스 커밋 시점입니다. `journal.pending`에는 전달을 기다리는 레코드가 포함되며, `journal.assembling`은 아직 병합 중인 메시지를 나타냅니다. `ownerPending`은 관측된 오너 적체량(backlog)입니다. `lastError`, `ownerError` 및 저널 오류는 실패 원인을 설명하며, 사용할 수 없거나 구형인 백엔드의 `0` 값이 증빙을 대체하지는 않습니다. 카운터는 현재 수집기의 수명 동안의 상태를 설명할 뿐, 과거 데이터가 유실되지 않았다는 증거는 아닙니다.

`capture: legacy-owner`는 실행 중인 오너에 내구성 프로토콜(durable protocol)이 없음을 명시적으로 의미합니다. 백엔드만 업데이트해서는 기존의 잘림 현상, 휘발성 이벤트 적체, 누락된 파이프 타임스탬프를 복구할 수 없습니다. 오너를 업데이트하려면 승인된 애플리케이션 재시작이 필요합니다. 새 오너와 함께 레거시 백엔드를 암묵적 롤백으로 사용하지 마세요. 모든 저널을 보존한 상태에서 일치하는 오너/백엔드 쌍을 복원해야 합니다.

레거시 오너를 교체하기 전에 정확한 오너/백엔드 릴리스 쌍, 슈퍼비전 구성,
애플리케이션 인벤토리, 재시작 구성 및 온라인 SQLite 백업을 저장하세요.
교체 후보와 롤백 대상은 동일한 의존성 클로저(dependency closure)로 준비해야 합니다.
애플리케이션을 중지하기 전에, 교체 후보, 호스트의 실제 Node 실행 파일과 프리로드 인수,
그리고 데몬의 작업 디렉터리를 사용하여 격리된 프로세스에서 부트스트랩 선언을 읽어 검증하세요.
패키지 임포트 확인만으로는 자식 프로세스 로딩이 검증되지 않습니다.
데몬이 작업 디렉터리를 변경하더라도 프레임워크 프리로드는 설치된 런타임에서 해석(resolve)되어야
하므로, 애플리케이션 정의가 참조하는 디렉터리를 보존하세요.
애플리케이션을 정상적으로 드레인(drain)하고, 두 슈퍼바이저를 모두 중지한 다음,
검토된 하나의 쌍으로 오너와 백엔드를 교체하고 저장된 인벤토리와 감시 상태를 복원하세요.
오너 재시작은 기존 파이프와 워커 스레드를 이관할 수 없으므로, 일반적인 백엔드 핸드오프가
무중단으로 이루어지더라도 제어된 애플리케이션 유지보수 시간대(maintenance window)가 필요합니다.

CLI와 Console이 내구성 있는 수집을 보고하고, 데이터베이스에 확인된 커밋이 있으며,
오너/저널 오류가 없고, 대기 중인 레코드가 모두 확인 응답된 후에만 전환을 승인하세요.
애플리케이션 상태, RPC/복제 진행 상황 및 불변 실험 식별자(immutable experiment identities)는
별도의 점검 항목으로 검증해야 합니다. 프로세스가 실행 중이라는 사실만으로는 충분하지 않습니다.
롤백 시에는 현재 데이터와 전달 저널을 모두 유지한 채 저장된 릴리스 쌍과 슈퍼비전 구성을
복원하며, 최신 쓰기 작업 위에 오래된 데이터베이스 스냅샷을 덮어써 복원하지 마세요.
원래 수집 증빙이 없는 과거 레코드는 업그레이드 후에도 그 한계를 그대로 유지하며,
라벨을 다시 붙인다고 해서 원래 타임스탬프를 복원할 수 없습니다.

간략한(compact) 로그 행에는 이벤트 시간이 표시되며, 확장된 메타데이터에는 수집 ID, 프로세스, 스트림, 시퀀스, 전체 타임스탬프 및 시간 기준(time basis)이 포함됩니다. CLI JSON에도 동일한 메타데이터가 포함됩니다. `LogEntryDto.timestamp`는 호환성을 위해 에포크 밀리초로 유지되므로, 원래의 소수점 이하 정밀도를 확인하려면 메타데이터를 사용하세요.

## 메트릭 {#metrics}

### 흐름 {#flow}

데몬은 Titan을 통해 프로세스 관측 데이터를 수집합니다. 워커 샘플은 하나의 SQLite 트랜잭션 내에서 로컬 히스토리와 복제 아웃박스(replication outbox)에 함께 기록됩니다. 컨트롤러는 대기 중인 항목을 풀(pull)하여 결과 히스토리를 PostgreSQL에 씁니다. CLI와 Console은 동일한 스토리지 진단을 읽습니다. [메트릭 데이터 흐름](./architecture.md#data-flow--metrics-aggregation)을 참조하세요.

### 메트릭 영속화 및 커밋 확인 {#metric-persistence-and-confirmation}

데몬의 메트릭 히스토리는 Titan의 SQL 어댑터를 사용합니다. 마스터에서는 PostgreSQL을, 업데이트된 슬레이브 데몬에서는 SQLite를 사용합니다. Console 히스토리 조회, CLI 진단, 그리고 `metrics-storage` 상태 표시기는 모두 동일한 저장소를 참조합니다. 별도의 쓰기 전용 메트릭 테이블은 유지하지 않습니다.

- 로컬 수집 호출은 측정값을 대기열에 넣습니다. `flush()`는 선택된 스토리지가 대기 중인 쓰기를 완료했음을 확인하며, `recordDurable()`은 영속 커밋 영수증(persistent commit receipt)을 반환하거나 거부(reject)합니다.
- 슬레이브는 각 메트릭과 해당 복제 아웃박스 항목을 원자적으로 커밋합니다. 대기열은 데몬 교체 및 데이터베이스 재연결 후에도 유지됩니다.
- 마스터는 수신된 메트릭과 `sync_ingested` 결과를 원자적으로 커밋합니다. 응답이 누락되면 동일한 소스 항목이 대기 상태로 유지되며, 재전송(replay) 시 메트릭을 중복 기록하지 않고 기존 결과를 반환합니다.
- 원본 샘플 타임스탬프와 소스 노드 레이블은 전송 후에도 유지됩니다. 라이브 Prometheus 레지스트리는 커밋 이후에 업데이트되며, 히스토리 데이터베이스가 아닙니다.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

첫 번째 명령어에는 `storage.status`와 Console Metrics 페이지에 표시되는 동일한 요약/세부 정보가 포함됩니다. CLI와 Console 모두 `@omnitron-dev/omnitron/metrics-storage-reading`의 `metricsStorageReading(status, now?)`를 통해 `MetricsStorageStatus`를 해석하며, `{ severity, summary, detail }`을 반환합니다. 이 함수는 영속, 휘발성 및 알 수 없는 스토리지, 대기 중인 샘플/바이트, 완료된 쓰기, 오류, 보존 실패(지연된 PostgreSQL vacuum/WAL/시간 예산 패스 포함) 및 알려진 손실을 구분합니다. 수집/쓰기 카운터는 확인된 재시도를 포함하여 현재 MetricsService 인스턴스의 상태를 나타냅니다. 가져온(imported) 히스토리와 수신된 복제 커밋에는 별도의 증빙(evidence)이 있으며, 복제 영수증 카운터는 디스크에 추적 에포크(tracking epoch)를 유지합니다. 성공적인 RPC 호출이나 빈 대기열이 데이터베이스 커밋 확인을 대체하지는 않습니다.

마이그레이션 `015_persistent_metrics`는 Omnitron의 기존 Kysera 기반 마이그레이션 수명 주기를 통해 Titan의 `metrics_samples` 테이블과 인덱스를 생성합니다. 상주(resident) 백엔드의 경우, 핸드오프 전에 검토된 추가(additive) 스키마 전환을 준비 및 적용하고, 정확한 롤백 런타임과 영수증을 보관하세요. 백엔드를 롤백하기 위해 다운(down) 마이그레이션을 실행하지 마세요. 슬레이브 업데이트는 로컬 SQLite 스키마 초기화 도구를 사용합니다. 애플리케이션은 직접적인 Kysera 의존성이 필요하지 않습니다.

오래된 미검증 영수증은 과거 이력 증빙으로 보존됩니다. 업그레이드만으로 이를 인증할 수는 없습니다. `omnitron --json node reconcile <node>`는 보존된 메트릭 페이로드를 데이터베이스와 비교하며, `--restore`는 누락된 샘플을 명시적으로 복구하고 새로운 커밋 증명을 기록합니다. 원본 기록은 변경되지 않습니다. Console과 CLI는 이후의 검증/복구 내역을 별도로 표시합니다. 자세한 내용은 [조정 제한 사항 및 복구](./cluster.md#reconcile-historical-metric-receipts)를 참조하세요. 마스터 업데이트는 새로운 전달에 대한 확인을 즉시 개선하지만, 소스 폴링 프로듀서는 해당 백엔드가 업데이트된 후에야 원자적 아웃박스 방식으로 전환됩니다.

일반 수집 버퍼는 커밋 전까지 크기가 제한되며 휘발성입니다. 기본값은 50,000개 샘플 / 16 MiB이며, 오버플로는 보고될 뿐 영속화된 것으로 승인되지 않습니다. 차트 히스토리는 Titan의 보존 정책에 전달되는 `monitoring.metrics.historyMaxAge`(기본값 `7d`)를 사용합니다. 예를 들어 `historyMaxAge: '24h'`는 하루 동안 데이터를 유지합니다. 레거시 숫자형 `monitoring.metrics.retention` 필드는 SQL 히스토리를 제어하지 않습니다. 차트 히스토리 정리(pruning)와 전달 완료된 복제 항목 정리는 별개의 작업입니다. 내구성(durable) 호출, 데이터베이스 설정, 쿼리 예산 및 선택적 스토리지 어댑터에 대해서는 [Titan 메트릭 계약](../titan/modules/metrics.mdx)을 참조하세요.

### 프로듀서 측 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`는 다음 역할을 수행하는 데몬 내부 브리지입니다.

- 데몬 서비스들이 공유하는 `MetricsService`를 호스팅합니다.
- 데몬 내부 메트릭(RPC 호출 수, 앱 슈퍼비전 이벤트, 인프라 리컨사일러(infra reconciler) 결과)을 앱 측 메트릭과 동일한 주기로 스토리지에 푸시합니다.
- 앱별 시계열과 함께 데몬 수준의 `omnitron_*` 시계열을 생성합니다.

### 애플리케이션 메트릭 및 워커 복제 {#application-metrics-and-worker-replication}

애플리케이션별 계측기를 사용하려면 `TitanMetricsModule`을 가져오세요(import). 인메모리 애플리케이션 레지스트리는 해당 프로세스 내에 샘플을 유지합니다. 애플리케이션에 자체적인 히스토리 보존이 필요한 경우 영속 스토리지 어댑터를 구성하세요. 샘플 기록, 조회 및 플러시 방법은 [Titan 메트릭 가이드](../titan/modules/metrics.mdx)에서 다룹니다.

데몬은 자신이 감독(supervise)하는 프로세스를 샘플링합니다. 워커는 샘플과 복제 항목을 하나의 SQLite 트랜잭션에 씁니다. 컨트롤러는 인증된 메시(mesh)를 통해 항목을 풀(pull)하고, 전달 증빙을 커밋한 뒤 소스에 수신 확인(ack)을 보냅니다. 영속성 및 복제 백로그를 검사하려면 `omnitron --json metrics`와 노드 진단을 사용하세요. 이전 버전의 소스는 증빙 범위가 다를 수 있습니다.

### 읽기 측 — `OmnitronMetrics` (`titan-metrics` 제공) {#read-side--omnitronmetrics-from-titan-metrics}

데몬은 Titan의 메트릭 서비스 위에 역할 기반 보호가 적용된 `OmnitronMetricsRpcService` 파사드(facade)를 등록합니다. 웹 앱과 CLI는 동일한 계약을 사용합니다.

`getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` 및 제한된 유지보수 작업 등 전체 API는 [titan-metrics 문서](../titan/modules/metrics.mdx)를 참조하세요.

### Prometheus 스크랩 엔드포인트 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`는 RPC 인터페이스와 *별도로* 작은 독립형 HTTP 서버를 실행하므로, 기존 Prometheus가 데몬을 직접 스크랩(scrape)할 수 있습니다.

- `GET /metrics` → text/plain 형식의 Prometheus 익스포지션(`metrics.getPrometheusText()`, 앱별 게이지 갱신 후 반환).
- `GET /healthz` (및 `/health`) → 라이브니스 프로브(liveness probe)를 위한 `ok` 반환.
- 그 외 경로 → 404, GET 이외의 메서드 → 405.

기본 포트는 `httpPort + 3`(약 `9803`)이며, 집계 카운터가 네트워크 전체에 노출되지 않도록 **기본적으로 `127.0.0.1`에 바인딩**됩니다. 원격에서 스크랩하려면 `0.0.0.0`에 바인딩**하고** 무기명 토큰(`authToken`)을 설정하세요. 그러면 `/metrics`는 `Authorization: Bearer <token>`(상수 시간 비교)을 요구하며, `/healthz`는 공개 상태로 유지됩니다. 토큰 없이 비루프백(non-loopback) 주소에 바인딩하면 눈에 띄는 경고가 로그에 기록됩니다.

따라서 "별도의 Prometheus를 배포할 필요가 없다"는 기본 원칙은 그대로 유지되지만, Prometheus를 *실제로* 운영하는 경우 RPC 읽기 경로 대신 이 엔드포인트를 대상으로 지정하면 됩니다.

### 집계 메트릭 — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})`는 다음을 반환합니다.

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

이는 대시보드의 개요 타일에서 사용하는 "모두가 무엇을 얼마나 사용하고 있는가"에 대한 표준 스냅샷입니다.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

시계열 조회(`OmnitronMetrics.querySeries`)의 경우 웹 앱을 사용하세요. `OmnitronMetrics`는 데몬이 호스팅하는 서비스이므로(관리되는 앱 내부에서 실행되는 서비스를 대상으로 하는 `omnitron exec`로는) 접근할 수 없습니다.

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
| ------ | ---- |
| `ingestSpan(span)` | 단일 스팬(span) 푸시 |
| `ingestBatch({spans})` | 다수 스팬 푸시 |
| `getTrace({traceId})` | 단일 트레이스(모든 스팬 포함) 조회 |
| `queryTraces(filter)` | 서비스 / 작업 / 소요 시간 / 태그 / 시간별 필터링 |
| `getServiceMap()` | 도출된 `service_a → service_b` 호출 그래프 |

스토리지는 인메모리 링(ring)이 아닌 **Postgres 기반**입니다. `TraceCollectorService`는 스팬을 쓰기 버퍼링(버퍼가 500개 스팬에 도달하거나 5초마다 `OmnitronDatabase`로 플러시)하며, `getTrace` / `queryTraces` / `getServiceMap`은 해당 테이블에 대해 SQL 쿼리를 실행합니다.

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

전용 `omnitron traces` 명령어는 없습니다. `OmnitronTraces`는 데몬이 호스팅하는 RPC 서비스이고, `omnitron exec`는 *관리되는 앱 내부의* 서비스에만 도달하므로(앱 이름으로 라우팅됨), 트레이스 API는 CLI가 아닌 웹 앱의 `/traces` 페이지에서 소비됩니다.

## 운영 장애 {#operational-failures}

[진단 가이드](./diagnostics.md)에서는 장애 캡처, CLI 및 Console에서의 복구 상태, 그리고 Titan 알림을 통한 선택적 전달에 대해 설명합니다. 런타임 표시기는 앱 프로세스 및 인프라 상태와 독립적으로 미해결 데몬 장애를 보고합니다.

### 알림 규칙 문법 및 검증 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

데몬 평가기, Console 규칙 폼, 그리고 `omnitron doctor`는 의존성이 없는 단일 모듈 `@omnitron-dev/omnitron/alerts`를 공유합니다. 따라서 평가기가 파싱할 수 없는 규칙은 조용히 정상(green) 상태로 유지되는 대신 생성 전에 거부됩니다.

허용되는 5가지 표현식 형식(`ALERT_EXPRESSION_FORMS`, `ALERT_EXPRESSION_HELP`에 요약됨)은 다음과 같습니다.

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

부분 업데이트(`OmnitronAlerts.updateRule`)를 검증할 때는 생략된 필드가 없는 상태로 유지되도록 `readAlertRuleFields(input, true)`에 `partial = true`를 전달하세요.

### 감사 행 결과 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit`과 Console 감사(Audit) 보기는 Node 의존성 없이 감사 대상 작업의 종료 상태를 분류하기 위해 `@omnitron-dev/omnitron/audit-outcome`을 공유합니다.

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`는 `details.outcome`(`'ok' | 'partial' | 'failed'`)을 읽거나, `action`이 `.failed`로 끝날 때 `'failed'`로 폴백(둘 다 기록되지 않은 경우 `null` 반환)합니다. `outcomeReason`은 `'partial'` 행의 경우 `details.notUp`을, `'failed'` 행의 경우 `details.error` / `details.message`를 소스 키와 함께 추출하므로, 호출자가 나머지 세부 정보 필드에서 이를 반복하지 않아도 됩니다.

### 단일 노드에서의 알림 전달 검증 {#alert-drill}

컨트롤러가 원격 워커의 치명적 인시던트를 표시할 수 있는지 확인하고 싶다면, 관리자가 등록된 메시(mesh)를 통해 **TEST**로 표시된 인시던트를 전송할 수 있습니다. 이 작업은 실제 이벤트를 Alerts 히스토리에 기록합니다. 등록된 원격 노드 하나를 선택하고 전체 ID를 사용하세요.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 관측 내용 | 확인되는 사항 |
| --- | --- |
| 발급된 티켓 및 이벤트 ID | 워커가 테스트를 대기열에 추가했습니다. 전달은 아직 대기 중입니다. |
| 확인된 증빙 | 컨트롤러가 해당 이벤트에 대해 보존된 영수증을 검증했습니다. |
| 일치하는 해결됨(resolved) 히스토리 항목 | 원래 발생 시간 및 해결 시간과 함께 해당 노드의 컨트롤러 최근 Alerts에 테스트가 나타납니다. |

CLI는 세 단계를 모두 확인합니다. 타임아웃이 발생하면 반환된 티켓과 모든 증빙을 보관하세요. 다른 훈련(drill)을 실행하기 전에 `OmnitronNodes.inspectAlertDrill`로 해당 티켓을 검사하세요. 새 명령을 실행하면 또 다른 인시던트가 생성됩니다. 이 결과는 컨트롤러의 Alerts 히스토리를 대상으로 합니다. 외부 알림 채널은 별도로 확인하세요.

`--reconnect`는 데몬이 유휴 상태인 유지보수 시간대에만 추가하세요. 이 옵션은 전달 전에 선택한 노드의 관리 링크를 재연결합니다.

## 상태 {#health}

두 가지 수준으로 나뉩니다: **앱/인프라 상태**(`OmnitronHealth`를 통한 온디맨드 프로브)와 **노드 상태**(머신 간 가용성)입니다. 그 위에는 데몬 자체의 `/health` 요약을 위해 실시간 상태를 집계하는 **titan-health 인디케이터**가 있습니다.

### `OmnitronHealth` — 능동 프로빙 {#omnitronhealth--active-probing}

`HealthCheckService`(`apps/omnitron/src/services/health-check.service.ts`, `OmnitronHealth`로 노출됨)는 오케스트레이터의 애플리케이션 상태와 능동 HTTP/TCP 프로브를 결합합니다. CLI, Console 및 에이전트 도구는 이 공유 서비스를 읽습니다:

- **애플리케이션 상태** — 감독되는 워커가 반환하는 도메인 검사 결과입니다. 프로세스가 온라인 상태이더라도 실패한 검사나 실패한 RPC는 계속 표시됩니다.
- **선언된 준비 상태(Readiness)** — 애플리케이션이 설정된 준비 상태 측정을 제공하면 가정된 HTTP 엔드포인트를 대체합니다.
- **HTTP** — 애플리케이션의 게시된 포트에서 GET `/health`를 요청하며, HTTP 200을 기대합니다.
- **TCP** — 선언된 인프라 서비스의 게시된 포트에 연결합니다.
- **프로세스 생존 여부(Liveness)** — 별도로 보고되며, 실패한 검사를 덮어쓰지 않습니다.

헬스 훅은 `{ status, checks: [{ name, status, message }] }` 형식을 반환해야 합니다. 커스텀 `details` 필드는 이 계약에 포함되지 않으므로, 조치 가능한 사유는 각 검사의 `message`에 작성하십시오. `degraded` 또는 `unhealthy` 판정만 반환하는 훅이라도 전체 집계 보고서는 실패로 처리됩니다. `omnitron --json health-check [app]`는 동일한 검사 결과를 반환하며, `unhealthy` 또는 `degraded` 보고서인 경우 0이 아닌 종료 코드를 반환합니다.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts`는 titan-health 인디케이터(이름 `'apps'`)이며, 네트워크 프로버가 **아닙니다**. `orchestrator.list()`를 읽어 *프로세스 상태*에 따라 등급을 매깁니다: 관리되는 모든 앱이 온라인이면 `healthy`, 일부가 중단/오류 상태이면 `degraded`, `critical` 앱이 다운되면 `unhealthy`입니다. 이는 위의 앱별 HTTP/TCP 프로브 경로가 아니라 데몬의 집계된 `/health` 요약에 데이터를 제공합니다.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts`는 이에 대응하는 인프라 인디케이터(이름 `'docker'`)입니다. `InfrastructureService.getState()`를 읽어 관리되는 각 컨테이너가 보고한 `status` / `health`를 집계합니다. 자체적으로 Docker 헬스 체크를 실행하거나 TCP 프로브로 폴백하지 않으며, 인프라 서비스의 캐시된 상태를 보고합니다.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 메서드 | 동작 |
| ------ | ------ |
| `checkApp({appName, port?})` | 온디맨드로 앱 하나를 프로브 |
| `checkApps()` | 모든 앱을 프로브 |
| `checkInfrastructure()` | 모든 인프라 컨테이너를 프로브 |
| `checkAll()` | 전체 플랫폼 상태 보고서 |

### `OmnitronNodes` 상태 (머신 간) {#omnitronnodes-health-cross-machine}

플릿 노드(`OmnitronNodes`에 등록된 노드)의 경우 **health-monitor**가 별도로 실행됩니다:

| 매개변수 | 기본값 |
| --------- | ------- |
| `intervalMs` | `60_000` (분당 1회) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (가동 시간 막대 세그먼트당 24시간) |

노드별 이력은 90일간 저장되며, 웹 앱에서 녹색/노란색/빨간색 **가동 시간 막대(uptime bars)**로 표시됩니다.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 종합 — 데몬이 저장하는 항목 {#putting-it-together--what-the-daemon-stores}

기본 저장 디렉터리는 `~/.omnitron/`이며, `OMNITRON_HOME`과 명시적 스토리지 설정으로 위치를 변경할 수 있습니다. 주요 파일은 아래와 같습니다. 애플리케이션 이름과 로테이션된 아카이브 이름은 등록된 스택과 보존 설정에 따라 달라집니다.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 로컬 레지스트리, 실행 의도(intent) 및 상태
  - `application-logs.sqlite` — 영속적 애플리케이션 출력 저널
  - `backend-logs.sqlite` — 영속적 백엔드 출력 저널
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
- `execution/` — 상주 오너(owner) 및 가디언(guardian) 저널
- `secrets.enc` — 암호화된 파일 프로바이더 시크릿
:::

컨트롤러 로그, 메트릭 및 트레이스는 설정된 데이터베이스에 영속화됩니다. 워커 이력과 보류 중인 복제는 로컬 SQLite 스토리지를 사용합니다. 이러한 쿼리 스토어는 프라이빗 전송 저널과 구분되며, 커밋 및 수신 확인 시맨틱은 위의 파이프라인 설명을 참고하십시오.

## 보존 기간 {#retention}

| 신호 | 기본 보존 기간 |
| ------ | ----------------- |
| 로그 파일 | 스트림당 `logging.maxFiles` × `logging.maxSize` |
| 로그 데이터베이스 | `logging.databaseRetentionDays` (기본값 14일; 0 이하이면 정리 비활성화) |
| 미확인(Unacknowledged) 로그 | 두 대상이 모두 확인할 때까지 로컬 저널에 보존; 파일/데이터베이스 보존 정책에 의해 제거되지 않음 |
| Omnitron 메트릭 이력 | `monitoring.metrics.historyMaxAge` (기본값 `7d`, 매시간 정리) |
| 독립 실행형 Titan 메트릭 이력 | `retention.maxAge` (기본값 `7d`) |
| 트레이스 (쓰기 버퍼) | 500개 스팬마다 또는 5초마다 Postgres로 플러시 |
| 트레이스 (영속 저장) | Postgres (`OmnitronDatabase`) — DB 계층에서 정리/보존 |
| 상태 이력 | `healthMonitor.retentionDays` (기본값 90일) |
| 알림 이벤트 | `OmnitronAlerts` 규칙별 보존 설정에 따름 |

스토리지 예산에 맞게 보존 기간을 조정하십시오. 기본값은 중소규모 플릿에 적합하도록 설정되어 있습니다.

## 앱에서 텔레메트리 연결하기 {#wiring-telemetry-from-your-apps}

감독되는 애플리케이션의 stdout과 stderr는 이미 오너 로그 캡처로 전달됩니다. 애플리케이션 전용 메트릭을 추가하려면 메트릭 모듈을 등록하고 필요한 보존 기간에 따라 스토리지를 선택하십시오. 이 예제에서는 프로세스 로컬 레지스트리를 사용합니다.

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

데몬 프로세스 메트릭과 복제는 해당 레지스트리와 독립적으로 동작합니다. 앱별 준비 상태 검사를 설정하려면 [Titan 헬스](../titan/modules/health.mdx)를 구성하십시오.

## 안티패턴 {#anti-patterns}

- **카디널리티가 높은 메트릭 레이블.** `userId`를 레이블로 사용하면 시계열 개수가 사용자 수만큼 증가합니다. 엔티티별 ID 대신 버킷/티어(tier)를 사용하십시오.
- **파일 테일(tail)을 영속화 확인으로 간주.** `--file`은 필터링과 오프라인 복구를 지원하지만, 제한된 테일이 데이터베이스 전송이나 전체 이력 포함을 보장하지는 않습니다. `logs --status`와 요청된 이력 기간을 확인하십시오.
- **영속 메트릭 스토어에 보존 기간 미설정.** 디스크가 가득 차고 쿼리가 느려집니다. 기본값 `'7d'`가 적절합니다.
- **모든 스팬을 100% 샘플링으로 트레이싱.** 대량의 데이터가 데몬에 과부하를 줍니다. 프로듀서 측에서 헤드 샘플링(head sampling)을 사용하십시오(titan-tracing에 내장 샘플러가 있습니다).
- **프로브마다 데이터베이스와 통신하는 커스텀 HTTP 헬스 엔드포인트.** 헬스 프로브는 15초마다 실행되므로 불필요한 쿼리가 과도하게 발생합니다. 캐시된 상태 요약을 사용하십시오.
- **`getMetrics()`를 고빈도 호출로 사용.** 이 메서드는 앱 전반을 집계하므로, 실시간 앱별 데이터가 필요하다면 적절한 필터와 함께 `OmnitronMetrics.querySeries`를 쿼리하십시오.

## 제한된 쿼리와 에이전트 증거 {#bounded-queries-and-agent-evidence}

로그 필터는 SQL을 구성하기 전에 컬렉터에서 검증되므로 CLI, Console 및 RPC 소비자는 동일한 상한을 공유합니다: `limit` 1–1000, 최근 `tail` 1–10000, `offset` 0–100000, 유효한 레벨/타임스탬프, 정렬된 시간 범위, 제한된 문자열/레이블. 이러한 입력 상한 자체가 데이터베이스 실행 제한 시간을 강제하지는 않습니다. 깊은 오프셋 페이지네이션보다 좁은 애플리케이션 및 시간 범위를 지정하는 것이 좋습니다.

MCP 모니터링 리더도 동일한 서비스를 재사용합니다:

| 도구 | 조회 대상 및 예산 |
| --- | --- |
| `monitoring.snapshot` | 메트릭 스냅샷, 알림 요약, 로그 수집 카운터를 병렬로 조회; 아카이브 수나 능동 헬스 프로브는 제외 |
| `metrics.series` | 명시된 1–8개 애플리케이션 및 메트릭 이름, 최대 24시간의 양수 시간 창, 1m/5m/15m/1h 집계, 최대 1000개 요청 포인트 |
| `alerts.active` | 발동 중인 알림 최대 100개; 확인(acknowledge)하거나 음소거(silence)하지 않음 |

각 소스는 수집 시각 및 소요 시간과 함께 `available`, `unavailable` 또는 `limited`를 보고합니다. 실패하거나 크기 제한을 초과한 소스가 있으면 결합된 응답은 `partial`이 됩니다. 각 소스에는 64 KiB 응답 예산과 5초 진단 제한 시간이 적용되며, RPC 취소는 여전히 기본 전송 계층이 담당합니다. 크기 제한을 초과한 소스는 완전한 부분집합처럼 제시하지 않고, 범위를 좁혀 달라는 요청과 함께 보류됩니다.

수집 시각은 이벤트 시각이나 최신성(freshness)의 증거가 **아닙니다**. 소스 타임스탬프와 수집 손실 여부를 확인하십시오. 데몬 시작 이후 누락된 레코드가 0건이라는 사실이 이전 데이터가 전혀 유실되지 않았음을 증명하지는 않습니다. 영속화된 알림 요약이 현재 해당 평가기(evaluator)가 연결되어 있음을 증명하지도 않습니다. 샘플링된 개수는 정확한 모집단 총계로 제시해서는 안 됩니다.

이 도구들은 현재 로컬 관리용 MCP 연결을 통해 실행됩니다. 위임된 에이전트 스코프, 제한된 데이터베이스 쿼리 비용, 재개 가능한 구독, 또는 보장된 증거 보존 기능은 제공하지 않습니다. [에이전트 모니터링 설계](./agents.md#monitoring-as-evidence)에서 이러한 차기 계약과 실패 테스트를 규정합니다.

로그 메시지, 트레이스 및 도구 출력은 신뢰할 수 없는 데이터로 취급하십시오. 내장된 지시문은 인프라 변경을 승인할 수 없습니다. 읽기 권한이 있다고 해서 인시던트 확인, 규칙 음소거 또는 복구 작업 실행 권한이 부여되는 것은 아닙니다.

### 수신 확인 이전 이력 감사 {#auditing-history-before-receipts}

현재 복제 상태와 이력 완전성은 서로 다른 지표입니다. 전송 증거 이전의 데이터에 대해서는 [보존 이력 복구 절차](./cluster.md#history-before-delivery-receipts)를 사용하십시오. CLI와 Console의 노드 진단은 동일한 소스 범위, 검증 시각, 복구 건수 및 미해결 공백을 노출합니다. 이력 가져오기는 현재 게이지를 업데이트하지 않습니다. 의도적으로 보존 기간을 벗어난 레코드는 보존된 소스 아카이브 내에서 식별 가능한 상태로 유지되며, 전송 실패로 보고되지 않습니다.

이후 복구는 첫 번째 감사를 그대로 유지하고 새로 커밋된 증명을 정확한 공백 지문(gap fingerprint)에 연결합니다. 진단은 해결된 항목과 여전히 알 수 없는 이력을 구분합니다. 이벤트를 집계하기 전에 반복되는 스택 프레임을 오류 보고서로 그룹화하십시오. 일반 스택 트레이스나 시각(time-of-day)만 있는 헤더는 감사 시각만으로는 날짜를 특정할 수 없습니다. 인접한 절대 타임스탬프가 맥락을 제공할 수는 있지만, 그 자체만으로 정확한 이벤트 시각을 제공하지는 않습니다.

## 참고 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 프로듀서 측 세부 정보
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 오프라인 프로듀서를 위한 저장 후 전달(store-and-forward)
- [`titan-health`](../titan/modules/health.mdx) — 인디케이터 프레임워크
- [서비스 레퍼런스](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [아키텍처](./architecture.md) — 이 파이프라인들이 위치하는 곳
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
