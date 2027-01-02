---
id: "ko/omnitron/diagnostics"
slug: "/ko/docs/omnitron/diagnostics"
title: "운영 진단"
description: "진단 결과를 해석하고 근거를 추적하며 CLI 또는 Console에서 복구를 확인합니다."
locale: "ko"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# 운영 진단 {#operational-diagnostics}

진단은 무엇이 실패했는지, 무엇이 관측되었는지, 그리고 무엇이 서비스를 복구할 수 있는지를 명확히 알려야 합니다. Omnitron은 명령어, 런타임 상태 및 알림 어댑터 전반에 동일한 진단 결과(finding) 계약을 사용합니다. 오류가 포착되었다고 해서 복구된 것은 아니며, 브로커가 메시지를 수락했다고 해서 담당자가 메시지를 수신한 것도 아닙니다.

`doctor`는 Titan의 `metrics_samples` 테이블을 포함한 전체 내부 데이터베이스 스키마를 점검합니다. 일반 테스트 타입 검사는 필수 테이블 목록에 Omnitron 자체 테이블뿐만 아니라 상속된 모듈 테이블까지 모두 포함되어 있는지 확인합니다. 메트릭 테이블이 누락된 것은 정상적인 빈 차트가 아니라 데이터베이스 진단 항목입니다.

## 장애 조사 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only`는 요청 시 마운트된 호스트 볼륨을 점검하고(소켓 지문, 디바이스 및 파일시스템 ID별로 그룹화하며 `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.health-probe`를 플래그로 표시), `--compare-volumes <file>`은 저장된 볼륨 스냅샷과의 차이를 비교(`infra.volume-comparison`)합니다. 또한 `--storage-job <file>`(`--compare-volumes`와 함께 사용할 수 없음)은 공간을 예약하거나 쓰기를 검증하지 않고 로컬 `StorageJobPolicy` JSON을 단일 `OmnitronInfra.observeStorage()` 측정값과 대조하여 확인합니다(적용 범위가 불완전할 경우 `data.jobCoverage`, `writeVerified: false`, 진단 결과 `infra.storage-job` 반환; `data.complete`는 계속해서 기본 내장 점검 결과만 반영합니다).

Console의 노드 진단 화면은 CLI와 동일한 상태 지표를 표시합니다. `runtime-diagnostics` 지표는 미해결 런타임 장애를 유지합니다. **Evidence and recovery**를 펼치면 원인, 발생 횟수 및 다음 단계를 확인할 수 있으며, 로그 링크는 선택된 노드를 유지합니다. 노드를 전환하면 이전 노드의 측정값이 즉시 지워집니다. 대화 상자는 선택한 노드가 응답할 때까지 로딩 상태를 표시하며, 이전 요청이 최신 점검 결과를 덮어쓸 수 없습니다.

| 장애 경계 | 근거 및 대응 |
| --- | --- |
| 애플리케이션 프로세스 | Titan이 운영 오류를 분류하고 종료를 제어하며, Omnitron은 프로세스 상태를 감독하고 로그를 수집합니다 |
| 데몬 프로세스 | 처리되지 않은 거부(unhandled rejection), 포착되지 않은 예외 및 시작 실패 시 민감 정보가 마스킹된 구조화 진단 정보가 생성됩니다 |
| 예약된 작업 | 세션 정리, 메트릭, 알림 평가, 플릿 하트비트, 로그 순환 및 복제는 다음 실행이 성공할 때까지 실패 상태를 유지합니다 |
| 시작 의존성 | 실패한 마이그레이션, 누락된 스케줄러 등록, 텔레메트리, 추적 및 리더 선출 상태가 상태 정보에 계속 표시됩니다 |
| 데이터베이스 | 쿼리 거부, 중첩된 원인, 드라이버 코드, 트랜잭션/롤백 실패 및 마이그레이션 무결성을 구별하여 확인할 수 있습니다 |
| 이벤트 옵저버 | 비동기 일반 및 와일드카드 옵저버 실패는 호출자에게 전달되며, 알림 수명 주기 옵저버 실패는 전달된 메시지를 재전송하지 않으면서 상태를 저하시킵니다 |
| 알림 전달 | 기존 알림 아웃박스가 대기 중인 상태 전환을 보존하고 컨슈머 부재를 포함한 전달 실패를 기록합니다 |
| 알림 전송 | 진단 어댑터가 대기열 등록(queued), 중복(duplicate), 컨슈머 사용 불가 및 게시 실패를 구분합니다 |

런타임 상태는 또 다른 영구 이벤트 저장소가 아니라 이 데몬 프로세스의 제한된 프로젝션(bounded projection)입니다. 최대 100개의 활성 진단 코드를 유지하며 반복 횟수를 집계합니다. 영구 기록은 데몬 로그에 남습니다. 제거된(evicted) 레코드는 프로젝션 범위 손실로 보고되며, 재시작 시 프로세스 로컬 상태는 초기화되지만 로그는 유지됩니다. 처리되지 않은 실패는 자동으로 복구된 것으로 간주되지 않습니다. 주기적 작업은 다음 실행이 성공한 후에만 해당 진단 항목을 해제합니다.

비상 stderr 경계는 네이티브 동기 쓰기를 사용합니다. 디스크가 가득 차거나, 파이프가 닫혔거나, 쓰기 불가능한 디스크립터로 인해 다른 장애를 보고하는 도중 처리되지 않은 스트림 오류가 발생해 소유자(owner) 프로세스가 종료되는 일을 방지합니다. 쓰기에 실패하면 원래 진단 항목이 해결된 후에도 실패 횟수, 마지막 오류 및 타임스탬프가 `runtime-diagnostics` 상태에 보존됩니다. 이러한 기록은 제한된 메모리에 유지되며, 스토리지를 사용할 수 없는 경우 영구적으로 기록되지 않습니다. 다음 출력 시도가 성공하면 현재 출력 오류는 해제되지만 실패 횟수는 그대로 유지됩니다. Titan 로거 싱크 상태와 영구 로그 저널은 자체 비동기 실패와 커밋 확인을 보고하며, 로그 호출이 수락되었다고 해서 영구 저장이 보장되는 것은 아닙니다.

프로세스 모니터는 Titan의 종료 정책을 대체하지 않고 예외를 관찰합니다. 치명적인 예외는 로그로 기록한다고 해서 안전해지지 않습니다. 또한 정상(healthy) 상태라고 해서 애플리케이션의 정확성이 보장되는 것은 아니므로, 도메인 상태 점검을 등록하고 그 적용 범위를 모니터링해야 합니다. 런타임 지표가 없는 구버전 데몬은 `doctor`에서 미검사 범위(unexamined coverage)로 표시됩니다.

## 디스크 장애가 발생한 실행 중인 호스트 {#host-storage-health}

*Omnitron 0.4.15부터 지원됩니다.*

서버는 2개 디스크로 구성된 미러 중 한쪽을 잃은 뒤에도 계속 요청에 응답할 수 있습니다. 남은 디스크가 읽기와 쓰기를 처리하지만, 추가 장애가 발생하면 어레이 전체가 오프라인 상태가 될 수 있습니다. 여유 공간 차트나 성공한 애플리케이션 상태 점검만으로는 데이터 사본이 몇 개 남아 있는지 알 수 없습니다.

각 Linux 데몬은 모니터링 간격마다 자체 커널 스토리지 인벤토리를 읽습니다. 기본 제공 **Linux storage degraded** 규칙은 첫 번째 결함이 확인되면 심각(critical) 알림을 생성합니다. RAID1 미러의 경우, 다음과 같은 세 가지 관측 결과가 동일한 인시던트에 함께 나타날 수 있습니다.

| 커널 관측 결과 | 운영자 해석 |
| --- | --- |
| `md0`가 `degraded=1` 및 2개 멤버 중 1개만 동기화됨으로 보고 | 미러가 이중화(redundancy)를 상실했습니다. |
| `nvme1`이 `state=dead`로 보고 | Linux가 해당 컨트롤러를 더 이상 사용할 수 없습니다. |
| `nvme1n1`이 `sectors=0`으로 보고 | 해당 네임스페이스가 현재 사용 가능한 용량을 노출하지 않습니다. |

**Alerts**를 열어 보고 중인 노드를 확인하세요. 시스템 읽기 권한이 있으면 **Inspect storage**를 통해 해당 호스트의 **Storage** 탭으로 바로 이동할 수 있습니다. 인증된 메시를 통해 동일한 데이터를 조회하려면 `omnitron --json system --node <node-id>`를 사용하세요. 커널 결함은 영향을 받은 디바이스를 식별합니다. 하드웨어 엔지니어는 이러한 관측 결과를 바탕으로 드라이브 고장과 슬롯, 컨트롤러 또는 전원 공급 장치 문제를 구분할 수 있습니다.

반복되는 샘플은 동일한 인시던트를 업데이트합니다. 연결이 끊긴 노드, 읽을 수 없는 디바이스, 또는 아직 재구축(rebuilding) 중인 미러는 복구를 확정할 수 없습니다. 데몬이 영향을 받은 디바이스나 관련 미러의 복원을 관측하면 해결됨(resolved) 전환을 기록합니다. 발생한 데몬은 구성된 알림 싱크를 통해 심각 상태 전환을 전달합니다. 노드가 동기화되면 컨트롤러에 해당 인시던트가 표시됩니다. 컨트롤러를 먼저 업데이트한 후 모니터링 대상 노드를 업데이트하세요. 구버전 데몬은 하드웨어 상태를 보고하지 않고 여유 공간만 보고할 수 있습니다.

## 프로세스, 상태 및 시작 사전 조건 {#process-health-and-start-prerequisites}

`stack list`, `stack status` 및 Console은 프로세스 수명 주기를 애플리케이션 상태와 분리하여 표시합니다. **Running**은 예상된 프로세스가 온라인 상태임을 관측했음을 의미할 뿐, 도메인 점검을 통과했음을 증명하지는 않습니다. **Healthy**, **Health warning**, **Unhealthy** 및 **Health unknown**은 해당 점검 결과를 나타냅니다. 의도적으로 중지된 애플리케이션은 임의로 생성된 프로브 실패 대신 **Not running** 상태로 표시됩니다.

스택 상세 정보는 애플리케이션, 물리 노드 및 실패하거나 경고가 발생한 점검 항목을 그대로 보존합니다. 정상인 레플리카가 다른 노드에 있는 관측되지 않은 레플리카를 가릴 수 없습니다. 누락된 측정값과 실패한 소유자/노드 읽기는 알 수 없음(unknown) 상태로 유지됩니다. 동시 로컬 스택 리더들은 하나의 소유자 관측 결과를 공유하며, 해당 읽기 도중 교체된 프로세스는 이전 프로세스의 상태를 물려받을 수 없습니다. CLI와 Console은 `@omnitron-dev/omnitron/stack-reading`의 `stackHealthReading`과 `healthLabel`을 통해 동일한 측정값을 사용합니다.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**(`stack diagnose`)는 별도의 읽기 전용 사전 점검(preflight)으로, 시작 시 무엇이 필요하거나 변경되는지 설명합니다. 애플리케이션을 시작하지 않으며 향후 실행 시의 상태를 보장할 수도 없습니다.

## 스택 인프라 소유권 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>`과 Console의 스택 진단은 추론된 서비스를 확인하기 전에 프로비저닝 권한을 먼저 검사합니다. `controller` 및 `external` 인프라 소유권의 경우 **Infrastructure ownership**이 프로비저닝/마이그레이션 주체를 설명하며, 엔드포인트 도달 가능성, 자격 증명 및 스키마가 실제로 확인될 때까지 **Application connections**는 **unknown**으로 유지됩니다. 노드는 해당 측정 결과를 정상(green)으로 만들기 위해 대체 데이터베이스나 컨테이너를 생성하지 않습니다. 충돌하는 인프라 선언이나 누락된 컨트롤러 소스 바인딩은 구성 오류 사유와 함께 진단을 차단합니다. 자세한 내용은 [인프라 소유권](./infrastructure.md#infrastructure-ownership)을 참고하세요.

## RPC 연결 및 복제 {#rpc-connection-and-replication}

`omnitron node check <id>`를 실행하거나 **노드(Nodes) → 진단(Diagnostics)**을 엽니다. 두 방법 모두 동일한 연결 측정값을 사용합니다. 실행 중인 애플리케이션, SSH로 접근 가능한 머신, 그리고 정상 동작하는 인증된 RPC 세션은 서로 별개의 관측 항목입니다.

스택 및 릴리스 뷰에서는 **인벤토리 관측됨(Inventory observed)** 또는 **인벤토리 사용 불가(Inventory unavailable)**를 보고합니다. 후자는 컨트롤러가 애플리케이션 소유권을 읽지 못했음을 의미하며, 호스트나 전송 계층이 오프라인이라는 뜻은 아닙니다. 토폴로지는 해당 노드를 **알 수 없음(unknown)** 상태로 유지하며, `stack status`는 해당 인벤토리를 **관측되지 않음(unobserved)**으로 보고합니다. 연결 실패와 프로세스 소유자 사용 불가 상태를 구분하려면 노드 진단을 사용하세요. 애플리케이션 인벤토리를 사용할 수 없는 동안에도 복제는 활성 상태로 유지될 수 있습니다.

| 관측 상태 | 의미 및 다음 단계 |
| --- | --- |
| 직접 연결 / SSH 경유 연결 (Connected directly / through SSH) | 최근 RPC 하트비트와 검증된 서비스 자격 증명이 확인됨. 복제 상태는 별도로 확인하세요 |
| 연결 중 / 인증 중 (Opening / authenticating) | 연결 수립이 진행 중입니다 |
| 연결 끊김 / 재시도 중 (Disconnected / retrying) | 전송 오류, 정리(cleanup) 오류, 다음 재시도 시각 및 시도 횟수를 확인하세요 |
| 오래된 하트비트 (Stale heartbeat) | 현재 도달 가능 여부를 알 수 없음. 과거의 핑 성공은 현재 정상 상태를 의미하지 않습니다 |
| 따라잡는 중 (Catching up) | 전송은 활성 상태이지만, 가장 오래된 대기 항목이 최소 60초 이상 경과했습니다 |
| 전송 활성, 큐 경과 시간 확인 불가 (Delivery active, age unavailable) | 구버전 노드가 수신 확인(acknowledgement)은 보고하지만 큐 경과 시간을 증명할 수 없음. 지연을 검증하려면 노드를 업그레이드하세요 |
| 복제 지연 (Replication behind) | 대기 중인 항목이 있으나 60초 동안 수신 확인이 도착하지 않았습니다 |
| 복제 실패 (Replication failing) | 보고된 읽기, 수집(ingestion) 또는 수신 확인 오류를 점검하세요. 큐에 쌓인 항목은 계속 대기 상태로 남습니다 |
| 복제 상태 알 수 없음 (Replication unknown) | 최근 인증된 연결이나 최신 복제 측정값을 사용할 수 없습니다 |

마스터는 일반적으로 15초마다 데이터를 가져옵니다(pull). **동기화됨(In sync)**은 큐가 비어 있음을 의미합니다. **정상 추적 중(Keeping up)**이 되려면 최근 수신 확인과 60초 미만의 가장 오래된 대기 항목이 모두 충족되어야 합니다. 최신 수신 확인만으로는 이를 증명할 수 없습니다. 크고 오래된 백로그가 여전히 따라잡는 중일 수 있기 때문입니다. 큐 경과 시간 근거가 없는 구버전 노드는 정상 동기화 상태 대신 **전송 활성, 큐 경과 시간 확인 불가(delivery active, queue age unavailable)**를 표시합니다. 진단 세부 정보에는 `oldestPendingAgeMs`, (클록 스큐를 피하기 위한) 노드 로컬 `lastSyncAgeMs`, 그리고 유휴 시간을 포함한 최근 60초 롤링 윈도우 기준의 `deliveryRatePerSecond`가 포함됩니다. 새로 수신 확인된 행만 집계되며, 중복 수신 확인은 진행 상태를 갱신하지 않습니다. 데이터베이스 읽기 실패는 절대 빈 큐가 아니라 사용 불가 상태로 전파됩니다. 슬레이브의 레거시 `connected` 필드는 선택적 푸시 채널을 나타내며, 마스터 주도 복제에 대한 근거가 아닙니다. 실패한 상태 요청은 사유와 함께 **사용 불가(unavailable)**로 표시됩니다.

선택적 텔레메트리 릴레이에는 자체적인 명시적 관측 결과가 있으며, CLI와 Console 모두 `@omnitron-dev/omnitron/relay-reading`의 `relayReading(data)`를 통해 동일하게 해석합니다. 로컬 데이터베이스 집계기를 사용하는 컨트롤러는 원격 전송 없이도 **로컬 데이터베이스(local database)**를 보고합니다. 중지된 릴레이, 누락된 대상, 전송 실패 또는 유실된 항목은 그대로 표시됩니다. 워커는 로그와 메트릭이 내구성 있는 복제 아웃박스(replication outbox)를 사용하므로 **해당 없음(not applicable)**을 보고합니다. 이 경우 위의 수신 확인 근거를 점검하세요. 이는 서비스 오류 누락으로 추론한 결과가 아니라 명시적인 노드 응답입니다. 이 계약이 없는 구버전 노드, 인증 실패, 읽기 실패는 손실 없음(zero-loss) 카운터를 임의로 만들어 내지 않고 사유와 함께 **사용 불가(unavailable)** 상태로 유지됩니다.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 연결 해제 이벤트와 하트비트 실패는 5초에서 2분까지의 백오프를 적용해 재연결을 트리거합니다. 피어 및 SSH 터널 정리는 독립적으로 실행되며 합산 5초의 제한 시간을 가지므로, 종료 작업이 멈추더라도 재시도가 중단되지 않습니다. 교체된 연결은 인증을 다시 수행합니다. `authenticated`는 해당 피어가 서비스 자격 증명을 수락한 후에만 true가 되며, 연결이 끊어지면 초기화됩니다. 이전 피어의 응답은 이 상태를 덮어쓰거나 새 작업을 수신 확인(acknowledge)할 수 없습니다. RPC 작업은 암묵적으로 재실행되지 않으며, 재시도 가능하고 멱등성이 명시적으로 지정된 작업만 재시도를 선택합니다.

`OmnitronNodes.getMeshStatus()`에는 `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError`, `lastPullAt`가 포함됩니다. 이러한 타임스탬프는 폴링 사이의 보장이 아니라 관측 시점을 설명합니다. Console은 열려 있는 진단 대화상자를 5초마다 새로 고치며, 대화상자가 숨겨져 있거나 사용 중일 때는 요청을 일시 중지합니다.

## 클래식 서비스와 작업 완료 보고 {#classic-services-and-completed-work}

`script`를 통해 실행되는 애플리케이션은 ecosystem 항목에 `readiness`를 선언합니다. 이 선언이 없으면 `readiness_not_configured`와 함께 `degraded` 상태로 유지됩니다. `online` 상태만으로는 준비 상태(readiness)가 입증되지 않습니다. 네이티브 부트스트랩 애플리케이션은 `hooks.onHealthCheck`를 사용하며, 선택적 HTTP 프로브로 해당 판정을 보완할 수 있습니다.

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

HTTP 프로브는 예상 상태 코드(기본값 200)를 요구하고 리디렉션을 거부하며, 선택적으로 최상위 JSON 필드의 정확한 일치를 검사합니다. 이는 모든 비즈니스 작업이 아니라 선언된 계약을 확인하는 것입니다. 프론트엔드에는 `expect` 없이 `/`를 사용하고, 서비스에는 도메인 필드를 사용하세요. 응답 크기는 64 KiB로 제한되며, 진단 정보에는 응답 본문이나 URL 쿼리 문자열이 절대 포함되지 않습니다. URL 자격 증명은 거부됩니다.

클래식 백그라운드 워커의 경우 `heartbeat` 프로브 하나를 선언합니다.

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

작업과 무관한 타이머가 아니라 **실제 작업이 완료된 후**에 보고하세요.

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

실패 시에는 실패한 검사 이름과 복구 힌트를 포함해 `unhealthy`를 게시해야 합니다. 초기 `degraded` 보고서는 첫 번째 주기가 아직 대기 중임을 설명할 수 있습니다. 각 쓰기 작업이 완료될 때까지 대기(await)하세요. 헬퍼는 mode-0600 파일을 원자적으로 교체합니다. 보고 경로가 구성되지 않은 슈퍼바이저 외부 환경에서는 아무 동작도 하지 않습니다(no-op). 자동 정상 하트비트는 없습니다. 최신성(freshness) 제한 시간은 실제 작업 시간과 정상 유휴 간격을 모두 포괄하도록 설정하세요. 누락되었거나, 오래되었거나, 형식이 잘못되었거나, 미래 시각이 기록된 보고서는 준비 상태 검사에 실패합니다.

Omnitron은 각 클래식 실행 시 애플리케이션의 `cwd`를 기준으로 해석된 `OMNITRON_HEALTH_FILE`과 새로운 `OMNITRON_RUN_ID`를 전달합니다. 래퍼(wrapper)는 반드시 이 변수들을 상속해야 합니다. 이전 실행에서 생성된 보고서는 거부됩니다. 다른 언어에서도 동일한 UTF-8 JSON 계약을 원자적으로 게시할 수 있습니다.

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp`는 완료 시점의 밀리초 단위 Unix 시간입니다. 이 예시 값이 아닌 실제 시간을 사용하세요. 보고서는 이름이 지정된 검사 1~32개와 최대 64 KiB 크기를 허용합니다. 심볼릭 링크와 특수 파일은 거부됩니다. 전체 실패는 통과한 검사들로 가릴 수 없습니다. 부트스트랩 워커는 하트비트 파일 대신 Titan의 헬스 훅(health hook)을 사용합니다.

측정은 헬스 리더(reader)의 요청에 따라 온디맨드로 수행됩니다. 동시 읽기는 하나의 프로브를 공유하며, 결과는 `intervalMs`(기본값 5초) 동안 캐시됩니다. 구성이 변경되거나 새로 실행되면 해당 캐시는 무효화됩니다. 상태 전환은 `application.readiness.changed` 데몬 로그 이벤트를 생성합니다. CLI `health`, 선언된 `health-check` 프로브, Console 모두 동일한 측정값을 사용합니다. 하트비트 선언을 추가한 후에는 채널 변수를 전달받기 위해 해당 워커를 재시작하세요.

### 불변 릴리스 {#immutable-releases}

운영자는 설치된 릴리스를 수정하지 않고도 HTTP 준비 상태 검사를 추가할 수 있습니다. 노드의 `~/.omnitron/config.json`에서 `applicationReadiness`는 정확한 정규화 앱 이름(qualified app name)을 동일한 프로브 계약에 매핑합니다. 예를 들면 다음과 같습니다.

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

이 필드를 기존 데몬 구성에 병합하세요. 다른 설정을 덮어쓰지 마세요. 제어된 데몬 재시작을 수행하면 활성화됩니다. 와일드카드와 하트비트 주입은 거부됩니다. 이는 애플리케이션에 준비 상태 선언이 없을 때 사용하는 폴백(fallback)이며, 애플리케이션이 직접 소유한 선언이 우선합니다. 네이티브 도메인 헬스 체크는 항상 유지됩니다. 새 애플리케이션 릴리스에서는 자체 계약을 선언하여, 일반 롤아웃 과정에서 이 운영자 폴백을 제거할 수 있도록 해야 합니다.

## 컨테이너 상태와 스택 의도 {#container-state-and-stack-intent}

Docker 표시기는 Docker와 로컬 스택 레지스트리를 읽습니다. 활성화되었거나 실행 중인 로컬 스택의 컨테이너는 필수 항목이므로, 누락되거나 중지된 컨테이너는 헬스 검사 실패로 처리됩니다. 비정상(unhealthy) 또는 시작 중(starting)인 헬스 체크는 그대로 표시됩니다. 알려진 비활성 로컬 스택의 정상 종료된 컨테이너는 의도적으로 비활성화된 상태로 보고되며, 과거의 실패한 헬스 체크가 현재 실패로 간주되지 않습니다. 이 동작은 컨테이너를 시작하거나 삭제하거나 재생성하지 않습니다. 활성 스택의 **현재 리컨실러(reconciler) 인벤토리**에서 제외된 중지된 컨테이너는 퇴역(retired) 상태로 보고됩니다. 스택 이름이 일치한다는 것만으로는 퇴역을 입증할 수 없습니다. 여전히 실행 중인 퇴역 컨테이너는 경고로 남으며, 필수 컨테이너가 누락된 경우에는 여전히 실패로 처리됩니다.

소유권을 알 수 없는 상태는 경고일 뿐, 컨테이너가 불필요하다는 근거가 아닙니다. 로드되지 않은 구성, 등록되지 않은 스택, 실패한 목표 상태(desired-state) 읽기는 명시적으로 유지됩니다. 의도를 변경하기 전에 프로젝트 구성, 스택 시작 상태, 컨테이너 로그를 점검하세요. 캐시된 리컨실러 상태가 준비 완료를 주장하더라도 Docker를 사용할 수 없으면 표시기는 실패로 처리됩니다. 동시에 발생한 모든 실패 사유는 그대로 보존됩니다.

## 도메인 준비 상태 {#domain-readiness}

프로세스 상태와 준비 상태는 서로 다른 질문에 답합니다. `online`은 관리되는 프로세스가 실행 중임을 의미합니다. 이벤트 루프가 정상 동작하는 워커라도 데이터를 커밋하거나 비즈니스 작업을 완료하지 못할 수 있습니다.

부트스트랩에 `hooks.onHealthCheck(app)`을 구현하고 공개 `AppHealthAnswer` 계약을 반환하세요.

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

실패한 의존성이나 스트림의 이름을 명시하세요. 안정적인 오류 코드, 관측된 상태, 서비스에 미치는 영향, 다음에 수행할 유용한 점검 사항을 포함하세요. 이 내용들을 `checks[].message`에 담아 반환하세요. 비공개 `details` 객체는 진단 검사 결과로 전달되지 않습니다. 데몬은 애플리케이션 및 프로세스 이름을 접두사로 붙여 동일한 메시지를 `omnitron health <app>`과 Console의 애플리케이션 헬스 뷰로 전달합니다.

- 연결성만이 아니라 작업 성공 여부와 최신성을 검사하세요. Redis는 OOM으로 쓰기를 거부하면서도 `PING`에 응답할 수 있고, 수집기(collector)는 이벤트를 수신하면서도 전혀 커밋하지 못할 수 있습니다.
- 모든 필수 스트림을 빠짐없이 반영하세요. 누락된 결과, 오래된 주기, 읽을 수 없는 응답이 빈 목록이나 기본 상태를 통해 정상(healthy)으로 처리되어서는 안 됩니다.
- 구버전 헬스 형식을 변환(adapting)할 때 워커의 실패 판정을 그대로 보존하세요. 어댑터가 원인을 식별할 수 없다는 이유로 상태를 상향 판정하지 마세요.
- Titan의 구조화된 로거로 실패 및 복구 전환을 기록하세요. 리소스 식별자와 근거를 포함하고, 변동 없는 정상 폴링 로그는 억제하며, 비밀 값이나 원시 요청 페이로드는 남기지 마세요.
- 필수 작업이 성공한 후에만 정상 상태를 복구하세요. 소스를 재연결하면 몇 분 동안 데이터 윈도우가 불완전할 수 있으므로, 해당 윈도우를 사용할 수 있을 때까지 그 설명을 유지하세요. 실패 근거를 지우거나 누락된 데이터를 임의로 만들어 내지 마세요.

프로브를 반복하지 않고 이미 완료된 도메인 검사들을 (허용된 비중요 실패를 유지하면서) 단일 `AppHealthAnswer`로 집계하려면 `@omnitron-dev/omnitron/health`에서 내보내는 `aggregateAppHealth(checks, { running, nonCritical })`를 사용하세요.

Omnitron 데몬 런타임을 끌어오지 않고 시작 시 필수 PostgreSQL 테이블, 컬럼 및 외래 키를 검증하려면 `@omnitron-dev/omnitron/readiness`(`@omnitron-dev/titan-database/readiness`에서 다시 내보냄)에서 독립형 스키마 검사기를 가져오세요.

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

등록된 실험(experiment)의 경우, 진단 어댑터를 불변 워커 아티팩트 외부에 배치하세요. 활성화 전후로 고정된(pinned) 아티팩트를 검증하고, 영향을 받는 워커만 재시작하세요. 운영 복구 과정에서 기존 실험 식별자 아래에 새로운 구현을 암묵적으로 생성해서는 안 됩니다.

## 동일한 헬스 계약으로 유지보수 감독하기 {#supervise-maintenance-with-the-same-health-contract}

독립적인 수명 주기가 필요한 경우 인프라 유지보수를 에코시스템 애플리케이션으로 선언하십시오. 실행 간격, 중복 실행 방지 및 종료 처리는 Titan Scheduler를 사용하십시오. `onHealthCheck`를 통해 이름이 지정된 검사를 반환하면 CLI와 Console에서 동일한 정책, 마지막으로 완료된 시도, 의존성 용량 및 복구 작업을 보고합니다. 스케줄러 틱(tick)만으로는 작업이 성공했음을 증명할 수 없습니다.

내구성 있는 스트림 파이프라인의 경우, 안전한 정리 정책에는 보존 기간 경계와 모든 컨슈머 그룹의 수신 확인(acknowledgement)이 모두 필요합니다. 삭제와 함께 그룹 위치 및 대기 중인(pending) 항목을 원자적으로 검사하십시오. 이전 관측에서 계산된 경계는 이미 오래되어 유효하지 않을 수 있습니다. 필수 저널 컨슈머가 누락된 경우 정리를 거부하십시오. 주기당 작업량을 제한하고 응답이 유실된 후에는 경계를 다시 계산하여 재시도하십시오. 재사용 가능한 유지보수 컴포넌트의 기본값은 관측 모드로 설정하고, 실제 삭제는 명시적인 배포 정책으로 지정하십시오.

일반 쓰기 작업이 거부되는 상황에서도 용량 복구가 가능해야 합니다. 예를 들어 `XADD`에 연결된 인라인 스트림 트리밍(trimming)은 Redis가 전체 쓰기를 OOM으로 거부할 때 메모리를 해제할 수 없습니다. 이러한 실제 장애 상황뿐만 아니라 대기 중인 항목, 읽지 않은 백로그, 다중 컨슈머, 그리고 관측과 실행 사이에 컨슈머가 생성되는 경우까지 포함하여 독립적인 정리 작업을 테스트하십시오. 용량 지표는 쓰기 예산을 읽고 유효한 작업이 재개될 때까지 장애 상태를 유지해야 합니다.

매 성공한 폴링마다 기록하지 말고 상태 전이와 제한된 작업 요약을 로깅하십시오. 관측 전용 모드와 차단된 정리 작업은 데이터가 보존된 이유와 함께 저하된(degraded) 준비 상태로 표시하십시오. 운영 정책 변경이 실험의 등록된 구현을 변경해서는 안 될 때는 유지보수를 불변 애플리케이션 아티팩트와 분리하여 유지하십시오. 프로듀서 자체의 보존 한계도 문서화하십시오. 유지보수 가드는 전체 파이프라인이 제공하는 것보다 더 강력한 보장을 약속할 수 없습니다.

## 전송 계층에 독립적인 단일 계약 {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics`에서 가져오거나, 독립 실행형 Titan 애플리케이션에서는 `@omnitron-dev/titan/diagnostics`에서 가져오십시오.

- `DiagnosticFinding`: 안정적인 `id`, 심각도, 제목, 증거 및 선택적 해결 방법.
- `DiagnosticEvent`: 진단 결과에 `eventId`, 타임스탬프, 소스, 발생/해결(raised/resolved) 상태 및 선택적 상관관계/리소스 식별자를 더한 이벤트.
- `DiagnosticSink.deliver(event)`: 대기열 등록/중복 영수증을 반환하거나 거부합니다.
- `describeError`: `AggregateError` 및 데이터베이스 드라이버 코드를 포함하여 제한된 길이를 가지며 순환 참조에 안전한 중첩 원인(cause) 포맷팅을 제공합니다. `describeError(error, 0, sensitiveValues)`는 메시지나 중첩 원인을 자르기 전에 전달된 자격 증명 값도 마스킹하므로, 하위 프로세스 오류에 위치 인수로 자격 증명이 포함될 수 있을 때 사용하십시오.
- `sanitizeDiagnostic`: 전달 전에 계약을 검증하고, 허용 목록에 따라 필드를 필터링하며, 일반적인 자격 증명 형식을 마스킹하고 텍스트/증거 크기를 제한합니다.

운영 사실만 전송하십시오. 자격 증명 마스킹은 방어 수단일 뿐, 요청 본문, 개인 데이터, SQL 리터럴 또는 임의의 메타데이터를 포함해도 된다는 의미가 아닙니다. 원시 스택 트레이스, 헤더 및 페이로드 객체는 어댑터에 의해 전달되지 않습니다.

## 선택적 Titan 알림 어댑터 {#optional-titan-notification-adapter}

메신저별 연동은 의도적으로 분리되어 있습니다. 범용 브리지는 구성된 `titan-notifications` 전송 계층과 그 대기열, 재시도 정책 및 DLQ를 사용합니다. 별도의 경쟁적인 전달 엔진을 생성하지 않으며, 명시적으로 연결하고 호출하기 전까지는 아무것도 전송하지 않습니다.

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

게시하기 전에 컨슈머를 등록하십시오. 메시지는 `operational.diagnostic` 타입과 `schemaVersion: 1` 메타데이터를 사용합니다. 기본 채널은 `diagnostics.operational`이며, critical/error 이벤트는 urgent/high 우선순위를 요청합니다. 중복 제거에는 24시간 전송 윈도우와 함께 이벤트 식별자 및 상태 전이가 사용됩니다. 재시도 시에도 동일한 식별자를 재사용하십시오. 해당 윈도우를 벗어난 전달은 중복될 수 있으므로 수신 측은 멱등성(idempotency)을 유지해야 합니다. 대기열 등록 영수증은 브로커 수신만을 확인해 줍니다. 이후의 전달 여부는 컨슈머의 수신 확인, 재시도 및 DLQ 처리에 따라 결정되며, 종단 간 정확히 한 번(exactly-once) 전달을 보장하지는 않습니다.

`DiagnosticDeliveryError`는 컨슈머가 없거나 확인되지 않은 게시를 의미합니다. 다른 스트림이 수락했더라도 실패한 스트림이 하나라도 있으면 전체 팬아웃(fan-out)이 거부됩니다. 동일한 이벤트 식별자로 재시도하십시오. 이미 확인된 스트림은 재시도를 중복으로 처리해 걸러내고, 실패한 스트림은 이를 수락할 수 있습니다. Redis 장애와 유효하지 않은 수신 확인은 절대 중복으로 간주되지 않습니다. 게시와 함께 실패하는 오류 옵저버를 포함하여 전송 원인은 자격 증명이 마스킹된 상태로 유지됩니다. 이를 통해 기존 내구성 프로듀서는 일치하는 모든 스트림이 이벤트를 확인할 때까지 대기 중인 레코드를 유지할 수 있습니다.

명시적 중복 제거 키는 퍼센트 인코딩을 통해 구두점을 보존합니다. 업그레이드할 때 이전에 밑줄 치환으로 변경되었던 키는 새로운 브로커 중복 제거 윈도우를 시작합니다. 컨슈머의 멱등성은 해당 배포 경계를 넘는 재시도까지 포괄해야 합니다.

## 기존 Omnitron 알림 아웃박스 연결하기 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)`는 `monitoring.alertSink`의 페이로드를 공유 계약으로 변환합니다. 알림 싱크로 구성된 노출 메서드에서 이를 호출하십시오. 이 핸들러는 재시도 전반에 걸쳐 안정적인 식별자를 유지하며 발생(firing)과 해결(resolved)에 대해 별도의 이벤트 식별자를 생성합니다.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

알림 아웃박스는 현재 치명적(critical) 알림 전이를 구성된 싱크로 전달합니다. 이 어댑터는 모든 로그 라인이나 런타임 진단 결과를 자동으로 전달하지 않습니다. 타임스탬프는 어댑터에서의 수신 시점을 기록하며, 원래 알림 식별자는 상관관계 추적을 위해 계속 사용할 수 있습니다. 메신저 라우팅, 자격 증명, 수신자 정책 및 에스컬레이션은 컨슈머 측에서 별도로 추가해야 하는 책임입니다.

## 장애 주입 체크리스트 {#failure-injection-checklist}

접근 거부, 도달할 수 없는 데이터베이스, 롤백 실패, 누락된 알림 컨슈머, 거부된 이벤트 핸들러, 그리고 각 일시적 장애 이후의 복구를 테스트하십시오. 원래 원인, 헬스 상태 및 종료 코드를 확인한 다음, 재시도가 이미 커밋된 효과를 반복하지 않는지 검증하십시오. 모든 프레임워크 계층에서 사용하는 트랜잭션 및 체크섬 경계에 대해서는 [마이그레이션 보장](migrations.md)을 참조하십시오.


## 스토리지 고갈과 실행 소유권 {#storage-exhaustion-and-execution-ownership}

실패한 백그라운드 상태 쓰기는 즉시 관측되어 상주 소유자(resident owner)가 유지하며, 처리되지 않은 프로미스 거부(unhandled promise rejection)로 이어지지 않습니다. 소유자 스냅샷은 대기 중인 쓰기, 실패한 쓰기 횟수 및 현재 영속성 오류를 보고하며, `execution.state-persistence`는 CLI 및 Console 헬스에서도 동일한 진단 결과를 제공합니다. 이후 **전체(full)** 스냅샷이나 초기화(clear)가 성공하면 현재 상태 내구성을 복구할 수 있습니다. 그전까지는 소유자의 상태 플러시(flush)가 거부되며 정상 종료(clean shutdown)를 인증할 수 없습니다.

`log-sinks` 헬스 지표는 백엔드 대상(destination)의 실패와 바이트 누락(gap)을 보고합니다. `execution.log-sinks`는 상주 소유자의 동등한 증거를 보고합니다. 다른 대상이 가득 찬 경우에도 정상 저널은 레코드를 계속 수신합니다. 이후 쓰기가 성공하더라도 이전에 확인되지 않았거나 누락된 바이트가 지워지지는 않으며, 사용자 정의 전송 오류 텍스트는 헬스 응답에서 제외됩니다. 이력 완전성(historical completeness)을 주장하기 전에 싱크 용량과 보존된 저널을 검사하십시오.

백엔드의 종료 코드가 0이라는 사실만으로는 의도적인 플랫폼 종료를 증명하지 못합니다. 소유자가 사라졌을 때 슈퍼바이저(supervisor)가 중지 상태로 종료하려면 관측된 소유자 PID 및 현재 호스트 부팅과 일치하는 `clean:true` 영수증이 필요합니다. 비정상(dirty), 누락 또는 오래된 영수증이 있는 경우 가디언(guardian)은 조정(reconciliation) 사유와 함께 차단된 상태를 유지하며, 살아남은 애플리케이션 프로세스 위에 또 다른 소유자를 실행하지 않습니다. 슈퍼바이저 자체의 상태 파일을 쓸 수 없는 경우, 내부 비공개 상태가 해당 영속성 실패를 메모리에 유지합니다.

가상 `storageRoots`가 있는 관리형 마스터에서 `ControllerMetricsStorage`는 `1/16` 여유 공간 워터마크 미만으로 떨어지면 (보존 정리(retention sweep)는 활성 상태로 유지하면서) PostgreSQL 메트릭 쓰기를 지연시키고 반복되는 주기적 게이지를 스로틀링하여 호스트 여유 공간을 보호합니다(`sampledOut` 대 `droppedSamples`; [가상 호스트 여유 공간 보호](./observability.md#virtual-host-reserve-protection) 참조). [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs)로 뒷받침되는 신뢰할 수 있는 배치 스케줄러는 저널 할당량이나 슬롯 한도에 도달하면 `StorageJournalFullError` (`reason: 'limit' | 'storage'`)를 발생시키고, 용량 거부 발생 시 `declineReady`를 통한 검증된 철회 전까지 준비된(ready) 버전 예약을 유지하며, `recoverCommitted`(`guardStorageRecovery` / `readStorageRecovery` 및 `storageRecoveryDigest`를 통한 선택적 독점 수신자 세션 할당 포함)와 옵트인 `retainCommit: true` 커밋 영수증(256개의 컨트롤러 슬롯을 공유하는 `readCommitted` 및 `acknowledgeStorageCommit`), 그리고 `TrustedJournal`의 읽기 전용 `readObligation` 및 `readClaim`(증거 기반 `storage-job/2` 승인용)을 노출합니다. 또한 새로운 예약을 발급하지 않고 `bindStorageJob(...)` 핸들의 `reconcile(id)`를 통해 중단된 제출을 조정하며, `@omnitron-dev/omnitron/storage-bootstrap`을 통해 전용 신뢰 워커(trusted worker)를 연결합니다.
